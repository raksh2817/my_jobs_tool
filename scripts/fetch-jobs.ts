import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { Resend } from "resend";
import crypto from "crypto";
import { GeminiAnalysis, JSearchJob, ScrapedJob } from "../lib/types";
import { JOB_QUERIES } from "../lib/constants";
import { runAllScrapers } from "./scrapers";

// ─── Config ──────────────────────────────────────────────
const DRY_RUN = process.env.DRY_RUN === "true";
const DATE_POSTED = process.env.DATE_POSTED || "today";
const SKIP_JSEARCH = process.env.SKIP_JSEARCH === "true";
const SKIP_SCRAPERS = process.env.SKIP_SCRAPERS === "true";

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

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Normalize ScrapedJob → JSearchJob ───────────────────
function scrapedToJSearch(scraped: ScrapedJob): JSearchJob {
  const parts = scraped.location?.split(",").map((s) => s.trim()) || [];
  return {
    job_id: scraped.source_id,
    job_title: scraped.title,
    employer_name: scraped.company,
    job_city: parts[0] || "",
    job_state: parts[1] || "",
    job_country: "US",
    job_description: scraped.description || "",
    job_apply_link: scraped.apply_link || "",
    job_posted_at_datetime_utc: scraped.posted_at || "",
    job_min_salary: null,
    job_max_salary: null,
    job_salary_currency: null,
    job_salary_period: null,
    job_is_remote: scraped.is_remote,
    employer_logo: null,
    job_publisher: scraped.source,
  };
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

async function fetchAllJSearchJobs(): Promise<JSearchJob[]> {
  if (SKIP_JSEARCH || !process.env.JSEARCH_API_KEY) {
    console.log("⏭️  JSearch API skipped (SKIP_JSEARCH=true or no API key)");
    return [];
  }

  console.log("\n═══════════════════════════════════════════");
  console.log("🔎 JSEARCH API — RapidAPI source");
  console.log("═══════════════════════════════════════════\n");

  const allJobs: JSearchJob[] = [];

  for (const query of JOB_QUERIES) {
    console.log(`🔍 Searching: "${query}"`);
    for (let page = 1; page <= 3; page++) {
      try {
        const jobs = await fetchJSearchPage(query, page);
        console.log(`   📄 Page ${page}: ${jobs.length} results`);
        allJobs.push(...jobs);
        await sleep(1000);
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
  const titleCompanySet = new Set<string>();

  for (const job of jobs) {
    const id = makeExternalId(job.job_id, job.job_title);
    if (seen.has(id)) continue;

    // Cross-source dedup by normalized title+company
    const titleCompanyKey = `${job.job_title.toLowerCase().trim()}::${job.employer_name.toLowerCase().trim()}`;
    if (titleCompanySet.has(titleCompanyKey)) continue;

    seen.set(id, job);
    titleCompanySet.add(titleCompanyKey);
  }

  return seen;
}

// ─── Gemini Analysis ─────────────────────────────────────
async function analyzeJob(job: JSearchJob): Promise<GeminiAnalysis | null> {
  const desc = job.job_description
    ? stripHtml(job.job_description).substring(0, 3000)
    : "No description";

  const prompt = `Analyze this job posting and return ONLY a valid JSON object.

Job Title: ${job.job_title}
Company: ${job.employer_name}
Job Description: ${desc}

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
    description: job.job_description
      ? stripHtml(job.job_description).substring(0, 10000)
      : null,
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
async function sendSummaryEmail(
  newCount: number,
  sourceBreakdown: Map<string, number>
) {
  if (!resend || !process.env.NOTIFICATION_EMAIL) {
    console.log("📧 Email not configured, skipping.");
    return;
  }

  const { count } = await supabase
    .from("jobs")
    .select("*", { count: "exact", head: true })
    .eq("status", "new");

  const breakdownHtml = Array.from(sourceBreakdown.entries())
    .map(([src, cnt]) => `<li>${src}: <strong>${cnt}</strong></li>`)
    .join("");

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
          <h3>Source Breakdown:</h3>
          <ul>${breakdownHtml}</ul>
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
  console.log(`🔎 JSearch: ${SKIP_JSEARCH ? "OFF" : "ON"}`);
  console.log(`🕷️  Scrapers: ${SKIP_SCRAPERS ? "OFF" : "ON"}`);
  console.log("");

  // ── Step 1: Collect from all sources ─────────────────
  const allJobs: JSearchJob[] = [];

  // JSearch API
  const jsearchJobs = await fetchAllJSearchJobs();
  allJobs.push(...jsearchJobs);

  // Web scrapers (free APIs + HTML scraping)
  if (!SKIP_SCRAPERS) {
    const scrapedJobs = await runAllScrapers();
    const normalized = scrapedJobs.map(scrapedToJSearch);
    allJobs.push(...normalized);
  }

  console.log(`\n📊 Total raw results: ${allJobs.length}`);

  // ── Step 2: Deduplicate (cross-source) ───────────────
  const uniqueJobs = deduplicateJobs(allJobs);
  console.log(`📊 Unique jobs (after cross-source dedup): ${uniqueJobs.size}`);

  // ── Step 3: Filter out already-seen jobs ─────────────
  const existingIds = new Set<string>();
  if (!DRY_RUN) {
    const { data } = await supabase.from("jobs").select("external_id");
    if (data) {
      data.forEach((row) => existingIds.add(row.external_id));
    }
  }

  const newJobs = Array.from(uniqueJobs.entries()).filter(
    ([id]) => !existingIds.has(id)
  );
  console.log(`📊 New jobs to process: ${newJobs.length}\n`);

  // ── Step 4: Analyze with Gemini and save ─────────────
  let savedCount = 0;
  const sourceBreakdown = new Map<string, number>();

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
        `      Source: ${job.job_publisher || "Unknown"}`
      );
      console.log(
        `      Skills: ${analysis?.skills?.join(", ") || "N/A"}`
      );
      console.log(`      Sponsorship: ${analysis?.sponsorship || "Unknown"}`);
      console.log(
        `      Experience: ${analysis?.experience_text || "N/A"}`
      );
      savedCount++;
      const src = job.job_publisher || "Unknown";
      sourceBreakdown.set(src, (sourceBreakdown.get(src) || 0) + 1);
    } else {
      const saved = await saveJob(job, externalId, analysis);
      if (saved) {
        console.log(`   ✅ Saved to database (source: ${job.job_publisher})`);
        savedCount++;
        const src = job.job_publisher || "Unknown";
        sourceBreakdown.set(src, (sourceBreakdown.get(src) || 0) + 1);
      }
    }
  }

  // ── Step 5: Print summary ────────────────────────────
  console.log("\n═══════════════════════════════════════════");
  console.log("📊 FINAL REPORT");
  console.log("═══════════════════════════════════════════");
  console.log(`   Total collected: ${allJobs.length}`);
  console.log(`   After dedup: ${uniqueJobs.size}`);
  console.log(`   New (not in DB): ${newJobs.length}`);
  console.log(`   Saved: ${savedCount}`);
  if (sourceBreakdown.size > 0) {
    console.log("   By source:");
    Array.from(sourceBreakdown.entries()).forEach(([src, cnt]) => {
      console.log(`     • ${src}: ${cnt}`);
    });
  }
  console.log("═══════════════════════════════════════════\n");

  // ── Step 6: Send summary email ───────────────────────
  if (!DRY_RUN && savedCount > 0) {
    await sendSummaryEmail(savedCount, sourceBreakdown);
  }
}

main().catch((err) => {
  console.error("💥 Fatal error:", err);
  process.exit(1);
});
