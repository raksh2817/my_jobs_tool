# Claude Code Prompt — Build "Rakshith's Job Hunter" Application

## PROJECT OVERVIEW

Build a full-stack web application called **"Rakshith's Job Hunter"** — a personal job aggregation and tracking tool. This tool automatically fetches Data Engineer / Senior Data Engineer job listings from multiple platforms (LinkedIn, Indeed, Glassdoor, ZipRecruiter), uses AI to analyze each job description, and presents them in a clean dashboard. My friend will use this dashboard to review jobs and apply on my behalf. I should get an email notification every time he marks a job as "Applied."

This is a personal tool — not a SaaS product. Keep it simple, functional, and easy to maintain.

---

## TECH STACK

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend** | Next.js 14 (App Router) + Tailwind CSS | Easy to deploy on Vercel, great DX |
| **Backend API** | Next.js API Routes (inside the same Next.js app) | No separate server needed |
| **Database** | Supabase (PostgreSQL) | Free tier, real-time, easy setup |
| **Job Source** | JSearch API via RapidAPI | Aggregates LinkedIn, Indeed, Glassdoor, ZipRecruiter in one API |
| **AI Analysis** | Google Gemini Flash 2.0 (free tier — 15 req/min, 1M tokens/day) | Extract skills, detect sponsorship, filter experience |
| **Job Fetcher Cron** | GitHub Actions (runs daily at 8 AM EST) | Free, reliable, no server needed |
| **Email** | Resend (or Nodemailer with Gmail SMTP) | Email notifications |
| **Hosting** | Vercel | Free tier, instant deploys |

---

## FEATURES TO BUILD

### 1. Job Fetcher Script (`scripts/fetch-jobs.ts`)

A standalone TypeScript/Node.js script that:

- Searches the JSearch API (RapidAPI) with these queries:
  - "Data Engineer"
  - "Senior Data Engineer"  
  - "Data Engineer II"
  - "Data Platform Engineer"
- Location: United States only
- Date posted: Today (configurable to "3days", "week")
- Fetches 3 pages per query (10 results per page)
- Normalizes raw API response into a standard job object
- Deduplicates jobs by a hash of (job_id + title)
- Sends each unique job description to Google Gemini API (free) for analysis
- Gemini extracts:
  - `skills`: array of technical skills mentioned (Python, Spark, AWS, SQL, etc.)
  - `keywords`: domain terms (ETL, Data Lake, Streaming, etc.)
  - `sponsorship`: "Yes" | "No" | "Unknown" — based on phrases like "visa sponsorship available", "must be authorized to work in the US" (= No), "H-1B" etc.
  - `experience_years_required`: number or null
  - `experience_text`: human-readable like "2-4 years"
  - `is_entry_to_mid_level`: boolean — true if suitable for someone with <4 years experience
- Filters OUT jobs that require more than 4 years of experience
- Saves qualifying jobs to Supabase (skip if external_id already exists)
- Sends me a summary email: "X new jobs found today"
- The script should be runnable standalone: `npx tsx scripts/fetch-jobs.ts`
- Should also work in GitHub Actions

**JSearch API details:**
- Endpoint: `https://jsearch.p.rapidapi.com/search`
- Headers: `X-RapidAPI-Key` and `X-RapidAPI-Host: jsearch.p.rapidapi.com`
- Params: `query`, `page`, `num_pages`, `date_posted`, `country: "us"`, `employment_types: "FULLTIME"`

**Google Gemini API details:**
- Use the `@google/generative-ai` npm package (official SDK)
- Model: `gemini-2.0-flash` (free tier: 15 requests/minute, 1 million tokens/day — way more than needed)
- Get a free API key at: https://aistudio.google.com/apikey
- Set `responseMimeType: "application/json"` in generationConfig to force JSON output (Gemini supports native JSON mode — no need to parse markdown)

**Gemini setup:**
```typescript
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
const model = genAI.getGenerativeModel({ 
  model: "gemini-2.0-flash",
  generationConfig: {
    responseMimeType: "application/json",  // Forces clean JSON output
  }
});

const result = await model.generateContent(prompt);
const analysis = JSON.parse(result.response.text());
```

**Gemini prompt for job analysis:**
```
Analyze this job posting and return ONLY a valid JSON object.

Job Title: {title}
Company: {company}
Job Description: {description (first 3000 chars)}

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
- is_entry_to_mid_level: true if someone with <4 years experience would qualify.
```

### 2. Database Schema (Supabase)

Create a `jobs` table:

```sql
CREATE TABLE jobs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    external_id TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT,
    salary TEXT DEFAULT 'Not disclosed',
    posted DATE,
    source TEXT,
    link TEXT,
    description TEXT,
    skills TEXT[] DEFAULT '{}',
    keywords TEXT[] DEFAULT '{}',
    sponsorship TEXT DEFAULT 'Unknown' CHECK (sponsorship IN ('Yes', 'No', 'Unknown')),
    experience_text TEXT,
    status TEXT DEFAULT 'new' CHECK (status IN ('new', 'applied', 'interview', 'rejected', 'no_reply', 'skipped', 'offer')),
    is_remote BOOLEAN DEFAULT FALSE,
    notes TEXT,
    applied_by TEXT,
    applied_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_posted ON jobs(posted DESC);
CREATE INDEX idx_jobs_sponsorship ON jobs(sponsorship);
CREATE INDEX idx_jobs_source ON jobs(source);

-- Auto-update timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    IF NEW.status = 'applied' AND (OLD.status IS NULL OR OLD.status != 'applied') THEN
        NEW.applied_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_timestamp
    BEFORE UPDATE ON jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();
```

Also provide the schema SQL file at `supabase/schema.sql` so I can paste it into Supabase SQL Editor.

### 3. Next.js API Routes

**`GET /api/jobs`**
- Query params: `status`, `source`, `sponsorship`, `search`, `sort`, `order`
- Returns filtered, sorted jobs from Supabase
- Default sort: newest first by `posted`

**`PATCH /api/jobs/[id]`**
- Body: `{ status: "applied", applied_by: "Friend Name" }`
- Updates the job status in Supabase
- If status is "applied", sends an email notification to me (rakshith) with the job title and company
- Returns the updated job

**`GET /api/stats`**
- Returns counts: total, new, applied, interview, rejected, offer, sponsors

**`POST /api/jobs/refresh`** (optional)
- Triggers the job fetch pipeline on demand
- Runs the same logic as the cron script

### 4. Frontend Dashboard (Next.js Pages)

Build a single-page dashboard at `/` with the following:

#### Header
- App name: "Rakshith's Job Hunter"
- Subtitle: "Data Engineer · Senior Data Engineer · USA"
- Last sync timestamp
- Refresh button (calls `/api/jobs/refresh` or just re-fetches data)

#### Stats Bar
- 6 stat cards in a row: Total Jobs, New, Applied, Interviews, Offers, Sponsors H-1B
- Each shows count with a colored accent

#### Filters Bar
- **Search input**: Searches across title, company, skills, location (client-side filtering is fine)
- **Status filter**: Chips for All, New, Applied, Interview, Rejected, Skipped
- **Sponsorship filter**: All, Sponsors, No Sponsor, Unknown
- **Source dropdown**: All, LinkedIn, Indeed, Glassdoor, ZipRecruiter
- **Sort dropdown**: Newest First, Company A-Z, Title A-Z
- Show result count: "Showing X jobs"

#### Job List
- Each job is a row/card showing:
  - Company initial avatar (colored by status)
  - Job title + company name
  - Location, salary range, experience level
  - Top 3 skill tags (with "+N" if more)
  - Sponsorship badge: "✓ H-1B" (green), "✕ No Visa" (red), "? Unknown" (gray)
  - Source name + "X days ago"
  - Status badge (colored by status: New=blue, Applied=purple, Interview=amber, etc.)
- Clicking a row opens a detail panel

#### Job Detail Panel (slide-in from right)
- Full job info: title, company, location, salary, experience, posted date, source
- All skills as tags
- All keywords as tags
- Sponsorship status prominently displayed
- Full job description text
- **Status update buttons**: Grid of buttons for each status (New, Applied, Interview, Rejected, No Reply, Skipped, Offer). Clicking one updates the status via API.
- **"Open Job Listing →" button**: Opens the job link in a new tab
- When status is changed to "Applied", show a toast notification: "Marked as Applied — Email sent to Rakshith!"

#### Status Definitions & Colors
```
new:       { label: "New",       color: "#3B82F6", bg: "#EFF6FF",  icon: "✦" }
applied:   { label: "Applied",   color: "#8B5CF6", bg: "#F5F3FF",  icon: "→" }
interview: { label: "Interview", color: "#F59E0B", bg: "#FFFBEB",  icon: "◆" }
rejected:  { label: "Rejected",  color: "#EF4444", bg: "#FEF2F2",  icon: "✕" }
no_reply:  { label: "No Reply",  color: "#6B7280", bg: "#F3F4F6",  icon: "○" }
skipped:   { label: "Skipped",   color: "#9CA3AF", bg: "#F9FAFB",  icon: "—" }
offer:     { label: "Offer!",    color: "#10B981", bg: "#ECFDF5",  icon: "★" }
```

### 5. Email Notifications

Two types of emails:

**a) Daily Digest (sent after cron job):**
- Subject: "🎯 X New Data Engineer Jobs Found!"
- HTML email with: new job count, total jobs with "New" status, link to dashboard

**b) Applied Notification (sent instantly when friend marks "Applied"):**
- Subject: "✓ Applied: {Job Title} @ {Company}"
- HTML email with: job title, company, who applied, timestamp, link to dashboard

Use Resend (`npm install resend`) or Nodemailer with Gmail SMTP — whichever is simpler to set up.

### 6. GitHub Actions Cron Job (`.github/workflows/fetch-jobs.yml`)

```yaml
name: Daily Job Fetch
on:
  schedule:
    - cron: '0 13 * * *'  # 8 AM EST = 13:00 UTC
  workflow_dispatch:  # Manual trigger
jobs:
  fetch:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npx tsx scripts/fetch-jobs.ts
        env:
          JSEARCH_API_KEY: ${{ secrets.JSEARCH_API_KEY }}
          GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.SUPABASE_KEY }}
          RESEND_API_KEY: ${{ secrets.RESEND_API_KEY }}
          NOTIFICATION_EMAIL: ${{ secrets.NOTIFICATION_EMAIL }}
```

---

## UI/UX DESIGN REQUIREMENTS

- **Theme**: Dark mode — dark gray/navy background (#0F1117), with subtle glass-morphism panels
- **Typography**: Use "DM Sans" for UI text, "JetBrains Mono" for code/metadata
- **Animations**: Subtle — cards fade in on load, toast notifications slide in, detail panel slides from right
- **Responsive**: Should work on desktop and tablet (friend might use either)
- **Toast notifications**: Show at top-right, auto-dismiss after 3 seconds
- **Color palette**: 
  - Background: #0F1117
  - Panel: rgba(255,255,255,0.04) with 1px border rgba(255,255,255,0.06)
  - Primary accent: #8B5CF6 (purple)
  - Secondary: #3B82F6 (blue)
  - Text: #E2E8F0 (primary), #94A3B8 (secondary), #64748B (muted)

---

## ENVIRONMENT VARIABLES NEEDED

Create a `.env.local` file:

```
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_supabase_service_role_key

# JSearch API (RapidAPI)
JSEARCH_API_KEY=your_rapidapi_key

# Google Gemini API (FREE — get key at https://aistudio.google.com/apikey)
GEMINI_API_KEY=your_gemini_api_key

# Email (Resend)
RESEND_API_KEY=your_resend_api_key
NOTIFICATION_EMAIL=rakshith@email.com

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Also create a `.env.example` with placeholder values and comments explaining where to get each key.

---

## FILE STRUCTURE

```
job-hunter/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                    # Main dashboard
│   ├── globals.css
│   └── api/
│       ├── jobs/
│       │   ├── route.ts            # GET /api/jobs
│       │   └── [id]/
│       │       └── route.ts        # PATCH /api/jobs/[id]
│       ├── stats/
│       │   └── route.ts            # GET /api/stats
│       └── refresh/
│           └── route.ts            # POST /api/jobs/refresh (optional)
├── components/
│   ├── Dashboard.tsx               # Main dashboard component
│   ├── JobCard.tsx                  # Individual job row
│   ├── JobDetailPanel.tsx          # Slide-in detail view
│   ├── StatsBar.tsx                # Stats cards row
│   ├── FiltersBar.tsx              # Search + filters
│   ├── StatusBadge.tsx             # Reusable status badge
│   └── Toast.tsx                   # Toast notification
├── lib/
│   ├── supabase.ts                 # Supabase client setup
│   ├── types.ts                    # TypeScript interfaces
│   └── constants.ts                # Status config, colors, etc.
├── scripts/
│   └── fetch-jobs.ts               # Standalone job fetcher (runs via cron)
├── supabase/
│   └── schema.sql                  # Database schema
├── .github/
│   └── workflows/
│       └── fetch-jobs.yml          # Daily cron
├── .env.example
├── .env.local                      # (gitignored)
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
└── README.md                       # Setup instructions
```

---

## IMPLEMENTATION NOTES

1. **Start with the database**: Create the schema file first, as everything depends on it.

2. **Build the fetcher script next**: This populates the database. Include proper error handling, rate limiting (1 sec between API calls), and logging with emojis for readability.

3. **Then build the API routes**: Simple CRUD operations with Supabase client.

4. **Finally build the UI**: The dashboard is the main deliverable — make it look professional and polished.

5. **Error handling**: Every API call should have try/catch. Show user-friendly error messages in the UI. Never crash silently.

6. **TypeScript**: Use proper types everywhere. Define interfaces for Job, JobStatus, Stats, etc.

7. **No authentication needed**: This is a personal tool. No login required. (But Supabase RLS can be added later if needed.)

8. **Deduplication**: Use `external_id` (MD5 hash of job_id + title) to prevent duplicates. The fetcher should check Supabase before inserting.

9. **Rate limiting**: Add 1-second delays between JSearch API calls and 4-second delays between Gemini API calls to stay well within the free tier's 15 requests/minute limit.

10. **The dashboard should load fast**: Fetch jobs on the server side (Next.js server component) for the initial load, then use client-side filtering/sorting for interactivity.

---

## README

Include a comprehensive README.md with:
- What this app does (1 paragraph)
- Architecture diagram (ASCII)
- Step-by-step setup guide:
  1. Clone repo
  2. Create Supabase project + run schema SQL
  3. Get API keys (RapidAPI, Google Gemini, Resend)
  4. Set environment variables
  5. Run locally: `npm run dev`
  6. Deploy to Vercel
  7. Set up GitHub Actions secrets for daily cron
- How to customize search queries
- Cost breakdown (completely $0 — all services on free tiers)

---

## IMPORTANT CONSTRAINTS

- Do NOT use any web scraping. Only use the JSearch API.
- Do NOT build authentication/login. This is a personal tool.
- Do NOT over-engineer. Keep it simple and maintainable.
- Do NOT use any paid services. Everything should be on free tiers. Google Gemini free tier gives 1M tokens/day which is more than enough.
- Install the Google Gemini SDK: `npm install @google/generative-ai`
- Make sure all files are complete and working — no placeholder code or TODOs.
- Test the fetcher script with a dry-run mode that prints results without saving to DB.

---

Now build the entire application. Start with `package.json`, then the database schema, then the lib files, then the fetcher script, then the API routes, then the UI components, then the GitHub Actions workflow, and finally the README.
