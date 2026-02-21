import { ScrapedJob } from "../../lib/types";
import { JOB_QUERIES } from "../../lib/constants";

/**
 * Remotive.com — Free JSON API, no key needed.
 * Fetches remote-friendly data engineering jobs.
 */

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  candidate_required_location: string;
  description: string;
  salary: string;
  publication_date: string;
  job_type: string;
}

function matchesQuery(title: string): boolean {
  const lower = title.toLowerCase();
  return JOB_QUERIES.some((q) => lower.includes(q.toLowerCase()));
}

export async function scrapeRemotive(): Promise<ScrapedJob[]> {
  console.log("🌐 [Remotive] Fetching remote data jobs...");

  try {
    const res = await fetch(
      "https://remotive.com/api/remote-jobs?category=data&limit=100"
    );

    if (!res.ok) {
      console.error(`   ❌ [Remotive] HTTP ${res.status}`);
      return [];
    }

    const data = await res.json();
    const jobs: RemotiveJob[] = data.jobs || [];

    const filtered = jobs.filter((j) => matchesQuery(j.title));

    console.log(
      `   📄 [Remotive] ${jobs.length} total, ${filtered.length} matched`
    );

    return filtered.map((j) => ({
      source_id: `remotive-${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || "Remote",
      description: j.description || null,
      apply_link: j.url || null,
      salary: j.salary || null,
      posted_at: j.publication_date || null,
      is_remote: true,
      source: "Remotive",
    }));
  } catch (err) {
    console.error(`   ❌ [Remotive] Failed: ${err}`);
    return [];
  }
}
