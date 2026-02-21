import { ScrapedJob } from "../../lib/types";
import { JOB_QUERIES } from "../../lib/constants";

/**
 * RemoteOK.com — Free JSON API, no key needed.
 * Returns remote tech jobs in JSON format.
 */

interface RemoteOKJob {
  id: string;
  slug: string;
  company: string;
  position: string;
  description: string;
  location: string;
  salary_min: number;
  salary_max: number;
  url: string;
  date: string;
  tags: string[];
}

function matchesQuery(title: string): boolean {
  const lower = title.toLowerCase();
  return JOB_QUERIES.some((q) => lower.includes(q.toLowerCase()));
}

export async function scrapeRemoteOK(): Promise<ScrapedJob[]> {
  console.log("🌐 [RemoteOK] Fetching remote jobs...");

  try {
    const res = await fetch("https://remoteok.com/api", {
      headers: {
        "User-Agent": "RakshithJobHunter/1.0",
      },
    });

    if (!res.ok) {
      console.error(`   ❌ [RemoteOK] HTTP ${res.status}`);
      return [];
    }

    const data = await res.json();
    // First element is metadata, skip it
    const jobs: RemoteOKJob[] = Array.isArray(data) ? data.slice(1) : [];

    const filtered = jobs.filter(
      (j) => j.position && matchesQuery(j.position)
    );

    console.log(
      `   📄 [RemoteOK] ${jobs.length} total, ${filtered.length} matched`
    );

    return filtered.map((j) => {
      let salary: string | null = null;
      if (j.salary_min && j.salary_max) {
        salary = `USD ${j.salary_min.toLocaleString()} – ${j.salary_max.toLocaleString()} / year`;
      } else if (j.salary_min) {
        salary = `USD ${j.salary_min.toLocaleString()}+ / year`;
      }

      return {
        source_id: `remoteok-${j.id || j.slug}`,
        title: j.position,
        company: j.company,
        location: j.location || "Remote",
        description: j.description || null,
        apply_link: j.url || null,
        salary,
        posted_at: j.date || null,
        is_remote: true,
        source: "RemoteOK",
      };
    });
  } catch (err) {
    console.error(`   ❌ [RemoteOK] Failed: ${err}`);
    return [];
  }
}
