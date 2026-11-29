import { useEffect, useRef } from "react";
import { CheckCircle2, FileSearch } from "lucide-react";
import type { ExtractedDeadline, IndexedSentence } from "@/lib/router";

interface EvidenceSentenceViewerProps {
  sentences: IndexedSentence[];
  deadlines: ExtractedDeadline[];
  highlightedSentenceId: string | null;
  onSelectSentence: (sentenceId: string) => void;
}

/**
 * Pure synchronized evidence viewer: highlights the exact [Sn] sentence
 * backing any extracted deadline and scrolls smoothly to it.
 */
export function EvidenceSentenceViewer({
  sentences,
  deadlines,
  highlightedSentenceId,
  onSelectSentence,
}: EvidenceSentenceViewerProps) {
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!highlightedSentenceId) return;
    const el = itemRefs.current[highlightedSentenceId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [highlightedSentenceId]);

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      <div className="px-4 py-3 bg-secondary/60 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
          <FileSearch className="w-4 h-4 text-[var(--local-teal)]" />
          <span>Source Letter Evidence</span>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">
          {sentences.length} sentences
        </span>
      </div>

      <div
        dir="ltr"
        className="p-4 max-h-[540px] overflow-y-auto space-y-1.5 serif-doc text-sm"
      >
        {sentences.map((s) => {
          const isHighlighted = highlightedSentenceId === s.id;
          const linkedDeadline = deadlines.find(
            (d) => d.sourceSentenceId === s.id
          );

          return (
            <div
              key={s.id}
              ref={(el) => {
                itemRefs.current[s.id] = el;
              }}
              onClick={() => onSelectSentence(s.id)}
              className={`state-transition p-2.5 rounded-lg cursor-pointer flex items-baseline gap-2.5 ${
                isHighlighted
                  ? "bg-[var(--local-teal-bg)]/80 border border-[var(--local-teal)] text-foreground font-medium"
                  : "hover:bg-secondary/60 text-foreground/90"
              }`}
            >
              <span className="font-mono text-[11px] font-bold text-[var(--local-teal)] shrink-0">
                [{s.id}]
              </span>
              <div className="flex-1 leading-relaxed">
                <span>{s.originalText}</span>
                {linkedDeadline && (
                  <span className="ms-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-sans font-bold bg-[var(--cloud-amber-bg)] text-[var(--cloud-amber)]">
                    <CheckCircle2 className="w-3 h-3" />
                    {linkedDeadline.dueDateDisplay}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

