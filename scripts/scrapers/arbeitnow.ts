import { ScrapedJob } from "../../lib/types";
import { JOB_QUERIES } from "../../lib/constants";

/**
 * Arbeitnow.com — Free job board API, no key needed.
 * Returns tech jobs in JSON format.
 */

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  location: string;
  created_at: number; // unix timestamp
  tags: string[];
}

function matchesQuery(title: string): boolean {
  const lower = title.toLowerCase();
  return JOB_QUERIES.some((q) => lower.includes(q.toLowerCase()));
}

export async function scrapeArbeitnow(): Promise<ScrapedJob[]> {
  console.log("🌐 [Arbeitnow] Fetching job listings...");

  const allJobs: ScrapedJob[] = [];

  try {
    // Fetch first 2 pages
    for (let page = 1; page <= 2; page++) {
      const res = await fetch(
        `https://www.arbeitnow.com/api/job-board-api?page=${page}`
      );

      if (!res.ok) {
        console.error(`   ❌ [Arbeitnow] HTTP ${res.status} on page ${page}`);
        break;
      }

      const data = await res.json();
      const jobs: ArbeitnowJob[] = data.data || [];

      if (jobs.length === 0) break;

      const filtered = jobs.filter((j) => matchesQuery(j.title));
      console.log(
        `   📄 [Arbeitnow] Page ${page}: ${jobs.length} total, ${filtered.length} matched`
      );

      for (const j of filtered) {
        allJobs.push({
          source_id: `arbeitnow-${j.slug}`,
          title: j.title,
          company: j.company_name,
          location: j.location || (j.remote ? "Remote" : "Unknown"),
          description: j.description || null,
          apply_link: j.url || null,
          salary: null,
          posted_at: j.created_at
            ? new Date(j.created_at * 1000).toISOString()
            : null,
          is_remote: j.remote,
          source: "Arbeitnow",
        });
      }
    }
  } catch (err) {
    console.error(`   ❌ [Arbeitnow] Failed: ${err}`);
  }

  return allJobs;
}
