import { Check } from "lucide-react";
import type { DocumentStep } from "@/stores/documentDeskStore";

interface CompactStepIndicatorProps {
  currentStep: DocumentStep;
  hasDocument: boolean;
  hasAnalysis: boolean;
  onSelectStep: (step: DocumentStep) => void;
}

const STEPS: Array<{ idx: DocumentStep; label: string }> = [
  { idx: 1, label: "Document" },
  { idx: 2, label: "Mask" },
  { idx: 3, label: "Summary & Reply" },
];

/**
 * Compact, centered floating progression pill (NOT a full-width banner).
 */
export function CompactStepIndicator({
  currentStep,
  hasDocument,
  hasAnalysis,
  onSelectStep,
}: CompactStepIndicatorProps) {
  return (
    <div className="flex justify-center mb-6 sm:mb-8">
      <div
        role="tablist"
        aria-label="Document analysis progress"
        className="inline-flex items-center gap-1 p-1 rounded-full bg-card border border-border shadow-2xs"
      >
        {STEPS.map((s, i) => {
          const isCurrent = currentStep === s.idx;
          const isReachable =
            s.idx === 1 ||
            (s.idx === 2 && hasDocument) ||
            (s.idx === 3 && hasAnalysis);
          const isCompleted =
            !isCurrent &&
            ((s.idx === 1 && hasDocument) ||
              (s.idx === 2 && hasAnalysis) ||
              (s.idx === 3 && hasAnalysis));

          return (
            <div key={s.idx} className="flex items-center">
              <button
                type="button"
                role="tab"
                aria-selected={isCurrent}
                disabled={!isReachable}
                onClick={() => isReachable && onSelectStep(s.idx)}
                className={`state-transition flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
                  isCurrent
                    ? "bg-foreground text-background shadow-2xs"
                    : isCompleted
                    ? "text-[var(--local-teal)] hover:bg-secondary cursor-pointer"
                    : isReachable
                    ? "text-foreground hover:bg-secondary cursor-pointer"
                    : "text-muted-foreground opacity-55 cursor-not-allowed"
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono font-bold ${
                    isCurrent
                      ? "bg-background/20 text-background"
                      : isCompleted
                      ? "bg-[var(--local-teal-bg)] text-[var(--local-teal)]"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  ) : (
                    s.idx
                  )}
                </span>
                <span>{s.label}</span>
              </button>

              {i < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`w-3 h-px mx-0.5 ${
                    currentStep > s.idx || (s.idx === 2 && hasAnalysis)
                      ? "bg-[var(--local-teal)]"
                      : "bg-border"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

