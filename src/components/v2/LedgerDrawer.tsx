import { useState } from "react";
import { Cpu, KeyRound } from "lucide-react";
import { AdaptiveModal } from "@/components/v2/primitives/AdaptiveModal";
import { LedgerEntryItem } from "@/components/v2/trust/LedgerEntryItem";
import {
  VaultControlCard,
  type VaultSnapshot,
} from "@/components/v2/trust/VaultControlCard";
import { formatLedgerBytes, useLedgerStore } from "@/lib/ledger";

export type { VaultSnapshot };

interface LedgerDrawerProps {
  open: boolean;
  onClose: () => void;
  currentSnapshot: VaultSnapshot | null;
  onRestoreSnapshot: (snapshot: VaultSnapshot) => void;
  onWipeComplete: () => void;
}

export function LedgerDrawer({
  open,
  onClose,
  currentSnapshot,
  onRestoreSnapshot,
  onWipeComplete,
}: LedgerDrawerProps) {
  const { entries, clearLedger } = useLedgerStore();
  const [activeTab, setActiveTab] = useState<"ledger" | "vault">("ledger");

  const totalCloudBytes = entries.reduce(
    (acc, e) => acc + e.bytesSentToCloud,
    0
  );
  const localCallsCount = entries.filter(
    (e) => e.inferenceSource !== "IN_CLOUD"
  ).length;
  const cloudCallsCount = entries.filter(
    (e) => e.inferenceSource === "IN_CLOUD"
  ).length;

  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title={
        activeTab === "ledger"
          ? "Real-Time Data-Flow Ledger"
          : "Encrypted Vault & Wipe"
      }
      subtitle={
        activeTab === "ledger"
          ? "Live SDK audit of every local & masked-cloud inference call"
          : "Passcode-protected local storage & immediate device wipe"
      }
      size="xl"
    >
      <div className="space-y-5">
        {/* Clean Mode Switcher */}
        <div className="inline-flex p-1 rounded-xl bg-secondary border border-border">
          <button
            type="button"
            onClick={() => setActiveTab("ledger")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer state-transition flex items-center gap-1.5 ${
              activeTab === "ledger"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Ledger ({entries.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("vault")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer state-transition flex items-center gap-1.5 ${
              activeTab === "vault"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Vault & Wipe</span>
          </button>
        </div>

        {activeTab === "ledger" ? (
          <div className="space-y-4">
            {/* Compact Metrics */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl border border-border bg-card">
                <div className="text-[11px] text-muted-foreground">Local</div>
                <div className="text-lg font-bold text-[var(--local-teal)]">
                  {localCallsCount}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-border bg-card">
                <div className="text-[11px] text-muted-foreground">
                  Masked Cloud
                </div>
                <div className="text-lg font-bold text-[var(--cloud-amber)]">
                  {cloudCallsCount}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-border bg-card">
                <div className="text-[11px] text-muted-foreground">
                  Cloud Egress
                </div>
                <div className="text-lg font-bold text-foreground font-mono">
                  {formatLedgerBytes(totalCloudBytes)}
                </div>
              </div>
            </div>

            {entries.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-border bg-card text-sm text-muted-foreground">
                No AI or extraction steps recorded yet.
              </div>
            ) : (
              <div className="space-y-3">
                {entries.map((entry) => (
                  <LedgerEntryItem key={entry.id} entry={entry} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <VaultControlCard
            currentSnapshot={currentSnapshot}
            onRestoreSnapshot={(snap) => {
              onRestoreSnapshot(snap);
              onClose();
            }}
            onWipeComplete={() => {
              clearLedger();
              onWipeComplete();
              onClose();
            }}
          />
        )}
      </div>
    </AdaptiveModal>
  );
}
