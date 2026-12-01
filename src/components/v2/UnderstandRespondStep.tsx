import { useEffect, useState } from "react";
import {
  ShieldCheck,
  CloudCog,
  CalendarPlus,
  Volume2,
  VolumeX,
  ArrowLeft,
  Scale,
  Coins,
  FileText,
  MapPin,
  Hash,
  Phone,
  ClipboardCheck,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarkdownText } from "@/components/ui/markdown-text";
import { SplitWorkspace } from "@/components/v2/primitives/SplitWorkspace";
import { StatusBadge } from "@/components/v2/visuals/StatusBadge";
import { CalendarVerifyIllustration } from "@/components/v2/visuals/StepIllustrations";
import { DeadlineEvidenceCard } from "@/components/v2/analysis/DeadlineEvidenceCard";
import { EvidenceSentenceViewer } from "@/components/v2/analysis/EvidenceSentenceViewer";
import { ReplyComposerCard } from "@/components/v2/analysis/ReplyComposerCard";
import {
  draftMaskedReply,
  getLanguageInfo,
  type DraftReplyResult,
  type ExtractedDeadline,
  type KeyDetailCategory,
  type LetterAnalysisResult,
} from "@/lib/router";
import type { RedactionItem } from "@/lib/redact";
import { downloadICSFile } from "@/lib/ics";
import { toast } from "sonner";

function KeyDetailIcon({ category }: { category: KeyDetailCategory }) {
  const cls = "w-4 h-4 text-[var(--local-teal)] shrink-0 mt-0.5";
  switch (category) {
    case "amount":
      return <Coins className={cls} />;
    case "document":
      return <FileText className={cls} />;
    case "location":
      return <MapPin className={cls} />;
    case "reference":
      return <Hash className={cls} />;
    case "contact":
      return <Phone className={cls} />;
    case "requirement":
      return <ClipboardCheck className={cls} />;
    default:
      return <Info className={cls} />;
  }
}

interface UnderstandRespondStepProps {
  analysis: LetterAnalysisResult;
  maskedText: string;
  redactionItems: RedactionItem[];
  targetLanguageCode: string;
  useOnDeviceAI: boolean;
  onBackToReview: () => void;
  onStartOver: () => void;
}

export function UnderstandRespondStep({
  analysis,
  maskedText,
  redactionItems,
  targetLanguageCode,
  useOnDeviceAI,
  onBackToReview,
  onStartOver,
}: UnderstandRespondStepProps) {
  const [highlightedSentenceId, setHighlightedSentenceId] = useState<
    string | null
  >(
    analysis.deadlines[0]?.sourceSentenceId ||
      analysis.keyDetails?.[0]?.sourceSentenceId ||
      null
  );
  const [checkedActions, setCheckedActions] = useState<Record<number, boolean>>(
    {}
  );

  // Reply state
  const [isDrafting, setIsDrafting] = useState(false);
  const [replyResult, setReplyResult] = useState<DraftReplyResult | null>(null);

  // Local-only TTS state (`localService === true`)
  const [localVoice, setLocalVoice] = useState<SpeechSynthesisVoice | null>(
    null
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  const langInfo = getLanguageInfo(targetLanguageCode);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    const findLocalVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      const matchingLocal =
        voices.find(
          (v) =>
            v.localService === true &&
            v.lang.toLowerCase().startsWith(targetLanguageCode.toLowerCase())
        ) || voices.find((v) => v.localService === true);
      setLocalVoice(matchingLocal || null);
    };

    findLocalVoice();
    window.speechSynthesis.onvoiceschanged = findLocalVoice;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [targetLanguageCode]);

  const handleToggleSpeak = () => {
    if (!("speechSynthesis" in window) || !localVoice) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const utter = new SpeechSynthesisUtterance(analysis.plainSummary);
    utter.voice = localVoice;
    utter.lang = localVoice.lang;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.cancel();
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleExportSingleICS = (d: ExtractedDeadline) => {
    downloadICSFile(
      [
        {
          id: d.id,
          title: d.title,
          dueDateISO: d.dueDateISO,
          actionRequired: d.actionRequired,
          verbatimQuote: d.verbatimQuote,
        },
      ],
      `aisylum-deadline-${d.dueDateISO}.ics`
    );
    toast.success(`Exported .ics reminder for ${d.dueDateDisplay}`);
  };

  const handleExportAllICS = () => {
    if (analysis.deadlines.length === 0) return;
    downloadICSFile(
      analysis.deadlines.map((d) => ({
        id: d.id,
        title: d.title,
        dueDateISO: d.dueDateISO,
        actionRequired: d.actionRequired,
        verbatimQuote: d.verbatimQuote,
      })),
      "aisylum-all-deadlines.ics"
    );
    toast.success(`Exported ${analysis.deadlines.length} deadline(s) to .ics`);
  };

  const handleGenerateReply = async (userIntentNote: string) => {
    setIsDrafting(true);
    try {
      const drafted = await draftMaskedReply({
        maskedText,
        redactionItems,
        targetLanguageCode,
        userIntentNote,
        useOnDeviceAI,
      });
      setReplyResult(drafted);
      toast.success("Reply drafted and real details re-inserted locally.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to draft reply."
      );
    } finally {
      setIsDrafting(false);
    }
  };

  const handleCopyReply = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied reply to clipboard.");
  };

  const isLocalSource =
    analysis.inferenceSource === "ON_DEVICE" ||
    analysis.inferenceSource === "LOCAL_RULE";

  return (
    <div className="space-y-6">
      {/* Compact Header with Visual Cue */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <CalendarVerifyIllustration className="w-12 h-12 shrink-0 hidden sm:block" />
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <StatusBadge
                tone={isLocalSource ? "local" : "cloud"}
                icon={
                  isLocalSource ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <CloudCog className="w-3.5 h-3.5" />
                  )
                }
                label={isLocalSource ? "Analyzed On-Device" : "Masked Cloud"}
              />
              <span className="text-xs text-muted-foreground font-medium">
                {analysis.senderAuthority}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              {analysis.documentPurpose}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {analysis.deadlines.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExportAllICS}
              className="font-semibold"
            >
              <CalendarPlus className="w-4 h-4 me-1.5 text-[var(--local-teal)]" />
              Export All (.ics)
            </Button>
          )}
        </div>
      </div>

      {/* Persistent Legal Disclaimer (Concise & High-Trust) */}
      <div
        role="note"
        className="px-4 py-2.5 rounded-xl border border-border bg-secondary/70 text-xs sm:text-sm text-foreground flex items-center gap-2.5"
      >
        <Scale className="w-4 h-4 text-[var(--local-teal)] shrink-0" />
        <span>
          <strong>Verify with the issuing office — not legal advice.</strong>{" "}
          Tap any <code className="font-mono">[S#]</code> badge to verify the
          exact sentence.
        </span>
      </div>

      {/* Adaptive Split Workspace:
          Mobile: Single-column stack
          Desktop: 7-col Summary, Deadlines & Reply | 5-col Sticky Evidence Letter Viewer */}
      <SplitWorkspace
        primary={
          <>
            {/* Plain-Language Summary */}
            <section className="p-5 sm:p-6 rounded-2xl border border-border bg-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Plain-Language Summary ({langInfo.nativeName})
                </h2>

                {localVoice && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleToggleSpeak}
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 me-1.5" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 me-1.5" />
                        Listen (Offline Voice)
                      </>
                    )}
                  </Button>
                )}
              </div>

              <div className="text-base text-foreground leading-relaxed">
                <MarkdownText content={analysis.plainSummary} />
              </div>
            </section>

            {/* Key Facts & Extracted Details */}
            {(analysis.keyDetails?.length ?? 0) > 0 && (
              <section className="p-5 sm:p-6 rounded-2xl border border-border bg-card space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Key Details ({analysis.keyDetails.length})
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {analysis.keyDetails.map((detail) => {
                    const isSelected =
                      highlightedSentenceId === detail.sourceSentenceId;
                    return (
                      <button
                        key={detail.id}
                        type="button"
                        onClick={() =>
                          setHighlightedSentenceId(detail.sourceSentenceId)
                        }
                        className={`state-transition text-start p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 ${
                          isSelected
                            ? "border-[var(--local-teal)] bg-[var(--local-teal-bg)]/40"
                            : "border-border bg-secondary/30 hover:bg-secondary/60"
                        }`}
                      >
                        <KeyDetailIcon category={detail.category} />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-muted-foreground truncate">
                              {detail.label}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-[var(--local-teal)] shrink-0">
                              [{detail.sourceSentenceId}]
                            </span>
                          </div>
                          <div className="text-sm font-medium text-foreground break-words">
                            {detail.value}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Evidence-Linked Deadlines */}
            <section className="space-y-3">
              <h2 className="text-base font-bold text-foreground">
                Deadlines ({analysis.deadlines.length})
              </h2>

              {analysis.deadlines.length === 0 ? (
                <div className="p-4 rounded-xl border border-border bg-card text-sm text-muted-foreground">
                  No explicit calendar deadlines detected. Verify directly in
                  the source letter viewer.
                </div>
              ) : (
                <div className="space-y-3">
                  {analysis.deadlines.map((dl) => (
                    <DeadlineEvidenceCard
                      key={dl.id}
                      deadline={dl}
                      isSelected={highlightedSentenceId === dl.sourceSentenceId}
                      onJumpToSource={setHighlightedSentenceId}
                      onExportICS={handleExportSingleICS}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Action Checklist */}
            {analysis.actionChecklist.length > 0 && (
              <section className="p-5 rounded-2xl border border-border bg-card space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Action Checklist
                </h2>
                <ul className="space-y-1.5">
                  {analysis.actionChecklist.map((step, idx) => {
                    const checked = Boolean(checkedActions[idx]);
                    return (
                      <li
                        key={idx}
                        onClick={() =>
                          setCheckedActions((prev) => ({
                            ...prev,
                            [idx]: !prev[idx],
                          }))
                        }
                        className="flex items-start gap-3 p-2 rounded-lg hover:bg-secondary/60 cursor-pointer state-transition"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          className="mt-1 h-4 w-4 accent-[var(--local-teal)] rounded shrink-0"
                        />
                        <span
                          className={`text-sm sm:text-base ${
                            checked
                              ? "line-through text-muted-foreground"
                              : "text-foreground"
                          }`}
                        >
                          {step}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* Mask-Then-Rehydrate Reply Composer */}
            <ReplyComposerCard
              languageNativeName={langInfo.nativeName}
              redactionItems={redactionItems}
              isDrafting={isDrafting}
              replyResult={replyResult}
              onGenerateReply={handleGenerateReply}
              onCopyReply={handleCopyReply}
            />
          </>
        }
        secondary={
          <EvidenceSentenceViewer
            sentences={analysis.sentences}
            deadlines={analysis.deadlines}
            highlightedSentenceId={highlightedSentenceId}
            onSelectSentence={setHighlightedSentenceId}
          />
        }
      />

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
        <Button type="button" variant="outline" onClick={onBackToReview}>
          <ArrowLeft className="w-4 h-4 me-1.5" />
          Back to Masking
        </Button>

        <Button type="button" variant="secondary" onClick={onStartOver}>
          Analyze Another Letter
        </Button>
      </div>
    </div>
  );
}
