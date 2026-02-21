import { createClient } from "@supabase/supabase-js";
import Dashboard from "@/components/Dashboard";
import { Job, JobStats } from "@/lib/types";

async function getJobs(): Promise<Job[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;

  if (!url || !key) return [];

  const supabase = createClient(url, key);
  const { data } = await supabase
    .from("jobs")
    .select("*")
    .order("posted", { ascending: false });

  return (data as Job[]) || [];
}

async function getStats(): Promise<JobStats> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;

  const defaultStats: JobStats = {
    total: 0,
    new: 0,
    applied: 0,
    interview: 0,
    rejected: 0,
    no_reply: 0,
    skipped: 0,
    offer: 0,
    sponsors: 0,
  };

  if (!url || !key) return defaultStats;

  const supabase = createClient(url, key);
  const { data } = await supabase.from("jobs").select("status, sponsorship");

  if (!data) return defaultStats;

  const stats = { ...defaultStats, total: data.length };
  for (const job of data) {
    const status = job.status as keyof Omit<JobStats, "total" | "sponsors">;
    if (status in stats) {
      (stats[status] as number)++;
    }
    if (job.sponsorship === "Yes") {
      stats.sponsors++;
    }
  }

  return stats;
}

export const dynamic = "force-dynamic";

export default async function Home() {
  const [jobs, stats] = await Promise.all([getJobs(), getStats()]);

  return <Dashboard initialJobs={jobs} initialStats={stats} />;
}
