import { useState } from "react";
import { ShieldCheck, CloudCog, ChevronDown, ChevronUp } from "lucide-react";
import { StatusBadge } from "@/components/v2/visuals/StatusBadge";
import { formatLedgerBytes, type LedgerEntry } from "@/lib/ledger";

export function LedgerEntryItem({ entry }: { entry: LedgerEntry }) {
  const [expanded, setExpanded] = useState(false);

  const isLocal =
    entry.inferenceSource === "ON_DEVICE" ||
    entry.inferenceSource === "LOCAL_RULE";

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              tone={isLocal ? "local" : "cloud"}
              icon={
                isLocal ? (
                  <ShieldCheck className="w-3.5 h-3.5" />
                ) : (
                  <CloudCog className="w-3.5 h-3.5" />
                )
              }
              label={
                entry.inferenceSource === "ON_DEVICE"
                  ? "ON_DEVICE"
                  : entry.inferenceSource === "LOCAL_RULE"
                  ? "LOCAL_RULE"
                  : "IN_CLOUD (Masked)"
              }
            />
            <span className="text-[11px] font-mono text-muted-foreground">
              {entry.policyMode}
            </span>
          </div>

          <h4 className="font-bold text-sm text-foreground">{entry.step}</h4>
          <p className="text-xs text-muted-foreground">
            {entry.modelName} · {entry.durationMs}ms ·{" "}
            {new Date(entry.timestamp).toLocaleTimeString()}
          </p>
        </div>

        <div className="text-end">
          <div
            className={`text-xs font-mono font-bold ${
              entry.bytesSentToCloud === 0
                ? "text-[var(--local-teal)]"
                : "text-[var(--cloud-amber)]"
            }`}
          >
            Cloud: {formatLedgerBytes(entry.bytesSentToCloud)}
          </div>
          {entry.redactedCount > 0 && (
            <div className="text-[11px] text-muted-foreground">
              {entry.redactedCount} PII withheld
            </div>
          )}
        </div>
      </div>

      {entry.note && (
        <p className="text-xs text-muted-foreground bg-secondary/50 px-3 py-1.5 rounded-lg">
          {entry.note}
        </p>
      )}

      <div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--local-teal)] hover:underline cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Hide Payload</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Inspect Exact Payload</span>
            </>
          )}
        </button>

        {expanded && (
          <pre
            dir="ltr"
            className="mt-2 p-3 rounded-lg bg-secondary/80 border border-border text-xs font-mono whitespace-pre-wrap max-h-44 overflow-y-auto text-foreground"
          >
            {entry.payloadSent}
          </pre>
        )}
      </div>
    </div>
  );
}
