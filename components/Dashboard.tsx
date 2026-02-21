"use client";

import { useState, useMemo, useCallback } from "react";
import { Job, JobStats, JobStatus } from "@/lib/types";
import StatsBar from "./StatsBar";
import FiltersBar from "./FiltersBar";
import JobCard from "./JobCard";
import JobDetailPanel from "./JobDetailPanel";
import ToastContainer from "./Toast";

interface DashboardProps {
  initialJobs: Job[];
  initialStats: JobStats;
}

export default function Dashboard({
  initialJobs,
  initialStats,
}: DashboardProps) {
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [stats, setStats] = useState<JobStats>(initialStats);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sponsorshipFilter, setSponsorshipFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [refreshing, setRefreshing] = useState(false);

  const filteredJobs = useMemo(() => {
    let result = [...jobs];

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((j) => j.status === statusFilter);
    }

    // Sponsorship filter
    if (sponsorshipFilter !== "all") {
      result = result.filter((j) => j.sponsorship === sponsorshipFilter);
    }

    // Source filter
    if (sourceFilter !== "all") {
      result = result.filter((j) =>
        j.source?.toLowerCase().includes(sourceFilter.toLowerCase())
      );
    }

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (j) =>
          j.title.toLowerCase().includes(q) ||
          j.company.toLowerCase().includes(q) ||
          j.location?.toLowerCase().includes(q) ||
          j.skills.some((s) => s.toLowerCase().includes(q))
      );
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case "company":
          return a.company.localeCompare(b.company);
        case "title":
          return a.title.localeCompare(b.title);
        default: // newest
          return (
            new Date(b.posted || 0).getTime() -
            new Date(a.posted || 0).getTime()
          );
      }
    });

    return result;
  }, [jobs, search, statusFilter, sponsorshipFilter, sourceFilter, sortBy]);

  const handleStatusChange = useCallback(
    (jobId: string, newStatus: JobStatus) => {
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j))
      );
      setSelectedJob((prev) =>
        prev?.id === jobId ? { ...prev, status: newStatus } : prev
      );

      // Recompute stats
      setStats((prev) => {
        const updated = { ...prev };
        const job = jobs.find((j) => j.id === jobId);
        if (job) {
          const oldStatus = job.status as keyof Omit<
            JobStats,
            "total" | "sponsors"
          >;
          const newStat = newStatus as keyof Omit<
            JobStats,
            "total" | "sponsors"
          >;
          if (oldStatus in updated)
            (updated[oldStatus] as number) = Math.max(
              0,
              (updated[oldStatus] as number) - 1
            );
          if (newStat in updated) (updated[newStat] as number)++;
        }
        return updated;
      });
    },
    [jobs]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [jobsRes, statsRes] = await Promise.all([
        fetch("/api/jobs"),
        fetch("/api/stats"),
      ]);
      if (jobsRes.ok) setJobs(await jobsRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
    } catch {
      // silently fail
    }
    setRefreshing(false);
  };

  return (
    <div className="min-h-screen bg-bg">
      <ToastContainer />

      {/* Header */}
      <header className="border-b border-panel-border bg-panel">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-text-primary font-sans">
              Rakshith&apos;s Job Hunter
            </h1>
            <p className="text-text-muted text-sm font-sans mt-0.5">
              Data Engineer · Senior Data Engineer · USA
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent/10 text-accent text-sm font-sans font-medium hover:bg-accent/20 transition-colors disabled:opacity-50"
          >
            <svg
              className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Stats */}
        <StatsBar stats={stats} />

        {/* Filters */}
        <FiltersBar
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          sponsorshipFilter={sponsorshipFilter}
          onSponsorshipChange={setSponsorshipFilter}
          sourceFilter={sourceFilter}
          onSourceChange={setSourceFilter}
          sortBy={sortBy}
          onSortChange={setSortBy}
          resultCount={filteredJobs.length}
        />

        {/* Job list */}
        <div className="space-y-2">
          {filteredJobs.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-text-muted text-lg font-sans">
                No jobs found matching your filters.
              </p>
              <p className="text-text-muted text-sm font-sans mt-1">
                Try adjusting your search or filter criteria.
              </p>
            </div>
          ) : (
            filteredJobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onClick={() => setSelectedJob(job)}
              />
            ))
          )}
        </div>
      </main>

      {/* Detail panel */}
      {selectedJob && (
        <JobDetailPanel
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
}
