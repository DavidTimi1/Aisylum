import { ShieldCheck } from "lucide-react";
import { AdaptiveModal } from "@/components/v2/primitives/AdaptiveModal";
import { Button } from "@/components/ui/button";

interface LocalAIDetectedModalProps {
  open: boolean;
  onClose: () => void;
  onDisableLocalAI: () => void;
}

/**
 * Clean, one-time modal alert shown when Chrome's on-device Gemini Nano is detected,
 * with an option to disable on-device AI (same effect as flipping the toggle in Settings).
 */
export function LocalAIDetectedModal({
  open,
  onClose,
  onDisableLocalAI,
}: LocalAIDetectedModalProps) {
  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title="On-Device AI Active"
      size="md"
    >
      <div className="space-y-5 text-center py-2">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--local-teal-bg)] text-[var(--local-teal)] flex items-center justify-center border border-[var(--local-teal)]/30">
          <ShieldCheck className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-bold editorial-heading text-foreground">
            Your browser supports private on-device AI.
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Aisylum detected Gemini Nano on this device and will run document
            analysis locally without sending your text to external servers.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <Button
            type="button"
            onClick={onClose}
            className="w-full bg-foreground text-background hover:bg-foreground/90 font-semibold"
          >
            Use On-Device AI
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onDisableLocalAI();
              onClose();
            }}
            className="w-full font-medium"
          >
            Don&apos;t Use On-Device AI (Use Masked Cloud)
          </Button>
        </div>
      </div>
    </AdaptiveModal>
  );
}
