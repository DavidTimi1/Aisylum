import { useRef, useState } from "react";
import {
  FileText,
  Loader2,
  ArrowRight,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  extractTextFromFile,
  isSupportedFileType,
  getFileTypeName,
  type ExtractionProgress,
} from "@/lib/text-extraction";
import { formatExtractedDocumentText } from "@/lib/format-ocr";
import {
  SYNTHETIC_SAMPLE_LETTERS,
  type SyntheticSampleLetter,
} from "@/lib/samples";
import { useLedgerStore } from "@/lib/ledger";
import {
  ScanLetterIllustration,
  DocumentStackIllustration,
} from "@/components/v2/visuals/StepIllustrations";
import { UploadActionCard } from "@/components/v2/intake/UploadActionCard";
import { DocumentThumbnailCard } from "@/components/v2/intake/DocumentThumbnailCard";
import { DocumentPreviewModal } from "@/components/v2/intake/DocumentPreviewModal";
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
  const [stagedDoc, setStagedDoc] = useState<{
    title: string;
    subtitle?: string;
    content: string;
  } | null>(null);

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
        message: `Reading ${getFileTypeName(file)}...`,
      });

      const rawExtracted = await extractTextFromFile(file, (prog) => {
        setExtractionState(prog);
      });

      if (!rawExtracted || rawExtracted.trim().length < 15) {
        throw new Error(
          "Could not read enough text. Try a clearer scan or paste the text."
        );
      }

      setExtractionState({
        stage: "done",
        progress: 92,
        message: "Restoring paragraphs and document spacing...",
      });

      const isOCR = file.type.startsWith("image/") || fromInAppCamera;
      const formattedText = await formatExtractedDocumentText(
        rawExtracted,
        isOCR
      );

      const durationMs = Math.round(performance.now() - startTime);
      useLedgerStore.getState().addEntry({
        step: fromInAppCamera
          ? "Scanned with the camera"
          : `Read ${getFileTypeName(file)}`,
        policyMode: "local-deterministic",
        inferenceSource: "LOCAL_RULE",
        modelName: isOCR
          ? "Tesseract.js OCR + Paragraph Formatter"
          : file.name.endsWith(".docx")
          ? "Mammoth.js + Paragraph Formatter"
          : "PDF.js + Paragraph Formatter",
        payloadSent: `Nothing was sent. "${file.name}" (${Math.round(
          file.size / 1024
        )} KB) was read on your device.`,
        bytesSentToCloud: 0,
        durationMs,
        redactedCount: 0,
      });

      setExtractionState(null);
      setStagedDoc({
        title: file.name,
        subtitle: `${getFileTypeName(file)} · Verify extracted text before masking`,
        content: formattedText,
      });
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
    setStagedDoc({
      title: sample.title,
      subtitle: `${sample.issuer} · Verify document before masking`,
      content: sample.content,
    });
  };

  const handleConfirmStagedDocument = () => {
    if (!stagedDoc) return;
    const { title, content } = stagedDoc;
    useLedgerStore.getState().addEntry({
      step: `Confirmed "${title}"`,
      policyMode: "local-deterministic",
      inferenceSource: "LOCAL_RULE",
      modelName: "Local Document Intake",
      payloadSent: "Nothing was sent. You confirmed this document on your device.",
      bytesSentToCloud: 0,
      durationMs: 1,
      redactedCount: 0,
    });
    setStagedDoc(null);
    onLetterExtracted(content, title);
  };

  const handlePasteSubmit = async () => {
    if (pastedText.trim().length < 20) {
      toast.error("Paste the full document text to continue.");
      return;
    }
    const formatted = await formatExtractedDocumentText(pastedText.trim(), false);
    setStagedDoc({
      title: "Pasted Official Document",
      subtitle: "Verify pasted text before masking",
      content: formatted,
    });
  };

  const isBusy = Boolean(extractionState) || isProcessingRedaction;

  return (
    <div className="animate-step-enter max-w-4xl mx-auto space-y-8">
      {/* Editorial Heading */}
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold editorial-heading text-foreground tracking-tight">
          Add an official document
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          Scan a paper notice, upload a PDF/Word file, or preview a sample
          document below.
        </p>
      </div>

      {/* Primary Action Cards */}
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
          title="Scan with Camera"
          caption="Captures directly in-app without saving to your gallery."
          disabled={isBusy}
          onClick={() => setCameraModalOpen(true)}
        />

        <UploadActionCard
          illustration={<DocumentStackIllustration />}
          title="Upload Document"
          caption="PDF, Word (.docx), TXT, or photo."
          disabled={isBusy}
          onClick={() => fileInputRef.current?.click()}
        />
      </div>

      {showGalleryNotice && (
        <div className="p-3.5 rounded-xl border border-[var(--cloud-amber)]/40 bg-[var(--cloud-amber-bg)]/50 text-xs text-foreground flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--cloud-amber)] shrink-0" />
          <span>
            Note: Uploading an existing photo leaves the original copy in your
            device gallery until you delete it.
          </span>
        </div>
      )}

      {/* Extraction Progress */}
      {isBusy && (
        <div
          role="status"
          aria-live="polite"
          className="paper-sheet p-5 rounded-2xl border border-[var(--local-teal)]/50 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--local-teal)] shrink-0" />
              <span>
                {extractionState
                  ? extractionState.message
                  : "Preparing personal detail masks..."}
              </span>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--local-teal)]">
              {extractionState ? `${extractionState.progress}%` : "Masking"}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full bg-[var(--local-teal)] state-transition"
              style={{
                width: `${extractionState ? extractionState.progress : 85}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Secondary Paste Bar */}
      <div className="paper-sheet rounded-xl border border-border p-4">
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
              placeholder="Paste official document text here..."
              rows={5}
              disabled={isBusy}
              className="w-full rounded-xl border border-input bg-background p-3.5 text-sm sm:text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring serif-doc"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                disabled={isBusy || pastedText.trim().length < 20}
                onClick={handlePasteSubmit}
                className="bg-foreground text-background"
              >
                Continue to Masking
                <ArrowRight className="w-4 h-4 ms-1.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Realistic PDF Thumbnail Cards for Sample Documents */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--local-teal)]" />
            <span>Sample Official Documents</span>
          </h2>
          <span className="text-xs text-muted-foreground">
            Click thumbnail to preview
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SYNTHETIC_SAMPLE_LETTERS.map((sample) => (
            <DocumentThumbnailCard
              key={sample.id}
              sample={sample}
              disabled={isBusy}
              onPreview={handleSampleSelect}
              onSelect={handleSampleSelect}
            />
          ))}
        </div>
      </section>

      {/* Modals */}
      <InAppCameraModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCaptureFile={(file) => processFile(file, true)}
        onFallbackNativeUpload={() => fileInputRef.current?.click()}
      />

      <DocumentPreviewModal
        open={Boolean(stagedDoc)}
        title={stagedDoc?.title || ""}
        subtitle={stagedDoc?.subtitle}
        content={stagedDoc?.content || ""}
        onClose={() => setStagedDoc(null)}
        onUseDocument={handleConfirmStagedDocument}
      />
    </div>
  );
}
