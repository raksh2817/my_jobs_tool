import { ScrapedJob } from "../../lib/types";
import { scrapeRemotive } from "./remotive";
import { scrapeRemoteOK } from "./remoteok";
import { scrapeArbeitnow } from "./arbeitnow";
import { scrapeIndeed } from "./indeed";
import { scrapeSimplyHired } from "./simplyhired";

interface ScraperResult {
  name: string;
  jobs: ScrapedJob[];
  error?: string;
}

/**
 * Runs all scrapers in parallel with individual error isolation.
 * If one scraper fails, the others still return results.
 */
export async function runAllScrapers(): Promise<ScrapedJob[]> {
  console.log("\n═══════════════════════════════════════════");
  console.log("🕷️  WEB SCRAPERS — Free sources, no API keys");
  console.log("═══════════════════════════════════════════\n");

  const scrapers: { name: string; fn: () => Promise<ScrapedJob[]> }[] = [
    { name: "Remotive", fn: scrapeRemotive },
    { name: "RemoteOK", fn: scrapeRemoteOK },
    { name: "Arbeitnow", fn: scrapeArbeitnow },
    { name: "Indeed", fn: scrapeIndeed },
    { name: "SimplyHired", fn: scrapeSimplyHired },
  ];

  // Run free APIs concurrently, web scrapers sequentially (to be respectful)
  const freeApiScrapers = scrapers.slice(0, 3);
  const webScrapers = scrapers.slice(3);

  const results: ScraperResult[] = [];

  // Run free APIs in parallel
  const apiResults = await Promise.allSettled(
    freeApiScrapers.map(async (s) => {
      try {
        const jobs = await s.fn();
        return { name: s.name, jobs };
      } catch (err) {
        console.error(`❌ [${s.name}] Scraper crashed: ${err}`);
        return { name: s.name, jobs: [], error: String(err) };
      }
    })
  );

  for (const r of apiResults) {
    if (r.status === "fulfilled") {
      results.push(r.value);
    }
  }

  // Run web scrapers sequentially (rate limiting)
  for (const s of webScrapers) {
    try {
      const jobs = await s.fn();
      results.push({ name: s.name, jobs });
    } catch (err) {
      console.error(`❌ [${s.name}] Scraper crashed: ${err}`);
      results.push({ name: s.name, jobs: [], error: String(err) });
    }
  }

  // Print summary
  console.log("\n───────────────────────────────────────────");
  console.log("🕷️  Scraper Summary:");
  let totalScraped = 0;
  for (const r of results) {
    const status = r.error ? "❌" : "✅";
    console.log(`   ${status} ${r.name}: ${r.jobs.length} jobs`);
    totalScraped += r.jobs.length;
  }
  console.log(`   📊 Total scraped: ${totalScraped}`);
  console.log("───────────────────────────────────────────\n");

  return results.flatMap((r) => r.jobs);
}
