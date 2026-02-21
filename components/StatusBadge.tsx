import { STATUS_CONFIG } from "@/lib/constants";
import { JobStatus } from "@/lib/types";

interface StatusBadgeProps {
  status: JobStatus;
  size?: "sm" | "md";
}

export default function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-sans font-medium ${
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm"
      }`}
      style={{
        color: config.color,
        backgroundColor: config.bg,
      }}
    >
      <span>{config.icon}</span>
      {config.label}
    </span>
  );
}
