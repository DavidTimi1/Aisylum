import { CalendarPlus, FileSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExtractedDeadline } from "@/lib/router";

interface DeadlineEvidenceCardProps {
  deadline: ExtractedDeadline;
  isSelected: boolean;
  onJumpToSource: (sentenceId: string) => void;
  onExportICS: (deadline: ExtractedDeadline) => void;
}

/**
 * Pure deadline card pairing a date badge, required action, 1-tap evidence link, and .ics export.
 */
export function DeadlineEvidenceCard({
  deadline,
  isSelected,
  onJumpToSource,
  onExportICS,
}: DeadlineEvidenceCardProps) {
  return (
    <div
      className={`state-transition p-4 sm:p-5 rounded-2xl border-2 bg-card space-y-3 ${
        isSelected ? "border-[var(--local-teal)] shadow-xs" : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                deadline.urgency === "critical"
                  ? "bg-[var(--danger-red-bg)] text-[var(--danger-red)]"
                  : "bg-[var(--cloud-amber-bg)] text-[var(--cloud-amber)]"
              }`}
            >
              {deadline.dueDateDisplay}
            </span>
            <span className="text-xs font-mono text-muted-foreground">
              {deadline.dueDateISO}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-foreground">
            {deadline.title}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onJumpToSource(deadline.sourceSentenceId)}
          >
            <FileSearch className="w-3.5 h-3.5 me-1 text-[var(--local-teal)]" />
            [{deadline.sourceSentenceId}]
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onExportICS(deadline)}
            title="Download .ics calendar reminder"
          >
            <CalendarPlus className="w-3.5 h-3.5 me-1" />
            .ics
          </Button>
        </div>
      </div>

      <p className="text-sm sm:text-base text-foreground leading-relaxed">
        {deadline.actionRequired}
      </p>

      {deadline.verbatimQuote && (
        <button
          type="button"
          onClick={() => onJumpToSource(deadline.sourceSentenceId)}
          className="w-full text-start p-3 rounded-lg bg-secondary/60 border-s-4 border-[var(--local-teal)] text-xs text-muted-foreground hover:bg-secondary cursor-pointer state-transition"
        >
          <span className="font-mono font-bold text-[var(--local-teal)] me-1.5">
            [{deadline.sourceSentenceId}]
          </span>
          <span className="italic serif-doc">“{deadline.verbatimQuote}”</span>
        </button>
      )}
    </div>
  );
}

