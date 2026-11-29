import { useState } from "react";
import { ShieldCheck, CloudCog, ChevronDown, ChevronUp } from "lucide-react";
import { StatusBadge } from "@/components/v2/visuals/StatusBadge";
import { formatLedgerBytes, type LedgerEntry } from "@/lib/ledger";

function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function LedgerEntryItem({ entry }: { entry: LedgerEntry }) {
  const [expanded, setExpanded] = useState(false);
  const isCloud = entry.inferenceSource === "IN_CLOUD";

  const summary = isCloud
    ? `${formatLedgerBytes(entry.bytesSentToCloud)} sent${
        entry.redactedCount > 0
          ? ` · ${entry.redactedCount} personal detail${
              entry.redactedCount === 1 ? "" : "s"
            } hidden`
          : ""
      }`
    : "Nothing left your device";

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1.5 min-w-0">
          <StatusBadge
            tone={isCloud ? "cloud" : "local"}
            icon={
              isCloud ? (
                <CloudCog className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )
            }
            label={isCloud ? "Sent to cloud" : "On your device"}
          />
          <h4 className="font-bold text-sm text-foreground">{entry.step}</h4>
          <p
            className={`text-xs font-medium ${
              isCloud ? "text-[var(--cloud-amber)]" : "text-[var(--local-teal)]"
            }`}
          >
            {summary}
          </p>
        </div>

        <span className="text-[11px] text-muted-foreground shrink-0">
          {new Date(entry.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
      >
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
        <span>{expanded ? "Hide details" : "Show details"}</span>
      </button>

      {expanded && (
        <div className="space-y-2 text-xs text-muted-foreground">
          {entry.note && <p>{entry.note}</p>}
          <p>
            Tool: {entry.modelName} · Took {formatDuration(entry.durationMs)}
          </p>
          {isCloud ? (
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Exactly what was sent:
              </p>
              <pre
                dir="ltr"
                className="p-3 rounded-lg bg-secondary/80 border border-border text-xs font-mono whitespace-pre-wrap max-h-44 overflow-y-auto text-foreground"
              >
                {entry.payloadSent}
              </pre>
            </div>
          ) : (
            <p>{entry.payloadSent}</p>
          )}
        </div>
      )}
    </div>
  );
}
