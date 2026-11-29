import { EyeOff } from "lucide-react";
import { getCategoryLabel, type RedactionItem } from "@/lib/redact";

interface RedactedDocumentCanvasProps {
  sourceLabel: string;
  maskedText: string;
  items: RedactionItem[];
  onTapWordToMask: (word: string) => void;
}

/**
 * Pure document sheet displaying the masked letter with animated ink redaction pills.
 * Clicking any unmasked word immediately masks it locally.
 */
export function RedactedDocumentCanvas({
  sourceLabel,
  maskedText,
  items,
  onTapWordToMask,
}: RedactedDocumentCanvasProps) {
  const activeMap = new Map<string, RedactionItem>();
  for (const item of items) {
    if (item.enabled) {
      activeMap.set(item.placeholder, item);
    }
  }

  const tokenRegex = /(\[[A-Z_]+_\d+\])/g;
  const parts = maskedText.split(tokenRegex);

  return (
    <div className="rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
      <div className="px-4 py-3 bg-secondary/60 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
          <EyeOff className="w-4 h-4 text-[var(--local-teal)]" />
          <span className="truncate max-w-[200px] sm:max-w-xs">
            {sourceLabel || "Masked Letter"}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          Tap any word to mask
        </span>
      </div>

      <div
        dir="ltr"
        className="p-5 sm:p-7 max-h-[520px] overflow-y-auto whitespace-pre-wrap text-base leading-relaxed serif-doc text-foreground"
      >
        {parts.map((part, idx) => {
          const matchedItem = activeMap.get(part);
          if (matchedItem) {
            return (
              <span
                key={`pill_${idx}_${matchedItem.id}`}
                title={`Redacted ${getCategoryLabel(
                  matchedItem.category
                )} — stays on your device`}
                className="animate-redact-pill inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded text-xs font-mono font-bold align-baseline select-none"
              >
                <EyeOff className="w-3 h-3 shrink-0 opacity-80" />
                <span>{matchedItem.placeholder}</span>
              </span>
            );
          }

          const words = part.split(/(\s+)/);
          return (
            <span key={`txt_${idx}`}>
              {words.map((token, wIdx) => {
                const clean = token.replace(/^[.,;:()"']+|[.,;:()"']+$/g, "");
                if (clean.length < 3 || /^\s+$/.test(token)) {
                  return <span key={wIdx}>{token}</span>;
                }
                return (
                  <span
                    key={wIdx}
                    onClick={() => onTapWordToMask(clean)}
                    title={`Tap to mask "${clean}"`}
                    className="hover:bg-accent hover:underline decoration-dotted cursor-pointer rounded-xs px-0.5 -mx-0.5 state-transition"
                  >
                    {token}
                  </span>
                );
              })}
            </span>
          );
        })}
      </div>
    </div>
  );
}

