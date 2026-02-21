export type JobStatus =
  | "new"
  | "applied"
  | "interview"
  | "rejected"
  | "no_reply"
  | "skipped"
  | "offer";

export type Sponsorship = "Yes" | "No" | "Unknown";

export interface Job {
  id: string;
  external_id: string;
  title: string;
  company: string;
  location: string | null;
  salary: string;
  posted: string | null;
  source: string | null;
  link: string | null;
  description: string | null;
  skills: string[];
  keywords: string[];
  sponsorship: Sponsorship;
  experience_text: string | null;
  status: JobStatus;
  is_remote: boolean;
  notes: string | null;
  applied_by: string | null;
  applied_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobStats {
  total: number;
  new: number;
  applied: number;
  interview: number;
  rejected: number;
  no_reply: number;
  skipped: number;
  offer: number;
  sponsors: number;
}

export interface GeminiAnalysis {
  skills: string[];
  keywords: string[];
  sponsorship: Sponsorship;
  experience_years_required: number | null;
  experience_text: string;
  is_entry_to_mid_level: boolean;
}

/** Normalized job from any scraper source (free APIs + web scraping) */
export interface ScrapedJob {
  source_id: string;
  title: string;
  company: string;
  location: string | null;
  description: string | null;
  apply_link: string | null;
  salary: string | null;
  posted_at: string | null;
  is_remote: boolean;
  source: string;
}

export interface JSearchJob {
  job_id: string;
  job_title: string;
  employer_name: string;
  job_city: string;
  job_state: string;
  job_country: string;
  job_description: string;
  job_apply_link: string;
  job_posted_at_datetime_utc: string;
  job_min_salary: number | null;
  job_max_salary: number | null;
  job_salary_currency: string | null;
  job_salary_period: string | null;
  job_is_remote: boolean;
  employer_logo: string | null;
  job_publisher: string;
}
