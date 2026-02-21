import { JobStatus } from "./types";

export const STATUS_CONFIG: Record<
  JobStatus,
  { label: string; color: string; bg: string; icon: string }
> = {
  new: { label: "New", color: "#3B82F6", bg: "#EFF6FF", icon: "✦" },
  applied: { label: "Applied", color: "#8B5CF6", bg: "#F5F3FF", icon: "→" },
  interview: {
    label: "Interview",
    color: "#F59E0B",
    bg: "#FFFBEB",
    icon: "◆",
  },
  rejected: { label: "Rejected", color: "#EF4444", bg: "#FEF2F2", icon: "✕" },
  no_reply: { label: "No Reply", color: "#6B7280", bg: "#F3F4F6", icon: "○" },
  skipped: { label: "Skipped", color: "#9CA3AF", bg: "#F9FAFB", icon: "—" },
  offer: { label: "Offer!", color: "#10B981", bg: "#ECFDF5", icon: "★" },
};

export const JOB_QUERIES = [
  "Data Engineer",
  "Senior Data Engineer",
  "Data Engineer II",
  "Data Platform Engineer",
];

export const SOURCES = [
  "LinkedIn",
  "Indeed",
  "Glassdoor",
  "ZipRecruiter",
  "Remotive",
  "RemoteOK",
  "Arbeitnow",
  "Indeed (Scraped)",
  "SimplyHired (Scraped)",
];
