import * as cheerio from "cheerio";
import { ScrapedJob } from "../../lib/types";
import { JOB_QUERIES } from "../../lib/constants";

/**
 * Indeed.com — Web scraper using cheerio.
 * Scrapes search result pages for Data Engineer jobs.
 * No API key needed — direct HTML parsing.
 */

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
];

function randomUA(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function scrapeIndeedQuery(query: string): Promise<ScrapedJob[]> {
  const jobs: ScrapedJob[] = [];
  const encoded = encodeURIComponent(query);

  // Scrape first 2 pages (0, 10)
  for (const start of [0, 10]) {
    try {
      const url = `https://www.indeed.com/jobs?q=${encoded}&l=United+States&fromage=3&start=${start}`;

      const res = await fetch(url, {
        headers: {
          "User-Agent": randomUA(),
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      if (!res.ok) {
        console.error(
          `   ❌ [Indeed] HTTP ${res.status} for "${query}" start=${start}`
        );
        continue;
      }

      const html = await res.text();
      const $ = cheerio.load(html);

      // Indeed uses various class patterns for job cards
      $('div[class*="job_seen_beacon"], div[class*="cardOutline"]').each(
        (_, el) => {
          const $el = $(el);

          const title =
            $el.find('h2 a span[id^="jobTitle"]').text().trim() ||
            $el.find("h2 a").text().trim() ||
            $el.find('a[data-jk]').text().trim();

          const company =
            $el.find('[data-testid="company-name"]').text().trim() ||
            $el.find('span[class*="companyName"]').text().trim() ||
            $el.find(".company").text().trim();

          const location =
            $el.find('[data-testid="text-location"]').text().trim() ||
            $el.find('div[class*="companyLocation"]').text().trim() ||
            $el.find(".companyLocation").text().trim();

          const salary =
            $el
              .find(
                'div[class*="salary-snippet"], div[class*="metadata"][class*="salary"]'
              )
              .text()
              .trim() || null;

          const snippet =
            $el.find('div[class*="job-snippet"]').text().trim() ||
            $el.find("table td").text().trim();

          const link = $el.find("h2 a").attr("href") || $el.find("a[data-jk]").attr("href");
          const jobKey =
            $el.find("a[data-jk]").attr("data-jk") ||
            link?.match(/jk=([a-f0-9]+)/)?.[1];

          if (!title || !company) return;

          const fullLink = link?.startsWith("http")
            ? link
            : link
              ? `https://www.indeed.com${link}`
              : null;

          jobs.push({
            source_id: `indeed-${jobKey || title.replace(/\s+/g, "-").toLowerCase()}-${company.replace(/\s+/g, "-").toLowerCase()}`,
            title,
            company,
            location: location || "United States",
            description: snippet || null,
            apply_link: fullLink,
            salary,
            posted_at: null,
            is_remote:
              location?.toLowerCase().includes("remote") ||
              title.toLowerCase().includes("remote"),
            source: "Indeed (Scraped)",
          });
        }
      );

      await sleep(2000); // Be respectful
    } catch (err) {
      console.error(`   ❌ [Indeed] Scrape error for "${query}": ${err}`);
    }
  }

  return jobs;
}

export async function scrapeIndeed(): Promise<ScrapedJob[]> {
  console.log("🌐 [Indeed] Scraping job listings...");

  const allJobs: ScrapedJob[] = [];
  // Use first 2 queries to stay within reasonable scraping limits
  const queries = JOB_QUERIES.slice(0, 2);

  for (const query of queries) {
    console.log(`   🔍 [Indeed] Searching: "${query}"`);
    const jobs = await scrapeIndeedQuery(query);
    console.log(`   📄 [Indeed] Found ${jobs.length} results for "${query}"`);
    allJobs.push(...jobs);
    await sleep(3000); // Longer delay between different queries
  }

  return allJobs;
}
