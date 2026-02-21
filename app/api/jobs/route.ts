import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const source = searchParams.get("source");
    const sponsorship = searchParams.get("sponsorship");
    const search = searchParams.get("search");
    const sort = searchParams.get("sort") || "posted";
    const order = searchParams.get("order") || "desc";

    let query = supabase.from("jobs").select("*");

    if (status && status !== "all") {
      query = query.eq("status", status);
    }
    if (source && source !== "all") {
      query = query.ilike("source", `%${source}%`);
    }
    if (sponsorship && sponsorship !== "all") {
      query = query.eq("sponsorship", sponsorship);
    }
    if (search) {
      query = query.or(
        `title.ilike.%${search}%,company.ilike.%${search}%,location.ilike.%${search}%`
      );
    }

    query = query.order(sort, { ascending: order === "asc" });

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to fetch jobs: ${err}` },
      { status: 500 }
    );
  }
}
