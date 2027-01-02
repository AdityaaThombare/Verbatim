import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react";
import type { Status } from "../../shared/schema.ts";

interface StatusBadgeProps {
  status: Status;
  compact?: boolean;
}

const STATUS_CONFIG: Record<
  Status,
  {
    label: string;
    className: string;
    Icon: typeof CheckCircle2;
  }
> = {
  Confirmed: {
    label: "Confirmed",
    className:
      "bg-[var(--ok)] text-[#111] border-[var(--ink)]",
    Icon: CheckCircle2,
  },
  Unclear: {
    label: "Unclear",
    className:
      "bg-[var(--warn)] text-[#111] border-[var(--ink)]",
    Icon: AlertTriangle,
  },
  Missing: {
    label: "Missing",
    className:
      "bg-[var(--bad)] text-white border-[var(--ink)]",
    Icon: CircleDashed,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, className, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1 border-2 font-bold uppercase whitespace-nowrap ${
        compact ? "px-1.5 py-0.5 text-[10px] leading-tight" : "px-2 py-0.5 text-[11px] leading-tight"
      } ${className}`}
    >
      <Icon className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
