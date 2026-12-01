import {
  ShieldCheck,
  CloudCog,
  ArrowLeft,
  ArrowRight,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SplitWorkspace } from "@/components/v2/primitives/SplitWorkspace";
import { RedactedDocumentCanvas } from "@/components/v2/redaction/RedactedDocumentCanvas";
import { RedactionInspectorPanel } from "@/components/v2/redaction/RedactionInspectorPanel";
import { ConsentRouteBanner } from "@/components/v2/redaction/ConsentRouteBanner";
import { RedactionMaskIllustration } from "@/components/v2/visuals/StepIllustrations";
import { type RedactionCategory, type RedactionItem } from "@/lib/redact";
import { getLanguageInfo } from "@/lib/router";

interface ReviewRedactionStepProps {
  sourceLabel: string;
  originalText: string;
  maskedText: string;
  redactionItems: RedactionItem[];
  usedNanoPass: boolean;
  canRunStrictlyLocal: boolean;
  targetLanguageCode: string;
  isAnalyzing: boolean;
  hasAnalysis?: boolean;
  onToggleItem: (id: string) => void;
  onAddCustomRedaction: (term: string, category: RedactionCategory) => void;
  onBack: () => void;
  onReturnToSummary?: () => void;
  onContinueAnalyze: (allowMaskedCloud: boolean) => void;
}

export function ReviewRedactionStep({
  sourceLabel,
  maskedText,
  redactionItems,
  usedNanoPass,
  canRunStrictlyLocal,
  targetLanguageCode,
  isAnalyzing,
  hasAnalysis = false,
  onToggleItem,
  onAddCustomRedaction,
  onBack,
  onReturnToSummary,
  onContinueAnalyze,
}: ReviewRedactionStepProps) {
  const activeCount = redactionItems.filter((i) => i.enabled).length;
  const langInfo = getLanguageInfo(targetLanguageCode);

  return (
    <div className="space-y-6">
      {/* Compact Visual Header */}
      <div className="flex items-center gap-4">
        <RedactionMaskIllustration className="w-12 h-12 shrink-0 hidden sm:block" />
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
            {activeCount} personal detail{activeCount === 1 ? "" : "s"} masked.
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Verify what stays on your device before continuing.
          </p>
        </div>
      </div>

      {/* Responsive Split Workspace:
          Mobile: Single column (Controls & Document stacked cleanly)
          Desktop: 7-col Redacted Letter Canvas | 5-col Sticky Inspector + Visual Route */}
      <SplitWorkspace
        primary={
          <RedactedDocumentCanvas
            sourceLabel={sourceLabel}
            maskedText={maskedText}
            items={redactionItems}
            onTapWordToMask={(word) => onAddCustomRedaction(word, "CUSTOM")}
          />
        }
        secondary={
          <>
            <ConsentRouteBanner
              isLocal={canRunStrictlyLocal}
              languageNativeName={langInfo.nativeName}
            />

            <RedactionInspectorPanel
              items={redactionItems}
              usedNanoPass={usedNanoPass}
              onToggleItem={onToggleItem}
              onAddCustom={onAddCustomRedaction}
            />

            {/* Primary Step Action */}
            <div className="flex flex-col gap-2.5 pt-1">
              {hasAnalysis && onReturnToSummary && (
                <Button
                  type="button"
                  size="lg"
                  disabled={isAnalyzing}
                  onClick={onReturnToSummary}
                  className="w-full bg-foreground text-background hover:bg-foreground/90 font-semibold"
                >
                  View Existing Summary
                  <ArrowRight className="w-4 h-4 ms-2" />
                </Button>
              )}

              {canRunStrictlyLocal ? (
                <Button
                  type="button"
                  size="lg"
                  disabled={isAnalyzing}
                  onClick={() => onContinueAnalyze(false)}
                  className="w-full bg-[var(--local-teal)] hover:bg-[var(--local-teal)]/90 text-white font-semibold"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 me-2 animate-spin" />
                      {hasAnalysis ? "Regenerating Locally..." : "Analyzing Locally..."}
                    </>
                  ) : hasAnalysis ? (
                    <>
                      <RotateCcw className="w-4 h-4 me-2" />
                      Regenerate On-Device (0 B)
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 me-2" />
                      Analyze On-Device (0 B)
                      <ArrowRight className="w-4 h-4 ms-2" />
                    </>
                  )}
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  disabled={isAnalyzing}
                  onClick={() => onContinueAnalyze(true)}
                  className="w-full bg-[var(--cloud-amber)] hover:bg-[var(--cloud-amber)]/90 text-white font-semibold"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 me-2 animate-spin" />
                      {hasAnalysis
                        ? "Regenerating Masked Text..."
                        : "Analyzing Masked Text..."}
                    </>
                  ) : hasAnalysis ? (
                    <>
                      <RotateCcw className="w-4 h-4 me-2" />
                      Regenerate Masked Analysis
                    </>
                  ) : (
                    <>
                      <CloudCog className="w-4 h-4 me-2" />
                      Consent & Analyze Masked Text
                      <ArrowRight className="w-4 h-4 ms-2" />
                    </>
                  )}
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                disabled={isAnalyzing}
                onClick={onBack}
                className="w-full"
              >
                <ArrowLeft className="w-4 h-4 me-1.5" />
                Back to Letter Intake
              </Button>
            </div>
          </>
        }
      />
    </div>
  );
}
