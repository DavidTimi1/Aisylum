import { create } from "zustand";

export type InferenceSourceType = "ON_DEVICE" | "IN_CLOUD" | "LOCAL_RULE";

export type PolicyMode =
  | "local-deterministic"
  | "only-on-device"
  | "prefer-on-device"
  | "only-in-cloud";

export interface LedgerEntry {
  id: string;
  timestamp: number;
  step: string;
  policyMode: PolicyMode;
  inferenceSource: InferenceSourceType;
  modelName: string;
  payloadSent: string;
  bytesSentToCloud: number;
  durationMs: number;
  redactedCount: number;
  note?: string;
}

interface LedgerState {
  entries: LedgerEntry[];
  addEntry: (entry: Omit<LedgerEntry, "id" | "timestamp">) => LedgerEntry;
  clearLedger: () => void;
}

export function formatLedgerBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export const useLedgerStore = create<LedgerState>((set) => ({
  entries: [],

  addEntry: (entry) => {
    const fullEntry: LedgerEntry = {
      ...entry,
      id: `ledger_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    };
    set((state) => ({
      entries: [fullEntry, ...state.entries],
    }));
    return fullEntry;
  },

  clearLedger: () => set({ entries: [] }),
}));

