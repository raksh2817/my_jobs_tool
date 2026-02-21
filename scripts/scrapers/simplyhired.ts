import * as cheerio from "cheerio";
import { ScrapedJob } from "../../lib/types";
import { JOB_QUERIES } from "../../lib/constants";

/**
 * SimplyHired.com — Web scraper using cheerio.
 * Scrapes search results for Data Engineer jobs.
 * No API key needed — direct HTML parsing.
 */

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function scrapeSimplyHiredQuery(
  query: string
): Promise<ScrapedJob[]> {
  const jobs: ScrapedJob[] = [];
  const encoded = encodeURIComponent(query);

  try {
    const url = `https://www.simplyhired.com/search?q=${encoded}&l=United+States&t=3`;

    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!res.ok) {
      console.error(`   ❌ [SimplyHired] HTTP ${res.status} for "${query}"`);
      return [];
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    $(
      'article[data-testid="searchSerpJob"], li[class*="SerpJob"], div[class*="jobposting"]'
    ).each((_, el) => {
      const $el = $(el);

      const title =
        $el.find("h2 a").text().trim() ||
        $el.find('a[data-testid="searchSerpJobTitle"]').text().trim() ||
        $el.find("h3 a").text().trim();

      const company =
        $el
          .find(
            'span[data-testid="searchSerpJobCompany"], span[class*="companyName"]'
          )
          .text()
          .trim() ||
        $el.find("p.company").text().trim();

      const location =
        $el
          .find(
            'span[data-testid="searchSerpJobLocation"], span[class*="jobLocation"]'
          )
          .text()
          .trim() || null;

      const salary =
        $el
          .find(
            'span[data-testid="searchSerpJobSalary"], div[class*="salary"]'
          )
          .text()
          .trim() || null;

      const link = $el.find("h2 a, h3 a").attr("href");
      const snippet = $el.find('p[class*="snippet"]').text().trim();

      if (!title || !company) return;

      const fullLink = link?.startsWith("http")
        ? link
        : link
          ? `https://www.simplyhired.com${link}`
          : null;

      jobs.push({
        source_id: `simplyhired-${title.replace(/\s+/g, "-").toLowerCase()}-${company.replace(/\s+/g, "-").toLowerCase()}`,
        title,
        company,
        location,
        description: snippet || null,
        apply_link: fullLink,
        salary,
        posted_at: null,
        is_remote:
          location?.toLowerCase().includes("remote") ||
          title.toLowerCase().includes("remote"),
        source: "SimplyHired (Scraped)",
      });
    });
  } catch (err) {
    console.error(`   ❌ [SimplyHired] Scrape error for "${query}": ${err}`);
  }

  return jobs;
}

export async function scrapeSimplyHired(): Promise<ScrapedJob[]> {
  console.log("🌐 [SimplyHired] Scraping job listings...");

  const allJobs: ScrapedJob[] = [];
  const queries = JOB_QUERIES.slice(0, 2);

  for (const query of queries) {
    console.log(`   🔍 [SimplyHired] Searching: "${query}"`);
    const jobs = await scrapeSimplyHiredQuery(query);
    console.log(
      `   📄 [SimplyHired] Found ${jobs.length} results for "${query}"`
    );
    allJobs.push(...jobs);
    await sleep(3000);
  }

  return allJobs;
}
