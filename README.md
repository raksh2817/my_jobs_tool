# Rakshith's Job Hunter

A personal job aggregation and tracking dashboard that automatically fetches Data Engineer / Senior Data Engineer job listings from LinkedIn, Indeed, Glassdoor, and ZipRecruiter via the JSearch API, uses Google Gemini AI to analyze each posting (skills, sponsorship, experience level), and presents them in a sleek dark-themed dashboard where a friend can review and apply on your behalf.

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│ GitHub Action │────>│  JSearch API │     │ Google Gemini│
│  (Daily Cron) │     │  (RapidAPI)  │     │  (Free Tier) │
└──────┬───────┘     └──────────────┘     └──────────────┘
       │                                         │
       │  fetch-jobs.ts                          │ analyze
       │                                         │
       ▼                                         ▼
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
| Job Source | JSearch API via RapidAPI |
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

## Cost Breakdown

| Service | Cost |
|---------|------|
| Supabase | $0 (free tier: 500MB DB, 50K rows) |
| JSearch API | $0 (free tier: 200 req/month) |
| Google Gemini | $0 (free tier: 15 req/min, 1M tokens/day) |
| Resend | $0 (free tier: 100 emails/day) |
| Vercel | $0 (free tier) |
| GitHub Actions | $0 (free for public repos, 2000 min/month private) |
| **Total** | **$0/month** |
