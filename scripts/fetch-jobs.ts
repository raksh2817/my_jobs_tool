import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Resend } from "resend";
import crypto from "crypto";
import { GeminiAnalysis, JSearchJob } from "../lib/types";
import { JOB_QUERIES } from "../lib/constants";

// ─── Config ──────────────────────────────────────────────
const DRY_RUN = process.env.DRY_RUN === "true";
const DATE_POSTED = process.env.DATE_POSTED || "today";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({
  model: "gemini-2.0-flash",
  generationConfig: {
    responseMimeType: "application/json",
  },
});

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// ─── Helpers ─────────────────────────────────────────────
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeExternalId(jobId: string, title: string): string {
  return crypto
    .createHash("md5")
    .update(`${jobId}:${title}`)
    .digest("hex");
}

function formatSalary(job: JSearchJob): string {
  if (!job.job_min_salary && !job.job_max_salary) return "Not disclosed";
  const currency = job.job_salary_currency || "USD";
  const period = job.job_salary_period || "YEAR";
  const min = job.job_min_salary
    ? `${currency} ${job.job_min_salary.toLocaleString()}`
    : "";
  const max = job.job_max_salary
    ? `${currency} ${job.job_max_salary.toLocaleString()}`
    : "";
  const range = min && max ? `${min} – ${max}` : min || max;
  return `${range} / ${period.toLowerCase()}`;
}

// ─── JSearch API ─────────────────────────────────────────
async function fetchJSearchPage(
  query: string,
  page: number
): Promise<JSearchJob[]> {
  const params = new URLSearchParams({
    query: `${query} in United States`,
    page: String(page),
    num_pages: "1",
    date_posted: DATE_POSTED,
    country: "us",
    employment_types: "FULLTIME",
  });

  const res = await fetch(
    `https://jsearch.p.rapidapi.com/search?${params.toString()}`,
    {
      headers: {
        "X-RapidAPI-Key": process.env.JSEARCH_API_KEY!,
        "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
      },
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`JSearch API error (${res.status}): ${text}`);
  }

  const data = await res.json();
  return data.data || [];
}

async function fetchAllJobs(): Promise<JSearchJob[]> {
  const allJobs: JSearchJob[] = [];

  for (const query of JOB_QUERIES) {
    console.log(`🔍 Searching: "${query}"`);
    for (let page = 1; page <= 3; page++) {
      try {
        const jobs = await fetchJSearchPage(query, page);
        console.log(`   📄 Page ${page}: ${jobs.length} results`);
        allJobs.push(...jobs);
        await sleep(1000); // 1s delay between calls
      } catch (err) {
        console.error(`   ❌ Error on page ${page}: ${err}`);
      }
    }
  }

  return allJobs;
}

// ─── Deduplication ───────────────────────────────────────
function deduplicateJobs(jobs: JSearchJob[]): Map<string, JSearchJob> {
  const seen = new Map<string, JSearchJob>();
  for (const job of jobs) {
    const id = makeExternalId(job.job_id, job.job_title);
    if (!seen.has(id)) {
      seen.set(id, job);
    }
  }
  return seen;
}

// ─── Gemini Analysis ─────────────────────────────────────
async function analyzeJob(job: JSearchJob): Promise<GeminiAnalysis | null> {
  const prompt = `Analyze this job posting and return ONLY a valid JSON object.

Job Title: ${job.job_title}
Company: ${job.employer_name}
Job Description: ${job.job_description?.substring(0, 3000) || "No description"}

Return:
{
  "skills": ["Python", "Spark", ...],
  "keywords": ["ETL", "Data Lake", ...],
  "sponsorship": "Yes" | "No" | "Unknown",
  "experience_years_required": number | null,
  "experience_text": "2-4 years",
  "is_entry_to_mid_level": true | false
}

Rules:
- sponsorship: "No" if it says "must be authorized", "US citizen required", "no sponsorship". "Yes" if "visa sponsorship", "H-1B welcome". "Unknown" if nothing mentioned.
- skills: Only technical skills, not soft skills.
- is_entry_to_mid_level: true if someone with <4 years experience would qualify.`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return JSON.parse(text) as GeminiAnalysis;
  } catch (err) {
    console.error(`   ⚠️ Gemini analysis failed: ${err}`);
    return null;
  }
}

// ─── Save to Supabase ────────────────────────────────────
async function saveJob(
  job: JSearchJob,
  externalId: string,
  analysis: GeminiAnalysis | null
) {
  const location = [job.job_city, job.job_state].filter(Boolean).join(", ");

  const record = {
    external_id: externalId,
    title: job.job_title,
    company: job.employer_name,
    location: location || null,
    salary: formatSalary(job),
    posted: job.job_posted_at_datetime_utc
      ? new Date(job.job_posted_at_datetime_utc).toISOString().split("T")[0]
      : null,
    source: job.job_publisher || null,
    link: job.job_apply_link || null,
    description: job.job_description || null,
    skills: analysis?.skills || [],
    keywords: analysis?.keywords || [],
    sponsorship: analysis?.sponsorship || "Unknown",
    experience_text: analysis?.experience_text || null,
    is_remote: job.job_is_remote || false,
    status: "new" as const,
  };

  const { error } = await supabase.from("jobs").upsert(record, {
    onConflict: "external_id",
    ignoreDuplicates: true,
  });

  if (error) {
    console.error(`   ❌ DB insert error: ${error.message}`);
    return false;
  }
  return true;
}

// ─── Email ───────────────────────────────────────────────
async function sendSummaryEmail(newCount: number) {
  if (!resend || !process.env.NOTIFICATION_EMAIL) {
    console.log("📧 Email not configured, skipping.");
    return;
  }

  // Get total "new" count
  const { count } = await supabase
    .from("jobs")
    .select("*", { count: "exact", head: true })
    .eq("status", "new");

  try {
    await resend.emails.send({
      from: "Job Hunter <onboarding@resend.dev>",
      to: process.env.NOTIFICATION_EMAIL,
      subject: `🎯 ${newCount} New Data Engineer Jobs Found!`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px;">
          <h2>🎯 Daily Job Report</h2>
          <p><strong>${newCount}</strong> new jobs were added today.</p>
          <p>You now have <strong>${count || 0}</strong> jobs with "New" status waiting for review.</p>
          <br/>
          <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}"
             style="background: #8B5CF6; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none;">
            Open Dashboard →
          </a>
        </div>
      `,
    });
    console.log("📧 Summary email sent!");
  } catch (err) {
    console.error(`📧 Email failed: ${err}`);
  }
}

// ─── Main ────────────────────────────────────────────────
async function main() {
  console.log("🚀 Rakshith's Job Hunter — Fetcher Script");
  console.log(`📅 Date filter: ${DATE_POSTED}`);
  console.log(`🔧 Dry run: ${DRY_RUN}`);
  console.log("");

  // Step 1: Fetch all jobs from JSearch
  const rawJobs = await fetchAllJobs();
  console.log(`\n📊 Total raw results: ${rawJobs.length}`);

  // Step 2: Deduplicate
  const uniqueJobs = deduplicateJobs(rawJobs);
  console.log(`📊 Unique jobs: ${uniqueJobs.size}`);

  // Step 3: Check which ones are already in DB
  const existingIds = new Set<string>();
  if (!DRY_RUN) {
    const { data } = await supabase
      .from("jobs")
      .select("external_id");
    if (data) {
      data.forEach((row) => existingIds.add(row.external_id));
    }
  }

  const newJobs = Array.from(uniqueJobs.entries()).filter(
    ([id]) => !existingIds.has(id)
  );
  console.log(`📊 New jobs to process: ${newJobs.length}\n`);

  // Step 4: Analyze with Gemini and save
  let savedCount = 0;

  for (const [externalId, job] of newJobs) {
    console.log(`🔬 Analyzing: ${job.job_title} @ ${job.employer_name}`);

    const analysis = await analyzeJob(job);
    await sleep(4000); // 4s delay between Gemini calls

    // Filter out senior/high-experience roles
    if (analysis && !analysis.is_entry_to_mid_level) {
      console.log(
        `   ⏭️ Skipped (${analysis.experience_text || "too senior"})`
      );
      continue;
    }

    if (DRY_RUN) {
      console.log(`   ✅ [DRY RUN] Would save:`);
      console.log(
        `      Skills: ${analysis?.skills?.join(", ") || "N/A"}`
      );
      console.log(`      Sponsorship: ${analysis?.sponsorship || "Unknown"}`);
      console.log(
        `      Experience: ${analysis?.experience_text || "N/A"}`
      );
      savedCount++;
    } else {
      const saved = await saveJob(job, externalId, analysis);
      if (saved) {
        console.log(`   ✅ Saved to database`);
        savedCount++;
      }
    }
  }

  console.log(`\n🎉 Done! ${savedCount} new jobs saved.`);

  // Step 5: Send summary email
  if (!DRY_RUN && savedCount > 0) {
    await sendSummaryEmail(savedCount);
  }
}

main().catch((err) => {
  console.error("💥 Fatal error:", err);
  process.exit(1);
});
