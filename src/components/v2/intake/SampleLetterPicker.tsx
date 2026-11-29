import { ArrowRight, Sparkles } from "lucide-react";
import {
  SYNTHETIC_SAMPLE_LETTERS,
  type SyntheticSampleLetter,
} from "@/lib/samples";

interface SampleLetterPickerProps {
  disabled?: boolean;
  onSelectSample: (sample: SyntheticSampleLetter) => void;
}

/**
 * Pure sample letter selector for instant 1-tap demo & testing.
 */
export function SampleLetterPicker({
  disabled = false,
  onSelectSample,
}: SampleLetterPickerProps) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--local-teal)]" />
          <span>Synthetic Sample Letters</span>
        </h2>
        <span className="text-xs text-muted-foreground">1-tap demo</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SYNTHETIC_SAMPLE_LETTERS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectSample(sample)}
            className="state-transition group flex flex-col justify-between text-start p-4 rounded-xl border border-border bg-card hover:border-[var(--local-teal)] cursor-pointer disabled:opacity-50 gap-3"
          >
            <div className="space-y-1.5">
              <span className="inline-block px-2 py-0.5 text-[11px] font-semibold rounded-md bg-secondary text-secondary-foreground">
                {sample.badge}
              </span>
              <h3 className="font-bold text-sm text-foreground group-hover:text-[var(--local-teal)] state-transition leading-snug">
                {sample.title}
              </h3>
            </div>

            <div className="inline-flex items-center gap-1 text-xs font-bold text-[var(--local-teal)]">
              <span>Try Letter</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 state-transition" />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

