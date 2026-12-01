import { useCallback, useEffect, useState } from "react";
import { Menu, Cpu, Sun, Moon, Globe, ShieldCheck } from "lucide-react";
import { AppSidebar, type AppPage } from "@/components/v2/navigation/AppSidebar";
import { MobileBottomNav } from "@/components/v2/navigation/MobileBottomNav";
import { CompactStepIndicator } from "@/components/v2/navigation/CompactStepIndicator";
import { AddLetterStep } from "@/components/v2/AddLetterStep";
import { ReviewRedactionStep } from "@/components/v2/ReviewRedactionStep";
import { UnderstandRespondStep } from "@/components/v2/UnderstandRespondStep";
import { OnboardingFlow } from "@/components/v2/onboarding/OnboardingFlow";
import { LocalAIDetectedModal } from "@/components/v2/trust/LocalAIDetectedModal";
import { LedgerPage } from "@/pages/v2/LedgerPage";
import { SettingsPage } from "@/pages/v2/SettingsPage";
import type { VaultSnapshot } from "@/components/v2/trust/VaultControlCard";
import {
  useDocumentDeskStore,
  type DocumentStep,
} from "@/stores/documentDeskStore";
import {
  addCustomRedaction,
  applyRedactionItems,
  maskPersonalDetails,
  type RedactionCategory,
} from "@/lib/redact";
import {
  analyzeMaskedLetter,
  getLanguageInfo,
  probeDeviceCapability,
} from "@/lib/router";
import { formatLedgerBytes, useLedgerStore } from "@/lib/ledger";
import { wipeAllDeviceData } from "@/lib/vault";
import { changeTheme } from "@/lib/theme";
import { AI_APIS, downloadAIModel } from "@/lib/built-in-ai";
import { toast } from "sonner";

const NANO_NOTICE_SEEN_KEY = "aisylum_nano_notice_seen_v2";

export function DocumentDesk() {
  const {
    documents,
    activeDocId,
    targetLanguage,
    onboardingComplete,
    useOnDeviceAI,
    setTargetLanguage,
    setUseOnDeviceAI,
    completeOnboarding,
    selectDocument,
    createDocument,
    updateDocument,
    deleteDocument,
    clearAllDocuments,
  } = useDocumentDeskStore();

  const [activePage, setActivePage] = useState<AppPage>("desk");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(!onboardingComplete);
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );

  // Device capability & one-time Local AI modal
  const [nanoStatus, setNanoStatus] = useState<
    "available" | "downloadable" | "downloading" | "unavailable"
  >("unavailable");
  const [showNanoModal, setShowNanoModal] = useState(false);
  const [isDownloadingNano, setIsDownloadingNano] = useState(false);
  const [nanoProgress, setNanoProgress] = useState<number | null>(null);

  // Processing flags
  const [isProcessingRedaction, setIsProcessingRedaction] = useState(false);
  const [analyzingDocIds, setAnalyzingDocIds] = useState<
    Record<string, boolean>
  >({});

  const ledgerEntries = useLedgerStore((s) => s.entries);
  const clearLedger = useLedgerStore((s) => s.clearLedger);
  const totalCloudBytes = ledgerEntries.reduce(
    (acc, e) => acc + e.bytesSentToCloud,
    0
  );

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;
  const currentStep: DocumentStep = activeDoc ? activeDoc.step : 1;
  const langInfo = getLanguageInfo(targetLanguage);
  const canRunStrictlyLocal =
    useOnDeviceAI && nanoStatus === "available" && langInfo.supportedOnDevice;

  const refreshCapability = useCallback(async () => {
    try {
      const cap = await probeDeviceCapability(targetLanguage);
      setNanoStatus(cap.nanoStatus);

      if (
        useOnDeviceAI &&
        cap.nanoStatus === "available" &&
        onboardingComplete &&
        !sessionStorage.getItem(NANO_NOTICE_SEEN_KEY)
      ) {
        sessionStorage.setItem(NANO_NOTICE_SEEN_KEY, "1");
        setShowNanoModal(true);
      }
    } catch {
      setNanoStatus("unavailable");
    }
  }, [targetLanguage, onboardingComplete, useOnDeviceAI]);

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
        { targetLanguage: langInfo.supportedOnDevice ? targetLanguage : "en" }
      );
      toast.success("On-device AI model ready.");
      await refreshCapability();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not download model."
      );
    } finally {
      setIsDownloadingNano(false);
      setNanoProgress(null);
    }
  };

  const handleLetterExtracted = async (text: string, label: string) => {
    setIsProcessingRedaction(true);
    try {
      const redacted = await maskPersonalDetails(text, useOnDeviceAI);
      createDocument({
        title: label,
        step: 2,
        originalText: redacted.originalText,
        maskedText: redacted.maskedText,
        redactionItems: redacted.items,
        usedNanoPass: redacted.usedNanoPass,
        analysis: null,
        reply: null,
      });
      setActivePage("desk");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to mask personal details."
      );
    } finally {
      setIsProcessingRedaction(false);
    }
  };

  const handleToggleRedactionItem = (itemId: string) => {
    if (!activeDoc) return;
    const nextItems = activeDoc.redactionItems.map((item) =>
      item.id === itemId ? { ...item, enabled: !item.enabled } : item
    );
    updateDocument(activeDoc.id, {
      redactionItems: nextItems,
      maskedText: applyRedactionItems(activeDoc.originalText, nextItems),
    });
  };

  const handleAddCustomRedaction = (
    term: string,
    category: RedactionCategory
  ) => {
    if (!activeDoc) return;
    const updated = addCustomRedaction(
      activeDoc.originalText,
      activeDoc.redactionItems,
      term,
      category
    );
    updateDocument(activeDoc.id, {
      redactionItems: updated.items,
      maskedText: updated.maskedText,
    });
    toast.success(`Masked "${term}".`);
  };

  const handleAnalyzeDocument = async (allowMaskedCloud: boolean) => {
    if (!activeDoc) return;
    const docId = activeDoc.id;
    setAnalyzingDocIds((prev) => ({ ...prev, [docId]: true }));
    try {
      const res = await analyzeMaskedLetter({
        maskedText: activeDoc.maskedText,
        redactionItems: activeDoc.redactionItems,
        targetLanguageCode: targetLanguage,
        allowMaskedCloud,
        useOnDeviceAI,
      });
      updateDocument(docId, {
        analysis: res,
        step: 3,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to analyze document."
      );
    } finally {
      setAnalyzingDocIds((prev) => {
        const next = { ...prev };
        delete next[docId];
        return next;
      });
    }
  };

  const handleSelectStep = (step: DocumentStep) => {
    if (step === 1) {
      selectDocument(null);
      return;
    }
    if (activeDoc) {
      updateDocument(activeDoc.id, { step });
    }
  };

  const handleQuickWipe = async () => {
    await wipeAllDeviceData();
    clearLedger();
    clearAllDocuments();
    setActivePage("desk");
    toast.success("All documents, ledger logs, and local storage wiped.");
  };

  const handleToggleTheme = () => {
    const next = changeTheme();
    setIsDark(next === "dark");
  };

  const currentSnapshot: VaultSnapshot | null = activeDoc
    ? {
        sourceLabel: activeDoc.title,
        originalText: activeDoc.originalText,
        maskedText: activeDoc.maskedText,
        targetLanguageCode: targetLanguage,
        savedAt: Date.now(),
      }
    : null;

  const handleRestoreSnapshot = async (snap: VaultSnapshot) => {
    setTargetLanguage(snap.targetLanguageCode || "en");
    await handleLetterExtracted(snap.originalText, snap.sourceLabel);
  };

  if (showOnboarding) {
    return (
      <OnboardingFlow
        selectedLanguage={targetLanguage}
        onSelectLanguage={setTargetLanguage}
        onComplete={() => {
          completeOnboarding();
          setShowOnboarding(false);
        }}
      />
    );
  }

  return (
    <div
      dir={langInfo.dir}
      className="min-h-dvh flex paper-canvas text-foreground"
    >
      {/* Persistent Desktop Sidebar + Mobile Slide-Over Drawer */}
      <AppSidebar
        documents={documents}
        activeDocId={activeDocId}
        activePage={activePage}
        ledgerCount={ledgerEntries.length}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNewDocument={() => {
          selectDocument(null);
          setActivePage("desk");
        }}
        onSelectDocument={(id) => {
          selectDocument(id);
          setActivePage("desk");
        }}
        onDeleteDocument={deleteDocument}
        onNavigate={setActivePage}
        onQuickWipe={handleQuickWipe}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (<1024px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 border-b border-border bg-card/95 backdrop-blur-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open recent documents"
              className="p-1.5 rounded-lg text-foreground hover:bg-secondary cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm truncate text-foreground">
              {activePage === "ledger"
                ? "Privacy Log"
                : activePage === "settings"
                ? "Settings"
                : activeDoc?.title || "Documents"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage("ledger")}
              title="Bytes sent off your device (tap for Privacy Log)"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-mono font-semibold cursor-pointer state-transition ${
                totalCloudBytes === 0
                  ? "bg-[var(--local-teal-bg)] text-[var(--local-teal)] border-[var(--local-teal)]/30"
                  : "bg-[var(--cloud-amber-bg)] text-[var(--cloud-amber)] border-[var(--cloud-amber)]/30"
              }`}
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>{formatLedgerBytes(totalCloudBytes)}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage("settings")}
              title={
                nanoStatus === "available"
                  ? useOnDeviceAI
                    ? "On-Device AI active (tap to configure)"
                    : "On-Device AI available, currently off (tap to configure)"
                  : "No On-Device AI detected — using Masked Cloud"
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer state-transition ${
                nanoStatus === "available" && useOnDeviceAI
                  ? "bg-[var(--local-teal-bg)] text-[var(--local-teal)] border-[var(--local-teal)]/35"
                  : "bg-secondary text-muted-foreground border-border"
              }`}
            >
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span>
                {nanoStatus === "available"
                  ? useOnDeviceAI
                    ? "Local AI"
                    : "Local AI Off"
                  : "Cloud"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="p-2 rounded-lg text-muted-foreground hover:bg-secondary cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-28 lg:pb-12">
          {/* Desktop Top Utility Bar: Live Egress Counter + Local AI Status + Theme */}
          <div className="hidden lg:flex items-center justify-end gap-2 mb-4">
            <button
              type="button"
              onClick={() => setActivePage("ledger")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold cursor-pointer state-transition ${
                totalCloudBytes === 0
                  ? "bg-[var(--local-teal-bg)] text-[var(--local-teal)] border-[var(--local-teal)]/35"
                  : "bg-[var(--cloud-amber-bg)] text-[var(--cloud-amber)] border-[var(--cloud-amber)]/35"
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>
                Bytes sent off device:{" "}
                <strong className="font-mono">
                  {formatLedgerBytes(totalCloudBytes)}
                </strong>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage("settings")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold cursor-pointer state-transition ${
                nanoStatus === "available" && useOnDeviceAI
                  ? "bg-[var(--local-teal-bg)] text-[var(--local-teal)] border-[var(--local-teal)]/35"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              <Cpu className="w-3.5 h-3.5 shrink-0" />
              <span>
                {nanoStatus === "available"
                  ? useOnDeviceAI
                    ? "Local AI Active"
                    : "Local AI Off"
                  : "Masked Cloud"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="p-1.5 rounded-full border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer state-transition"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          {activePage === "desk" && (
            <>
              {/* Compact Floating Step Indicator Pill (Not a Full-Width Banner) */}
              <CompactStepIndicator
                currentStep={currentStep}
                hasDocument={Boolean(activeDoc)}
                hasAnalysis={Boolean(activeDoc?.analysis)}
                onSelectStep={handleSelectStep}
              />

              {/* Subtle inline reading language cue on Step 3 */}
              {currentStep === 3 && activeDoc?.analysis && (
                <div className="flex justify-end mb-4">
                  <button
                    type="button"
                    onClick={() => setActivePage("settings")}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Explained in {langInfo.nativeName} · Change</span>
                  </button>
                </div>
              )}

              {currentStep === 1 && (
                <AddLetterStep
                  onLetterExtracted={handleLetterExtracted}
                  isProcessingRedaction={isProcessingRedaction}
                />
              )}

              {currentStep === 2 && activeDoc && (
                <ReviewRedactionStep
                  sourceLabel={activeDoc.title}
                  originalText={activeDoc.originalText}
                  maskedText={activeDoc.maskedText}
                  redactionItems={activeDoc.redactionItems}
                  usedNanoPass={activeDoc.usedNanoPass}
                  canRunStrictlyLocal={canRunStrictlyLocal}
                  targetLanguageCode={targetLanguage}
                  isAnalyzing={Boolean(analyzingDocIds[activeDoc.id])}
                  hasAnalysis={Boolean(activeDoc.analysis)}
                  onToggleItem={handleToggleRedactionItem}
                  onAddCustomRedaction={handleAddCustomRedaction}
                  onBack={() => selectDocument(null)}
                  onReturnToSummary={() =>
                    updateDocument(activeDoc.id, { step: 3 })
                  }
                  onContinueAnalyze={handleAnalyzeDocument}
                />
              )}

              {currentStep === 3 && activeDoc?.analysis && (
                <UnderstandRespondStep
                  analysis={activeDoc.analysis}
                  maskedText={activeDoc.maskedText}
                  redactionItems={activeDoc.redactionItems}
                  targetLanguageCode={targetLanguage}
                  useOnDeviceAI={useOnDeviceAI}
                  onBackToReview={() =>
                    updateDocument(activeDoc.id, { step: 2 })
                  }
                  onStartOver={() => selectDocument(null)}
                />
              )}
            </>
          )}

          {activePage === "ledger" && <LedgerPage />}

          {activePage === "settings" && (
            <SettingsPage
              targetLanguage={targetLanguage}
              onChangeLanguage={setTargetLanguage}
              isDark={isDark}
              onToggleTheme={handleToggleTheme}
              nanoStatus={nanoStatus}
              useOnDeviceAI={useOnDeviceAI}
              onToggleOnDeviceAI={(enabled) => {
                setUseOnDeviceAI(enabled);
                toast.success(
                  enabled
                    ? "On-device AI enabled."
                    : "On-device AI disabled — using masked cloud mode."
                );
              }}
              isDownloadingNano={isDownloadingNano}
              nanoProgress={nanoProgress}
              onDownloadNano={handleDownloadLocalNano}
              currentSnapshot={currentSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onWipeComplete={handleQuickWipe}
              onReopenOnboarding={() => setShowOnboarding(true)}
            />
          )}
        </main>
      </div>

      {/* Native-Feeling Mobile Bottom Navigation */}
      <MobileBottomNav
        activePage={activePage}
        ledgerCount={ledgerEntries.length}
        onNavigate={setActivePage}
      />

      {/* One-Time Local AI Detected Alert Modal */}
      <LocalAIDetectedModal
        open={showNanoModal}
        onClose={() => setShowNanoModal(false)}
        onDisableLocalAI={() => {
          setUseOnDeviceAI(false);
          toast.success("On-device AI disabled — using masked cloud mode.");
        }}
      />
    </div>
  );
}
