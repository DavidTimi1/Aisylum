import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RedactionItem } from "@/lib/redact";
import type { DraftReplyResult, LetterAnalysisResult } from "@/lib/router";

export type DocumentStep = 1 | 2 | 3;

export interface DeskDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  step: DocumentStep;
  originalText: string;
  maskedText: string;
  redactionItems: RedactionItem[];
  usedNanoPass: boolean;
  analysis: LetterAnalysisResult | null;
  reply: DraftReplyResult | null;
}

interface DocumentDeskState {
  documents: DeskDocument[];
  activeDocId: string | null;
  targetLanguage: string;
  onboardingComplete: boolean;
  useOnDeviceAI: boolean;

  setTargetLanguage: (lang: string) => void;
  setUseOnDeviceAI: (enabled: boolean) => void;
  completeOnboarding: () => void;
  selectDocument: (id: string | null) => void;
  createDocument: (doc: Omit<DeskDocument, "id" | "createdAt" | "updatedAt">) => string;
  updateDocument: (id: string, patch: Partial<DeskDocument>) => void;
  deleteDocument: (id: string) => void;
  clearAllDocuments: () => void;
}

export const useDocumentDeskStore = create<DocumentDeskState>()(
  persist(
    (set) => ({
      documents: [],
      activeDocId: null,
      targetLanguage: "en",
      onboardingComplete: false,
      useOnDeviceAI: true,

      setTargetLanguage: (lang) => set({ targetLanguage: lang }),

      setUseOnDeviceAI: (enabled) => set({ useOnDeviceAI: enabled }),

      completeOnboarding: () => set({ onboardingComplete: true }),

      selectDocument: (id) => set({ activeDocId: id }),

      createDocument: (doc) => {
        const id = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const now = Date.now();
        const fullDoc: DeskDocument = {
          ...doc,
          id,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          documents: [fullDoc, ...state.documents],
          activeDocId: id,
        }));
        return id;
      },

      updateDocument: (id, patch) =>
        set((state) => ({
          documents: state.documents.map((d) =>
            d.id === id ? { ...d, ...patch, updatedAt: Date.now() } : d
          ),
        })),

      deleteDocument: (id) =>
        set((state) => {
          const remaining = state.documents.filter((d) => d.id !== id);
          const nextActive =
            state.activeDocId === id ? remaining[0]?.id ?? null : state.activeDocId;
          return {
            documents: remaining,
            activeDocId: nextActive,
          };
        }),

      clearAllDocuments: () =>
        set({
          documents: [],
          activeDocId: null,
        }),
    }),
    {
      name: "aisylum-desk-prefs-v2",
      // Only persist non-sensitive UI preferences by default; documents stay ephemeral in memory unless saved to the Encrypted Vault
      partialize: (state) => ({
        targetLanguage: state.targetLanguage,
        onboardingComplete: state.onboardingComplete,
        useOnDeviceAI: state.useOnDeviceAI,
      }),
    }
  )
);

