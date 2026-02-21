import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

function getResend() {
  return process.env.RESEND_API_KEY
    ? new Resend(process.env.RESEND_API_KEY)
    : null;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const { status, applied_by, notes } = body;

    const updateData: Record<string, unknown> = {};
    if (status) updateData.status = status;
    if (applied_by) updateData.applied_by = applied_by;
    if (notes !== undefined) updateData.notes = notes;

    const { data, error } = await supabase
      .from("jobs")
      .update(updateData)
      .eq("id", params.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Send email notification when status changes to "applied"
    if (status === "applied" && data) {
      await sendAppliedEmail(data.title, data.company, applied_by || "Someone");
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to update job: ${err}` },
      { status: 500 }
    );
  }
}

async function sendAppliedEmail(
  title: string,
  company: string,
  appliedBy: string
) {
  const resend = getResend();
  if (!resend || !process.env.NOTIFICATION_EMAIL) return;

  try {
    await resend.emails.send({
      from: "Job Hunter <onboarding@resend.dev>",
      to: process.env.NOTIFICATION_EMAIL,
      subject: `✓ Applied: ${title} @ ${company}`,
      html: `
        <div style="font-family: sans-serif; max-width: 500px;">
          <h2>✓ Job Application Submitted</h2>
          <p><strong>${title}</strong> at <strong>${company}</strong></p>
          <p>Applied by: <strong>${appliedBy}</strong></p>
          <p>Time: ${new Date().toLocaleString("en-US", { timeZone: "America/New_York" })}</p>
          <br/>
          <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}"
             style="background: #8B5CF6; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none;">
            Open Dashboard →
          </a>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send applied email:", err);
  }
}
