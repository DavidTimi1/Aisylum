import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AdaptiveModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerExtra?: React.ReactNode;
  size?: "md" | "lg" | "xl" | "full";
  children: React.ReactNode;
}

const SIZE_CLASSES = {
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  full: "w-full h-dvh sm:h-[94dvh] sm:max-w-5xl",
};

/**
 * Reusable responsive modal primitive rendered via React Portal onto `document.body`
 * so `fixed inset-0` always covers the entire viewport (never trapped by parent transforms).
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isFull = size === "full";

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className={`animate-modal-backdrop fixed inset-0 z-50 bg-foreground/25 backdrop-blur-[2px] flex ${
        isFull
          ? "items-center justify-center sm:p-4"
          : "items-end sm:items-center justify-center sm:p-4"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-modal-dialog w-full ${SIZE_CLASSES[size]} bg-background ${
          isFull
            ? "sm:rounded-2xl sm:border border-border"
            : "border-t sm:border border-border rounded-t-2xl sm:rounded-2xl max-h-[90dvh]"
        } shadow-xl flex flex-col overflow-hidden`}
      >
        {/* Drag handle cue on mobile for non-fullscreen sheets */}
        {!isFull && (
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-card">
            <div className="w-10 h-1 rounded-full bg-border" />
          </div>
        )}

        {/* Header */}
        <div className="px-5 py-3.5 sm:py-4 border-b border-border bg-card flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-foreground truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                {subtitle}
              </p>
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
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}
