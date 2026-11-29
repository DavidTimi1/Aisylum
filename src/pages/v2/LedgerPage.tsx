import { Activity, ShieldCheck, CloudCog } from "lucide-react";
import { LedgerEntryItem } from "@/components/v2/trust/LedgerEntryItem";
import { formatLedgerBytes, useLedgerStore } from "@/lib/ledger";

export function LedgerPage() {
  const { entries } = useLedgerStore();

  const localCallsCount = entries.filter(
    (e) => e.inferenceSource !== "IN_CLOUD"
  ).length;
  const cloudCallsCount = entries.filter(
    (e) => e.inferenceSource === "IN_CLOUD"
  ).length;
  const totalCloudBytes = entries.reduce(
    (acc, e) => acc + e.bytesSentToCloud,
    0
  );

  return (
    <div className="animate-step-enter max-w-4xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold editorial-heading text-foreground">
          Privacy Log
        </h1>
        <p className="text-sm text-muted-foreground">
          Live audit of every extraction, redaction, and AI call in this session.
        </p>
      </header>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="paper-sheet p-4 rounded-xl border border-border flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">On-Device Steps</div>
            <div className="text-2xl font-bold text-[var(--local-teal)] mt-0.5">
              {localCallsCount}
            </div>
          </div>
          <ShieldCheck className="w-6 h-6 text-[var(--local-teal)] opacity-70" />
        </div>

        <div className="paper-sheet p-4 rounded-xl border border-border flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">
              Masked Cloud Calls
            </div>
            <div className="text-2xl font-bold text-[var(--cloud-amber)] mt-0.5">
              {cloudCallsCount}
            </div>
          </div>
          <CloudCog className="w-6 h-6 text-[var(--cloud-amber)] opacity-70" />
        </div>

        <div className="paper-sheet p-4 rounded-xl border border-border flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">Sent to Cloud</div>
            <div className="text-2xl font-bold font-mono text-foreground mt-0.5">
              {formatLedgerBytes(totalCloudBytes)}
            </div>
          </div>
          <Activity className="w-6 h-6 text-muted-foreground opacity-70" />
        </div>
      </div>

      {/* Audit Entries */}
      {entries.length === 0 ? (
        <div className="paper-sheet p-10 text-center rounded-2xl border border-border space-y-2">
          <ShieldCheck className="w-8 h-8 mx-auto text-muted-foreground/60" />
          <p className="text-sm font-semibold text-foreground">
            No operations recorded yet
          </p>
          <p className="text-xs text-muted-foreground">
            Scan or load a document on the Desk to inspect every local and
            masked-cloud step here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <LedgerEntryItem key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}

