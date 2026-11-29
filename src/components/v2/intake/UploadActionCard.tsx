import type React from "react";
import { ArrowRight } from "lucide-react";

interface UploadActionCardProps {
  illustration: React.ReactNode;
  title: string;
  caption: string;
  badge?: string;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Pure, tactile intake action card with SVG visual cue and minimal copy.
 */
export function UploadActionCard({
  illustration,
  title,
  caption,
  badge,
  disabled = false,
  onClick,
}: UploadActionCardProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="state-transition group flex flex-col justify-between p-5 sm:p-6 rounded-2xl border-2 border-border bg-card hover:border-[var(--local-teal)] hover:shadow-xs text-start cursor-pointer disabled:opacity-50 min-h-[168px]"
    >
      <div className="w-full flex items-start justify-between gap-3 mb-4">
        <div className="shrink-0">{illustration}</div>
        {badge && (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--local-teal-bg)] text-[var(--local-teal)]">
            {badge}
          </span>
        )}
      </div>

      <div>
        <div className="text-lg font-bold text-foreground flex items-center gap-2">
          <span>{title}</span>
          <ArrowRight className="w-4 h-4 text-[var(--local-teal)] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 state-transition" />
        </div>
        <p className="text-sm text-muted-foreground mt-1">{caption}</p>
      </div>
    </button>
  );
}

