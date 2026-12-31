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
      "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    Icon: CheckCircle2,
  },
  Unclear: {
    label: "Unclear",
    className:
      "bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]",
    Icon: AlertTriangle,
  },
  Missing: {
    label: "Missing",
    className:
      "bg-[#FFF1F2] text-[#9F1239] border-[#FECDD3]",
    Icon: CircleDashed,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, className, Icon } = STATUS_CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border font-medium whitespace-nowrap ${
        compact ? "px-1.5 py-0.5 text-[11px] leading-tight" : "px-2 py-0.5 text-xs leading-tight"
      } ${className}`}
    >
      <Icon className={compact ? "h-3 w-3 shrink-0" : "h-3.5 w-3.5 shrink-0"} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
