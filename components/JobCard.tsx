"use client";

import { Job } from "@/lib/types";
import { STATUS_CONFIG } from "@/lib/constants";
import StatusBadge from "./StatusBadge";

interface JobCardProps {
  job: Job;
  onClick: () => void;
}

function daysAgo(dateStr: string | null): string {
  if (!dateStr) return "";
  const diff = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diff === 0) return "Today";
  if (diff === 1) return "1 day ago";
  return `${diff} days ago`;
}

function sponsorshipBadge(sponsorship: string) {
  switch (sponsorship) {
    case "Yes":
      return (
        <span className="text-xs px-2 py-0.5 rounded-full bg-green-900/30 text-green-400 font-sans">
          ✓ H-1B
        </span>
      );
    case "No":
      return (
        <span className="text-xs px-2 py-0.5 rounded-full bg-red-900/30 text-red-400 font-sans">
          ✕ No Visa
        </span>
      );
    default:
      return (
        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800/50 text-gray-400 font-sans">
          ? Unknown
        </span>
      );
  }
}

export default function JobCard({ job, onClick }: JobCardProps) {
  const config = STATUS_CONFIG[job.status];
  const initial = job.company?.charAt(0).toUpperCase() || "?";

  return (
    <div
      onClick={onClick}
      className="flex items-center gap-4 p-4 rounded-xl border border-panel-border bg-panel hover:border-accent/30 transition-colors cursor-pointer group"
    >
      {/* Company avatar */}
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-sm font-sans shrink-0"
        style={{ backgroundColor: config.color + "CC" }}
      >
        {initial}
      </div>

      {/* Job info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="text-text-primary font-sans font-semibold text-sm truncate">
            {job.title}
          </h3>
          <StatusBadge status={job.status} />
        </div>
        <p className="text-text-secondary text-xs font-sans mt-0.5">
          {job.company}
          {job.location && ` · ${job.location}`}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          {job.salary !== "Not disclosed" && (
            <span className="text-xs text-green-400 font-mono">
              {job.salary}
            </span>
          )}
          {job.experience_text && (
            <span className="text-xs text-text-muted font-mono">
              {job.experience_text}
            </span>
          )}
        </div>
      </div>

      {/* Skills */}
      <div className="hidden md:flex flex-wrap gap-1 max-w-[200px] justify-end">
        {job.skills.slice(0, 3).map((skill) => (
          <span
            key={skill}
            className="text-[10px] px-2 py-0.5 rounded bg-accent/10 text-accent font-mono"
          >
            {skill}
          </span>
        ))}
        {job.skills.length > 3 && (
          <span className="text-[10px] px-1.5 py-0.5 text-text-muted font-mono">
            +{job.skills.length - 3}
          </span>
        )}
      </div>

      {/* Right side */}
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        {sponsorshipBadge(job.sponsorship)}
        <span className="text-[10px] text-text-muted font-mono">
          {job.source}
        </span>
        <span className="text-[10px] text-text-muted font-mono">
          {daysAgo(job.posted)}
        </span>
      </div>
    </div>
  );
}
