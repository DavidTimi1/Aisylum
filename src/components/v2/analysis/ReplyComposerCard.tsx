import { useState } from "react";
import { Send, Copy, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DraftReplyResult } from "@/lib/router";
import type { RedactionItem } from "@/lib/redact";

interface ReplyComposerCardProps {
  languageNativeName: string;
  redactionItems: RedactionItem[];
  isDrafting: boolean;
  replyResult: DraftReplyResult | null;
  onGenerateReply: (userIntentNote: string) => void;
  onCopyReply: (text: string) => void;
}

function renderRehydratedNodes(
  maskedReply: string,
  redactionItems: RedactionItem[],
  showPlaceholders: boolean
) {
  if (showPlaceholders) {
    return <span>{maskedReply}</span>;
  }

  const activeMap = new Map<string, RedactionItem>();
  for (const item of redactionItems) {
    if (item.enabled) {
      activeMap.set(item.placeholder, item);
    }
  }

  const tokenRegex = /(\[[A-Z_]+_\d+\])/g;
  const parts = maskedReply.split(tokenRegex);

  return parts.map((part, idx) => {
    const matched = activeMap.get(part);
    if (matched) {
      return (
        <span
          key={`rehydrated_${idx}`}
          title={`Re-inserted locally (was ${matched.placeholder})`}
          className="animate-rehydrate-pill inline-block px-1.5 mx-0.5 rounded font-semibold underline decoration-[var(--local-teal)]/50"
        >
          {matched.original}
        </span>
      );
    }
    return <span key={`part_${idx}`}>{part}</span>;
  });
}

/**
 * Pure mask-then-rehydrate reply composer with placeholder/real-detail toggle.
 */
export function ReplyComposerCard({
  languageNativeName,
  redactionItems,
  isDrafting,
  replyResult,
  onGenerateReply,
  onCopyReply,
}: ReplyComposerCardProps) {
  const [intentNote, setIntentNote] = useState("");
  const [showPlaceholders, setShowPlaceholders] = useState(false);

  return (
    <section className="p-5 sm:p-6 rounded-2xl border-2 border-border bg-card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
          <Send className="w-4 h-4 text-[var(--local-teal)]" />
          <span>Draft Official Reply</span>
        </h2>
        <span className="text-xs font-mono text-muted-foreground">
          Mask → Draft → Rehydrate
        </span>
      </div>

      <textarea
        value={intentNote}
        onChange={(e) => setIntentNote(e.target.value)}
        placeholder="Optional note (e.g., 'Confirm attendance and request an interpreter')..."
        rows={2}
        disabled={isDrafting}
        className="w-full rounded-xl border border-input bg-background p-3.5 text-sm sm:text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      />

      <Button
        type="button"
        disabled={isDrafting}
        onClick={() => {
          setShowPlaceholders(false);
          onGenerateReply(intentNote);
        }}
        className="bg-[var(--local-teal)] hover:bg-[var(--local-teal)]/90 text-white font-semibold"
      >
        {isDrafting ? (
          <>
            <Loader2 className="w-4 h-4 me-2 animate-spin" />
            Drafting & Rehydrating...
          </>
        ) : (
          <>
            <Send className="w-4 h-4 me-2" />
            {replyResult ? "Regenerate Reply" : "Draft Formal Reply"}
          </>
        )}
      </Button>

      {replyResult && (
        <div className="pt-4 border-t border-border space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--local-teal-bg)] text-[var(--local-teal)]">
              Details Re-Inserted Locally
            </span>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowPlaceholders((v) => !v)}
              >
                {showPlaceholders ? (
                  <>
                    <Eye className="w-3.5 h-3.5 me-1.5" />
                    Show Real Details
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 me-1.5" />
                    Show [Placeholders]
                  </>
                )}
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() =>
                  onCopyReply(
                    showPlaceholders
                      ? replyResult.maskedReplyOfficial
                      : replyResult.rehydratedReplyOfficial
                  )
                }
              >
                <Copy className="w-3.5 h-3.5 me-1.5" />
                Copy
              </Button>
            </div>
          </div>

          <div
            dir="ltr"
            className="p-4 sm:p-5 rounded-xl border border-border bg-background whitespace-pre-wrap serif-doc text-sm sm:text-base leading-relaxed text-foreground"
          >
            {renderRehydratedNodes(
              replyResult.maskedReplyOfficial,
              redactionItems,
              showPlaceholders
            )}
          </div>

          {replyResult.replyTranslationInUserLang &&
            replyResult.replyTranslationInUserLang !==
              replyResult.rehydratedReplyOfficial && (
              <div className="p-4 rounded-xl bg-secondary/60 border border-border space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Meaning in {languageNativeName}
                </div>
                <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                  {replyResult.replyTranslationInUserLang}
                </p>
              </div>
            )}
        </div>
      )}
    </section>
  );
}

