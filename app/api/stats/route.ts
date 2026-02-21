import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { JobStats } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { data, error } = await supabase.from("jobs").select("status, sponsorship");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const stats: JobStats = {
      total: data.length,
      new: 0,
      applied: 0,
      interview: 0,
      rejected: 0,
      no_reply: 0,
      skipped: 0,
      offer: 0,
      sponsors: 0,
    };

    for (const job of data) {
      const status = job.status as keyof Omit<JobStats, "total" | "sponsors">;
      if (status in stats) {
        (stats[status] as number)++;
      }
      if (job.sponsorship === "Yes") {
        stats.sponsors++;
      }
    }

    return NextResponse.json(stats);
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to fetch stats: ${err}` },
      { status: 500 }
    );
  }
}
