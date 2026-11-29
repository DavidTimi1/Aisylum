import { useCallback, useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TopHeaderBar } from "@/components/v2/navigation/TopHeaderBar";
import {
  VisualStepper,
  type StepIndex,
} from "@/components/v2/navigation/VisualStepper";
import { AddLetterStep } from "@/components/v2/AddLetterStep";
import { ReviewRedactionStep } from "@/components/v2/ReviewRedactionStep";
import { UnderstandRespondStep } from "@/components/v2/UnderstandRespondStep";
import {
  LedgerDrawer,
  type VaultSnapshot,
} from "@/components/v2/LedgerDrawer";
import { ThreatModelModal } from "@/components/v2/trust/ThreatModelModal";
import {
  addCustomRedaction,
  applyRedactionItems,
  maskPersonalDetails,
  type RedactionCategory,
  type RedactionItem,
} from "@/lib/redact";
import {
  analyzeMaskedLetter,
  getLanguageInfo,
  probeDeviceCapability,
  type LetterAnalysisResult,
} from "@/lib/router";
import { useLedgerStore } from "@/lib/ledger";
import { hasEncryptedVault, wipeAllDeviceData } from "@/lib/vault";
import { changeTheme } from "@/lib/theme";
import { AI_APIS, downloadAIModel } from "@/lib/built-in-ai";
import { toast } from "sonner";

export function DocumentDesk() {
  const [step, setStep] = useState<StepIndex>(1);
  const [targetLang, setTargetLang] = useState("en");
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );

  // Capability state
  const [nanoStatus, setNanoStatus] = useState<
    "available" | "downloadable" | "downloading" | "unavailable"
  >("unavailable");
  const [isDownloadingNano, setIsDownloadingNano] = useState(false);
  const [nanoProgress, setNanoProgress] = useState<number | null>(null);

  // Document & Redaction state
  const [sourceLabel, setSourceLabel] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [maskedText, setMaskedText] = useState("");
  const [redactionItems, setRedactionItems] = useState<RedactionItem[]>([]);
  const [usedNanoPass, setUsedNanoPass] = useState(false);
  const [isProcessingRedaction, setIsProcessingRedaction] = useState(false);

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] =
    useState<LetterAnalysisResult | null>(null);

  // Modals & Drawers
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [threatModelOpen, setThreatModelOpen] = useState(false);

  const ledgerEntries = useLedgerStore((s) => s.entries);
  const clearLedger = useLedgerStore((s) => s.clearLedger);

  const langInfo = getLanguageInfo(targetLang);
  const canRunStrictlyLocal =
    nanoStatus === "available" && langInfo.supportedOnDevice;

  const refreshCapability = useCallback(async () => {
    try {
      const cap = await probeDeviceCapability(targetLang);
      setNanoStatus(cap.nanoStatus);
    } catch {
      setNanoStatus("unavailable");
    }
  }, [targetLang]);

  useEffect(() => {
    refreshCapability();
  }, [refreshCapability]);

  const handleDownloadLocalNano = async () => {
    setIsDownloadingNano(true);
    setNanoProgress(0);
    try {
      await downloadAIModel(
        AI_APIS.PROMPT,
        (prog) => setNanoProgress(Math.round(prog * 100)),
        { targetLanguage: langInfo.supportedOnDevice ? targetLang : "en" }
      );
      toast.success("On-device Gemini Nano model ready.");
      await refreshCapability();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not download on-device model."
      );
    } finally {
      setIsDownloadingNano(false);
      setNanoProgress(null);
    }
  };

  const handleLetterExtracted = async (text: string, label: string) => {
    setIsProcessingRedaction(true);
    try {
      const redacted = await maskPersonalDetails(text);
      setSourceLabel(label);
      setOriginalText(redacted.originalText);
      setMaskedText(redacted.maskedText);
      setRedactionItems(redacted.items);
      setUsedNanoPass(redacted.usedNanoPass);
      setAnalysisResult(null);
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to mask personal details."
      );
    } finally {
      setIsProcessingRedaction(false);
    }
  };

  const handleToggleRedactionItem = (id: string) => {
    const nextItems = redactionItems.map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item
    );
    setRedactionItems(nextItems);
    setMaskedText(applyRedactionItems(originalText, nextItems));
  };

  const handleAddCustomRedaction = (
    term: string,
    category: RedactionCategory
  ) => {
    const updated = addCustomRedaction(
      originalText,
      redactionItems,
      term,
      category
    );
    setRedactionItems(updated.items);
    setMaskedText(updated.maskedText);
    toast.success(`Masked "${term}" locally.`);
  };

  const handleAnalyzeLetter = async (allowMaskedCloud: boolean) => {
    setIsAnalyzing(true);
    try {
      const res = await analyzeMaskedLetter({
        maskedText,
        redactionItems,
        targetLanguageCode: targetLang,
        allowMaskedCloud,
      });
      setAnalysisResult(res);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to analyze letter."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetAll = () => {
    setStep(1);
    setSourceLabel("");
    setOriginalText("");
    setMaskedText("");
    setRedactionItems([]);
    setAnalysisResult(null);
  };

  const handleQuickWipe = async () => {
    await wipeAllDeviceData();
    clearLedger();
    handleResetAll();
    toast.success("All letter data, ledger logs, and local storage wiped.");
  };

  const handleToggleTheme = () => {
    const next = changeTheme();
    setIsDark(next === "dark");
  };

  const currentSnapshot: VaultSnapshot | null = originalText
    ? {
        sourceLabel,
        originalText,
        maskedText,
        targetLanguageCode: targetLang,
        savedAt: Date.now(),
      }
    : null;

  const handleRestoreSnapshot = async (snap: VaultSnapshot) => {
    setTargetLang(snap.targetLanguageCode || "en");
    await handleLetterExtracted(snap.originalText, snap.sourceLabel);
  };

  return (
    <div
      dir={langInfo.dir}
      className="min-h-dvh flex flex-col bg-background text-foreground"
    >
      <TopHeaderBar
        canRunStrictlyLocal={canRunStrictlyLocal}
        nanoStatus={nanoStatus}
        isDownloadingNano={isDownloadingNano}
        nanoProgress={nanoProgress}
        targetLang={targetLang}
        langInfo={langInfo}
        ledgerCount={ledgerEntries.length}
        isDark={isDark}
        onResetHome={handleResetAll}
        onChangeLanguage={setTargetLang}
        onDownloadNano={handleDownloadLocalNano}
        onOpenLedger={() => setDrawerOpen(true)}
        onOpenThreatModel={() => setThreatModelOpen(true)}
        onToggleTheme={handleToggleTheme}
        onQuickWipe={handleQuickWipe}
      />

      <VisualStepper
        currentStep={step}
        hasLetter={Boolean(originalText)}
        hasAnalysis={Boolean(analysisResult)}
        onSelectStep={setStep}
      />

      {/* Responsive Workspace Container: 360px single col -> 1024px+ wide editorial split desk */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {step === 1 && hasEncryptedVault() && (
          <div className="max-w-3xl mx-auto mb-6 p-3.5 rounded-xl border border-[var(--local-teal)]/40 bg-[var(--local-teal-bg)]/30 flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <Lock className="w-4 h-4 text-[var(--local-teal)] shrink-0" />
              <span>Encrypted letter found in device vault.</span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setDrawerOpen(true)}
            >
              Unlock
            </Button>
          </div>
        )}

        {step === 1 && (
          <AddLetterStep
            onLetterExtracted={handleLetterExtracted}
            isProcessingRedaction={isProcessingRedaction}
          />
        )}

        {step === 2 && (
          <ReviewRedactionStep
            sourceLabel={sourceLabel}
            originalText={originalText}
            maskedText={maskedText}
            redactionItems={redactionItems}
            usedNanoPass={usedNanoPass}
            canRunStrictlyLocal={canRunStrictlyLocal}
            targetLanguageCode={targetLang}
            isAnalyzing={isAnalyzing}
            onToggleItem={handleToggleRedactionItem}
            onAddCustomRedaction={handleAddCustomRedaction}
            onBack={() => setStep(1)}
            onContinueAnalyze={handleAnalyzeLetter}
          />
        )}

        {step === 3 && analysisResult && (
          <UnderstandRespondStep
            analysis={analysisResult}
            maskedText={maskedText}
            redactionItems={redactionItems}
            targetLanguageCode={targetLang}
            onBackToReview={() => setStep(2)}
            onStartOver={handleResetAll}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-border py-4 px-4 sm:px-6 text-xs text-muted-foreground">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            On-device AI: EN, ES, FR, DE, JA · Other languages: Masked Cloud
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setThreatModelOpen(true)}
              className="font-semibold text-foreground hover:underline cursor-pointer"
            >
              Protection Limits
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="font-semibold text-[var(--local-teal)] hover:underline cursor-pointer"
            >
              Ledger ({ledgerEntries.length})
            </button>
          </div>
        </div>
      </footer>

      <LedgerDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        currentSnapshot={currentSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onWipeComplete={handleResetAll}
      />

      <ThreatModelModal
        open={threatModelOpen}
        onClose={() => setThreatModelOpen(false)}
      />
    </div>
  );
}
