import { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AdaptiveModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  size?: "md" | "lg" | "xl";
  children: React.ReactNode;
}

const SIZE_CLASSES = {
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-3xl",
};

/**
 * Reusable responsive modal primitive:
 * - On mobile (<640px): slides up as a thumb-friendly bottom sheet with rounded top corners.
 * - On tablet & desktop (>=640px): renders as a centered dialog with balanced spacing.
 * - Supports Escape key dismissal and accessible dialog roles.
 */
export function AdaptiveModal({
  open,
  onClose,
  title,
  subtitle,
  headerExtra,
  size = "lg",
  children,
}: AdaptiveModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${SIZE_CLASSES[size]} bg-background border-t sm:border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[88dvh] flex flex-col overflow-hidden`}
      >
        {/* Drag handle cue on mobile */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-card">
          <div className="w-10 h-1 rounded-full bg-border" />
        </div>

        {/* Header */}
        <div className="px-5 py-3.5 sm:py-4 border-b border-border bg-card flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-foreground truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerExtra}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label={`Close ${title}`}
              className="h-8 w-8"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

