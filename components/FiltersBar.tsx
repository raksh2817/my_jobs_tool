"use client";

import { JobStatus } from "@/lib/types";
import { STATUS_CONFIG, SOURCES } from "@/lib/constants";

interface FiltersBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusChange: (val: string) => void;
  sponsorshipFilter: string;
  onSponsorshipChange: (val: string) => void;
  sourceFilter: string;
  onSourceChange: (val: string) => void;
  sortBy: string;
  onSortChange: (val: string) => void;
  resultCount: number;
}

const statusOptions: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  ...Object.entries(STATUS_CONFIG).map(([key, cfg]) => ({
    value: key,
    label: cfg.label,
  })),
];

export default function FiltersBar({
  search,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sponsorshipFilter,
  onSponsorshipChange,
  sourceFilter,
  onSourceChange,
  sortBy,
  onSortChange,
  resultCount,
}: FiltersBarProps) {
  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="text"
          placeholder="Search jobs, companies, skills, locations..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-panel border border-panel-border rounded-lg pl-10 pr-4 py-2.5 text-text-primary text-sm font-sans placeholder:text-text-muted focus:outline-none focus:border-accent"
        />
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Status chips */}
        <div className="flex flex-wrap gap-1.5">
          {statusOptions.map((opt) => {
            const isActive = statusFilter === opt.value;
            const statusKey = opt.value as JobStatus;
            const config = STATUS_CONFIG[statusKey];
            return (
              <button
                key={opt.value}
                onClick={() => onStatusChange(opt.value)}
                className={`px-3 py-1 rounded-full text-xs font-sans font-medium transition-colors ${
                  isActive
                    ? "text-white"
                    : "text-text-secondary hover:text-text-primary border border-panel-border"
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor: config?.color || "#8B5CF6",
                      }
                    : undefined
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="h-6 w-px bg-panel-border hidden sm:block" />

        {/* Sponsorship filter */}
        <select
          value={sponsorshipFilter}
          onChange={(e) => onSponsorshipChange(e.target.value)}
          className="bg-panel border border-panel-border rounded-lg px-3 py-1.5 text-text-secondary text-xs font-sans focus:outline-none focus:border-accent"
        >
          <option value="all">All Sponsorship</option>
          <option value="Yes">Sponsors H-1B</option>
          <option value="No">No Sponsorship</option>
          <option value="Unknown">Unknown</option>
        </select>

        {/* Source filter */}
        <select
          value={sourceFilter}
          onChange={(e) => onSourceChange(e.target.value)}
          className="bg-panel border border-panel-border rounded-lg px-3 py-1.5 text-text-secondary text-xs font-sans focus:outline-none focus:border-accent"
        >
          <option value="all">All Sources</option>
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        {/* Sort */}
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value)}
          className="bg-panel border border-panel-border rounded-lg px-3 py-1.5 text-text-secondary text-xs font-sans focus:outline-none focus:border-accent"
        >
          <option value="newest">Newest First</option>
          <option value="company">Company A-Z</option>
          <option value="title">Title A-Z</option>
        </select>

        <span className="text-text-muted text-xs font-mono ml-auto">
          Showing {resultCount} jobs
        </span>
      </div>
    </div>
  );
}
