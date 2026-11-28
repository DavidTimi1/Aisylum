import { useEffect, useState } from "react";
import { Sparkles, BookOpenCheck, Clock } from "lucide-react";

const PREPARATION_STEPS = [
  "Structuring vocabulary and grammar exercises...",
  "Crafting interactive pronunciation prompts...",
  "Tailoring questions to your current module...",
  "Finalizing answers and saving lesson for offline access...",
];

export function LessonSkeleton({
  moduleTitle,
  languageName,
}: {
  moduleTitle?: string;
  languageName?: string;
}) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % PREPARATION_STEPS.length);
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="p-6 md:p-8 rounded-2xl border border-foreground/10 bg-background/60 shadow-xs space-y-6">
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        <div className="h-12 w-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
          <Sparkles className="w-6 h-6 text-primary animate-pulse" />
        </div>

        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-foreground montserrat-font">
            Preparing your {languageName ? `${languageName} ` : ""}lesson...
          </h3>
          <p className="text-sm text-foreground/70">
            {moduleTitle
              ? `Building custom exercises for "${moduleTitle}". This usually takes 15–30 seconds.`
              : "Building custom exercises for this module. This usually takes 15–30 seconds."}
          </p>
        </div>
      </div>

      {/* Animated step indicator */}
      <div className="p-4 rounded-xl bg-foreground/5 border border-foreground/10 space-y-3">
        <div className="flex items-center justify-between text-xs font-medium text-foreground/70">
          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary animate-ping" />
            {PREPARATION_STEPS[stepIdx]}
          </span>
          <span className="text-foreground/50">In progress</span>
        </div>

        <div className="w-full h-1.5 bg-foreground/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-700"
            style={{ width: `${((stepIdx + 1) / PREPARATION_STEPS.length) * 85}%` }}
          />
        </div>
      </div>

      {/* Reassurance banner that background generation continues if they navigate away */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-foreground/60 border-t border-foreground/10">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-primary shrink-0" />
          <span>
            No need to wait here — generation continues in the background if you switch tabs or pages.
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-medium text-foreground/70 shrink-0">
          <BookOpenCheck className="w-4 h-4 text-primary" />
          <span>Auto-saves when ready</span>
        </div>
      </div>
    </div>
  );
}
