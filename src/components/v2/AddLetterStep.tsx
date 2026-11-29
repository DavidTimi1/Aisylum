import { useRef, useState } from "react";
import {
  FileText,
  ShieldCheck,
  Loader2,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  extractTextFromFile,
  isSupportedFileType,
  getFileTypeName,
  type ExtractionProgress,
} from "@/lib/text-extraction";
import { type SyntheticSampleLetter } from "@/lib/samples";
import { useLedgerStore } from "@/lib/ledger";
import {
  ScanLetterIllustration,
  DocumentStackIllustration,
} from "@/components/v2/visuals/StepIllustrations";
import { UploadActionCard } from "@/components/v2/intake/UploadActionCard";
import { SampleLetterPicker } from "@/components/v2/intake/SampleLetterPicker";
import { InAppCameraModal } from "@/components/v2/intake/InAppCameraModal";
import { toast } from "sonner";

interface AddLetterStepProps {
  onLetterExtracted: (text: string, sourceLabel: string) => void;
  isProcessingRedaction: boolean;
}

export function AddLetterStep({
  onLetterExtracted,
  isProcessingRedaction,
}: AddLetterStepProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [extractionState, setExtractionState] =
    useState<ExtractionProgress | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [showGalleryNotice, setShowGalleryNotice] = useState(false);

  const processFile = async (file: File, fromInAppCamera = false) => {
    if (!isSupportedFileType(file)) {
      toast.error("Choose a PDF, Word (.docx), Text file, or Photo.");
      return;
    }

    const startTime = performance.now();
    try {
      setExtractionState({
        stage: "reading",
        progress: 10,
        message: `Reading ${getFileTypeName(file)} locally...`,
      });

      const extracted = await extractTextFromFile(file, (prog) => {
        setExtractionState(prog);
      });

      if (!extracted || extracted.trim().length < 15) {
        throw new Error(
          "Could not read enough text. Try a clearer scan or paste the text."
        );
      }

      const durationMs = Math.round(performance.now() - startTime);
      useLedgerStore.getState().addEntry({
        step: fromInAppCamera
          ? "In-app camera capture + local OCR"
          : `Extract text (${getFileTypeName(file)})`,
        policyMode: "local-deterministic",
        inferenceSource: "LOCAL_RULE",
        modelName: file.type.startsWith("image/")
          ? "Tesseract.js (On-Device OCR)"
          : file.name.endsWith(".docx")
          ? "Mammoth.js (On-Device DOCX)"
          : "PDF.js (On-Device PDF Parser)",
        payloadSent: `[File "${file.name}" (${Math.round(
          file.size / 1024
        )} KB) parsed in browser memory — 0 bytes uploaded]`,
        bytesSentToCloud: 0,
        durationMs,
        redactedCount: 0,
        note: fromInAppCamera
          ? "Captured in-memory via getUserMedia (no copy saved to phone gallery)."
          : "Extracted 100% locally in browser memory.",
      });

      setExtractionState(null);
      onLetterExtracted(extracted, file.name);
    } catch (err) {
      setExtractionState(null);
      toast.error(
        err instanceof Error ? err.message : "Failed to extract text."
      );
    }
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith("image/")) {
      setShowGalleryNotice(true);
    }
    await processFile(file, false);
    e.target.value = "";
  };

  const handleSampleSelect = (sample: SyntheticSampleLetter) => {
    useLedgerStore.getState().addEntry({
      step: `Load synthetic sample (${sample.originalLanguageLabel})`,
      policyMode: "local-deterministic",
      inferenceSource: "LOCAL_RULE",
      modelName: "Local Synthetic Sample Loader",
      payloadSent: `[Loaded sample "${sample.title}" locally — 0 bytes transmitted]`,
      bytesSentToCloud: 0,
      durationMs: 2,
      redactedCount: 0,
    });
    onLetterExtracted(sample.content, sample.title);
  };

  const handlePasteSubmit = () => {
    if (pastedText.trim().length < 20) {
      toast.error("Paste the full text of the letter to continue.");
      return;
    }
    useLedgerStore.getState().addEntry({
      step: "Load pasted letter text",
      policyMode: "local-deterministic",
      inferenceSource: "LOCAL_RULE",
      modelName: "Local Clipboard Input",
      payloadSent: "[Pasted into browser memory — 0 bytes transmitted]",
      bytesSentToCloud: 0,
      durationMs: 1,
      redactedCount: 0,
    });
    onLetterExtracted(pastedText.trim(), "Pasted Official Letter");
  };

  const isBusy = Boolean(extractionState) || isProcessingRedaction;

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      {/* Focused Hero */}
      <div className="space-y-2.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight leading-snug">
          Add your official letter.
        </h1>
        <p className="text-base text-muted-foreground">
          Read deadlines and draft a reply — your personal details are masked
          locally first.
        </p>
      </div>

      {/* Primary Visual Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,image/*"
          className="hidden"
          onChange={handleFileInputChange}
          disabled={isBusy}
        />

        <UploadActionCard
          illustration={<ScanLetterIllustration />}
          title="Scan Letter"
          caption="In-app camera — never saved to your gallery."
          badge="No gallery trace"
          disabled={isBusy}
          onClick={() => setCameraModalOpen(true)}
        />

        <UploadActionCard
          illustration={<DocumentStackIllustration />}
          title="Upload File"
          caption="PDF, Word (.docx), TXT, or existing photo."
          badge="Local OCR"
          disabled={isBusy}
          onClick={() => fileInputRef.current?.click()}
        />
      </div>

      {/* Camera Roll Warning if user picked an existing gallery image */}
      {showGalleryNotice && (
        <div className="p-3.5 rounded-xl border border-[var(--cloud-amber)]/40 bg-[var(--cloud-amber-bg)]/40 text-xs text-foreground flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--cloud-amber)] shrink-0" />
          <span>
            Reminder: Uploading an existing photo leaves the original copy in
            your phone gallery until you delete it.
          </span>
        </div>
      )}

      {/* Local Extraction Progress */}
      {isBusy && (
        <div
          role="status"
          aria-live="polite"
          className="p-5 rounded-2xl border border-[var(--local-teal)] bg-[var(--local-teal-bg)]/40 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--local-teal)] shrink-0" />
              <span>
                {extractionState
                  ? extractionState.message
                  : "Masking personal details locally..."}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--local-teal)]">
              {extractionState ? `${extractionState.progress}%` : "Local Pass"}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-border overflow-hidden">
            <div
              className="h-full bg-[var(--local-teal)] state-transition"
              style={{
                width: `${extractionState ? extractionState.progress : 85}%`,
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--local-teal)]" />
            <span>0 bytes uploaded · Running in browser memory</span>
          </p>
        </div>
      )}

      {/* Secondary Paste Bar */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>Paste text from an email or portal</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => setShowPasteBox((v) => !v)}
          >
            {showPasteBox ? "Close" : "Paste"}
          </Button>
        </div>

        {showPasteBox && (
          <div className="mt-4 space-y-3">
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste official letter text here..."
              rows={5}
              disabled={isBusy}
              className="w-full rounded-xl border border-input bg-background p-3.5 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring serif-doc"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={isBusy || pastedText.trim().length < 20}
                onClick={handlePasteSubmit}
              >
                Continue to Masking
                <ArrowRight className="w-4 h-4 ms-1.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Synthetic Samples */}
      <SampleLetterPicker
        disabled={isBusy}
        onSelectSample={handleSampleSelect}
      />

      {/* Ephemeral In-App Camera Modal */}
      <InAppCameraModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCaptureFile={(file) => processFile(file, true)}
        onFallbackNativeUpload={() => fileInputRef.current?.click()}
      />
    </div>
  );
}
