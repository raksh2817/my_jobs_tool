# Rakshith's Job Hunter

A personal job aggregation and tracking dashboard that automatically fetches Data Engineer / Senior Data Engineer job listings from **8+ sources** — JSearch API (LinkedIn, Indeed, Glassdoor, ZipRecruiter) plus **free web scrapers** (Remotive, RemoteOK, Arbeitnow, Indeed direct, SimplyHired) — uses Google Gemini AI to analyze each posting (skills, sponsorship, experience level), and presents them in a sleek dark-themed dashboard where a friend can review and apply on your behalf.

## Architecture

```
                         fetch-jobs.ts
                              │
               ┌──────────────┼──────────────┐
               ▼              ▼              ▼
        ┌────────────┐ ┌────────────┐ ┌─────────────┐
        │ JSearch API│ │ Free APIs  │ │Web Scrapers │
        │ (RapidAPI) │ │ Remotive   │ │ Indeed HTML │
        │ LinkedIn,  │ │ RemoteOK   │ │ SimplyHired │
        │ Indeed,    │ │ Arbeitnow  │ │   HTML      │
        │ Glassdoor  │ │ (no keys!) │ │ (cheerio)   │
        └─────┬──────┘ └─────┬──────┘ └──────┬──────┘
              └───────────────┼───────────────┘
                              ▼
                    ┌──────────────────┐
                    │  Cross-Source    │
                    │  Deduplication   │
                    └────────┬─────────┘
                             ▼
                    ┌──────────────────┐
                    │  Google Gemini   │
                    │  AI Analysis     │
                    │  (skills, visa,  │
                    │   experience)    │
                    └────────┬─────────┘
                             ▼
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Supabase   │<────│  Next.js API │<────│   Dashboard  │
│ (PostgreSQL) │     │   Routes     │     │   (React)    │
└──────────────┘     └──────────────┘     └──────────────┘
                            │
                            ▼
                     ┌──────────────┐
                     │    Resend    │
                     │   (Email)   │
                     └──────────────┘
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router) + Tailwind CSS |
| Backend | Next.js API Routes |
| Database | Supabase (PostgreSQL) |
| Job Source (API) | JSearch API via RapidAPI |
| Job Source (Free APIs) | Remotive, RemoteOK, Arbeitnow (no keys needed) |
| Job Source (Scrapers) | Indeed, SimplyHired (cheerio HTML parsing) |
| AI Analysis | Google Gemini Flash 2.0 (free tier) |
| Cron | GitHub Actions (daily 8 AM EST) |
| Email | Resend |
| Hosting | Vercel |

## Setup Guide

### 1. Clone the repo

```bash
git clone <your-repo-url>
cd rakshiths-job-hunter
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Open the SQL Editor
3. Paste the contents of `supabase/schema.sql` and run it
4. Copy your project URL and service role key from Settings > API

### 3. Get API keys

| Service | Where to get it | Cost |
|---------|----------------|------|
| JSearch API | [RapidAPI](https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch) | Free tier |
| Google Gemini | [AI Studio](https://aistudio.google.com/apikey) | Free (15 req/min, 1M tokens/day) |
| Resend | [resend.com](https://resend.com) | Free tier (100 emails/day) |

### 4. Set environment variables

Copy `.env.example` to `.env.local` and fill in your keys:

```bash
cp .env.example .env.local
```

### 5. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Test the job fetcher

```bash
# Dry run (prints results without saving to DB)
npm run fetch-jobs:dry

# Real run (saves to Supabase + sends email)
npm run fetch-jobs

# Run ONLY web scrapers (skip JSearch API entirely — useful if you have no RapidAPI key)
SKIP_JSEARCH=true npm run fetch-jobs

# Run ONLY JSearch API (skip web scrapers)
SKIP_SCRAPERS=true npm run fetch-jobs
```

### 7. Deploy to Vercel

1. Push to GitHub
2. Import the repo at [vercel.com](https://vercel.com)
3. Add your environment variables in the Vercel dashboard
4. Deploy

### 8. Set up GitHub Actions

Add these secrets in your repo's Settings > Secrets and variables > Actions:

- `SUPABASE_URL`
- `SUPABASE_KEY`
- `JSEARCH_API_KEY`
- `GEMINI_API_KEY`
- `RESEND_API_KEY`
- `NOTIFICATION_EMAIL`
- `APP_URL`

The cron job runs daily at 8 AM EST. You can also trigger it manually from the Actions tab.

## Customizing Search Queries

Edit the `JOB_QUERIES` array in `lib/constants.ts`:

```typescript
export const JOB_QUERIES = [
  "Data Engineer",
  "Senior Data Engineer",
  "Data Engineer II",
  "Data Platform Engineer",
];
```

## Web Scrapers

The tool includes **5 free scrapers** that require no API keys at all:

| Source | Type | How it works |
|--------|------|-------------|
| Remotive | Free JSON API | Fetches remote data engineering jobs |
| RemoteOK | Free JSON API | Fetches all remote tech jobs, filters by title |
| Arbeitnow | Free JSON API | Fetches job board listings, filters by title |
| Indeed | HTML Scraper | Parses Indeed search results with cheerio |
| SimplyHired | HTML Scraper | Parses SimplyHired search results with cheerio |

Scraped jobs go through the same pipeline: cross-source deduplication, Gemini AI analysis, and Supabase storage. Even if the JSearch API quota runs out, the scrapers will keep finding jobs.

## Cost Breakdown

| Service | Cost |
|---------|------|
| Supabase | $0 (free tier: 500MB DB, 50K rows) |
| JSearch API | $0 (free tier: 200 req/month) |
| Web Scrapers (5) | $0 (no API keys, unlimited) |
| Google Gemini | $0 (free tier: 15 req/min, 1M tokens/day) |
| Resend | $0 (free tier: 100 emails/day) |
| Vercel | $0 (free tier) |
| GitHub Actions | $0 (free for public repos, 2000 min/month private) |
| **Total** | **$0/month** |
