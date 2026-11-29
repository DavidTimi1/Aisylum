import type React from "react";

interface SplitWorkspaceProps {
  primary: React.ReactNode;
  secondary: React.ReactNode;
  reverseOnMobile?: boolean;
  stickySecondary?: boolean;
}

/**
 * Multi-breakpoint adaptive workspace layout:
 * - Mobile (360px - 767px): Single column with generous vertical breathing room.
 * - Tablet (768px - 1023px): Balanced 12-column grid (7 / 5 split).
 * - Desktop (1024px+): Wide editorial document desk (7 / 5 split) with sticky secondary pane.
 */
export function SplitWorkspace({
  primary,
  secondary,
  reverseOnMobile = false,
  stickySecondary = true,
}: SplitWorkspaceProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      <div
        className={`lg:col-span-7 space-y-6 ${
          reverseOnMobile ? "order-2 lg:order-1" : "order-1"
        }`}
      >
        {primary}
      </div>

      <aside
        className={`lg:col-span-5 space-y-5 ${
          reverseOnMobile ? "order-1 lg:order-2" : "order-2"
        } ${stickySecondary ? "lg:sticky lg:top-28" : ""}`}
      >
        {secondary}
      </aside>
    </div>
  );
}

