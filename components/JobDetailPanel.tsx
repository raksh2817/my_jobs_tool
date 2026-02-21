"use client";

import { Job, JobStatus } from "@/lib/types";
import { STATUS_CONFIG } from "@/lib/constants";
import StatusBadge from "./StatusBadge";
import { showToast } from "./Toast";

interface JobDetailPanelProps {
  job: Job;
  onClose: () => void;
  onStatusChange: (jobId: string, status: JobStatus) => void;
}

export default function JobDetailPanel({
  job,
  onClose,
  onStatusChange,
}: JobDetailPanelProps) {
  const handleStatusClick = async (newStatus: JobStatus) => {
    try {
      const body: Record<string, string> = { status: newStatus };
      if (newStatus === "applied") {
        body.applied_by = "Friend";
      }

      const res = await fetch(`/api/jobs/${job.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error("Failed to update");

      onStatusChange(job.id, newStatus);

      if (newStatus === "applied") {
        showToast("Marked as Applied — Email sent to Rakshith!");
      } else {
        showToast(
          `Status updated to ${STATUS_CONFIG[newStatus].label}`,
          "info"
        );
      }
    } catch {
      showToast("Failed to update status", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg bg-bg border-l border-panel-border overflow-y-auto animate-slide-in-right">
        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h2 className="text-xl font-sans font-bold text-text-primary">
                {job.title}
              </h2>
              <p className="text-text-secondary font-sans">{job.company}</p>
            </div>
            <button
              onClick={onClose}
              className="text-text-muted hover:text-text-primary p-1"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Meta info */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Location", value: job.location || "N/A" },
              { label: "Salary", value: job.salary },
              { label: "Experience", value: job.experience_text || "N/A" },
              { label: "Posted", value: job.posted || "N/A" },
              { label: "Source", value: job.source || "N/A" },
              { label: "Remote", value: job.is_remote ? "Yes" : "No" },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-text-muted text-xs font-sans uppercase tracking-wider">
                  {item.label}
                </p>
                <p className="text-text-primary text-sm font-sans mt-0.5">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* Current status */}
          <div>
            <p className="text-text-muted text-xs font-sans uppercase tracking-wider mb-1">
              Status
            </p>
            <StatusBadge status={job.status} size="md" />
          </div>

          {/* Sponsorship */}
          <div>
            <p className="text-text-muted text-xs font-sans uppercase tracking-wider mb-1">
              H-1B Sponsorship
            </p>
            <p
              className={`text-sm font-sans font-medium ${
                job.sponsorship === "Yes"
                  ? "text-green-400"
                  : job.sponsorship === "No"
                    ? "text-red-400"
                    : "text-gray-400"
              }`}
            >
              {job.sponsorship === "Yes"
                ? "✓ Sponsors H-1B visa"
                : job.sponsorship === "No"
                  ? "✕ Does not sponsor"
                  : "? Not mentioned"}
            </p>
          </div>

          {/* Skills */}
          {job.skills.length > 0 && (
            <div>
              <p className="text-text-muted text-xs font-sans uppercase tracking-wider mb-2">
                Skills
              </p>
              <div className="flex flex-wrap gap-1.5">
                {job.skills.map((skill) => (
                  <span
                    key={skill}
                    className="text-xs px-2.5 py-1 rounded-lg bg-accent/10 text-accent font-mono"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Keywords */}
          {job.keywords.length > 0 && (
            <div>
              <p className="text-text-muted text-xs font-sans uppercase tracking-wider mb-2">
                Keywords
              </p>
              <div className="flex flex-wrap gap-1.5">
                {job.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="text-xs px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-400 font-mono"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          {job.description && (
            <div>
              <p className="text-text-muted text-xs font-sans uppercase tracking-wider mb-2">
                Job Description
              </p>
              <div className="text-text-secondary text-sm font-sans leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto border border-panel-border rounded-lg p-4 bg-panel">
                {job.description}
              </div>
            </div>
          )}

          {/* Status update buttons */}
          <div>
            <p className="text-text-muted text-xs font-sans uppercase tracking-wider mb-2">
              Update Status
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {(Object.keys(STATUS_CONFIG) as JobStatus[]).map((status) => {
                const config = STATUS_CONFIG[status];
                const isActive = job.status === status;
                return (
                  <button
                    key={status}
                    onClick={() => handleStatusClick(status)}
                    disabled={isActive}
                    className={`px-3 py-2 rounded-lg text-xs font-sans font-medium transition-all ${
                      isActive
                        ? "ring-2 ring-offset-1 ring-offset-bg opacity-100"
                        : "opacity-70 hover:opacity-100"
                    }`}
                    style={{
                      backgroundColor: config.bg,
                      color: config.color,
                      ...(isActive
                        ? { ringColor: config.color }
                        : {}),
                    }}
                  >
                    {config.icon} {config.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Open job listing */}
          {job.link && (
            <a
              href={job.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center bg-accent hover:bg-accent/90 text-white py-3 rounded-lg font-sans font-medium transition-colors"
            >
              Open Job Listing →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
