import { Check, FileUp, EyeOff, CalendarCheck2 } from "lucide-react";

export type StepIndex = 1 | 2 | 3;

interface VisualStepperProps {
  currentStep: StepIndex;
  hasLetter: boolean;
  hasAnalysis: boolean;
  onSelectStep: (step: StepIndex) => void;
}

const STEPS = [
  {
    idx: 1 as const,
    shortLabel: "Add",
    fullLabel: "Add Letter",
    icon: FileUp,
  },
  {
    idx: 2 as const,
    shortLabel: "Mask",
    fullLabel: "Review Masking",
    icon: EyeOff,
  },
  {
    idx: 3 as const,
    shortLabel: "Act",
    fullLabel: "Deadlines & Reply",
    icon: CalendarCheck2,
  },
];

/**
 * Connected visual stepper with tactile progress rail — replaces text-heavy tabs.
 */
export function VisualStepper({
  currentStep,
  hasLetter,
  hasAnalysis,
  onSelectStep,
}: VisualStepperProps) {
  return (
    <nav
      aria-label="Document workflow progress"
      className="border-b border-border/80 bg-card/60"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3">
        <ol className="flex items-center justify-between gap-2">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const isCurrent = currentStep === s.idx;
            const isDone = currentStep > s.idx;
            const isReachable =
              s.idx === 1 ||
              (s.idx === 2 && hasLetter) ||
              (s.idx === 3 && hasAnalysis);

            return (
              <li
                key={s.idx}
                className={`flex items-center ${
                  i < STEPS.length - 1 ? "flex-1" : ""
                }`}
              >
                <button
                  type="button"
                  disabled={!isReachable}
                  onClick={() => isReachable && onSelectStep(s.idx)}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex items-center gap-2.5 group state-transition ${
                    isReachable ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                  }`}
                >
                  {/* Step Node Circle */}
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center border-2 shrink-0 state-transition ${
                      isCurrent
                        ? "bg-foreground border-foreground text-background shadow-xs"
                        : isDone
                        ? "bg-[var(--local-teal)] border-[var(--local-teal)] text-white"
                        : "bg-background border-border text-muted-foreground"
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <Icon className="w-4 h-4" />
                    )}
                  </span>

                  {/* Concise Label */}
                  <span className="text-start">
                    <span
                      className={`block text-xs sm:text-sm font-bold leading-tight ${
                        isCurrent
                          ? "text-foreground"
                          : isDone
                          ? "text-[var(--local-teal)]"
                          : "text-muted-foreground"
                      }`}
                    >
                      <span className="sm:hidden">{s.shortLabel}</span>
                      <span className="hidden sm:inline">{s.fullLabel}</span>
                    </span>
                  </span>
                </button>

                {/* Connecting Progress Rail */}
                {i < STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="flex-1 mx-2 sm:mx-4 h-0.5 rounded-full bg-border overflow-hidden"
                  >
                    <div
                      className="h-full bg-[var(--local-teal)] state-transition"
                      style={{
                        width: currentStep > s.idx ? "100%" : "0%",
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

