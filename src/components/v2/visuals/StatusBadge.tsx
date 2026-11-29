import type React from "react";

export type StatusTone = "local" | "cloud" | "danger" | "neutral";

interface StatusBadgeProps {
  tone: StatusTone;
  icon?: React.ReactNode;
  label: string;
  title?: string;
  className?: string;
}

const TONE_STYLES: Record<StatusTone, string> = {
  local:
    "bg-[var(--local-teal-bg)] text-[var(--local-teal)] border-[var(--local-teal)]/30",
  cloud:
    "bg-[var(--cloud-amber-bg)] text-[var(--cloud-amber)] border-[var(--cloud-amber)]/30",
  danger:
    "bg-[var(--danger-red-bg)] text-[var(--danger-red)] border-[var(--danger-red)]/30",
  neutral: "bg-secondary text-foreground border-border",
};

/**
 * Pure semantic badge: never relies on color alone — always pairs an icon + concise label.
 */
export function StatusBadge({
  tone,
  icon,
  label,
  title,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${TONE_STYLES[tone]} ${className}`}
    >
      {icon && <span className="shrink-0 flex items-center">{icon}</span>}
      <span>{label}</span>
    </span>
  );
}

