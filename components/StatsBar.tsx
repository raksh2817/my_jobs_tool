"use client";

import { JobStats } from "@/lib/types";

interface StatsBarProps {
  stats: JobStats;
}

const statCards: {
  key: keyof JobStats;
  label: string;
  color: string;
}[] = [
  { key: "total", label: "Total Jobs", color: "#E2E8F0" },
  { key: "new", label: "New", color: "#3B82F6" },
  { key: "applied", label: "Applied", color: "#8B5CF6" },
  { key: "interview", label: "Interviews", color: "#F59E0B" },
  { key: "offer", label: "Offers", color: "#10B981" },
  { key: "sponsors", label: "H-1B Sponsors", color: "#EC4899" },
];

export default function StatsBar({ stats }: StatsBarProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {statCards.map((card) => (
        <div
          key={card.key}
          className="rounded-xl border border-panel-border bg-panel p-4"
        >
          <p className="text-text-muted text-xs font-sans uppercase tracking-wider">
            {card.label}
          </p>
          <p
            className="text-2xl font-bold font-mono mt-1"
            style={{ color: card.color }}
          >
            {stats[card.key]}
          </p>
        </div>
      ))}
    </div>
  );
}
