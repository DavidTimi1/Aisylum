import { ArrowRight } from "lucide-react";
import { AdaptiveModal } from "@/components/v2/primitives/AdaptiveModal";
import { Button } from "@/components/ui/button";

interface DocumentPreviewModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  content: string;
  onClose: () => void;
  onUseDocument?: () => void;
}

/**
 * Full-screen editorial paper preview modal with clean, distraction-free contrast.
 */
export function DocumentPreviewModal({
  open,
  title,
  subtitle,
  content,
  onClose,
  onUseDocument,
}: DocumentPreviewModalProps) {
  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      size="full"
      headerExtra={
        onUseDocument ? (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onClose();
              onUseDocument();
            }}
            className="bg-foreground text-background hover:bg-foreground/90 font-semibold"
          >
            <span className="hidden sm:inline">Mask & Analyze</span>
            <span className="sm:hidden">Use</span>
            <ArrowRight className="w-3.5 h-3.5 ms-1.5" />
          </Button>
        ) : undefined
      }
    >
      <div className="max-w-3xl mx-auto">
        <article
          dir="ltr"
          className="bg-card rounded-xl border border-border p-6 sm:p-10 whitespace-pre-wrap serif-doc text-base leading-relaxed text-foreground"
        >
          {content}
        </article>
      </div>
    </AdaptiveModal>
  );
}
