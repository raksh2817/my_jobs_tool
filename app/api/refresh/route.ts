import { NextResponse } from "next/server";

export async function POST() {
  // In production, this would trigger the fetch-jobs script.
  // For Vercel deployment, this is a placeholder — the actual fetching
  // runs via GitHub Actions cron. This endpoint can be extended to
  // run the fetch logic inline if needed.
  return NextResponse.json({
    message:
      "Job fetch is handled by GitHub Actions cron. Use workflow_dispatch to trigger manually.",
  });
}
