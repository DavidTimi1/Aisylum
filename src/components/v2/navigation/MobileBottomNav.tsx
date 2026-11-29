import { FileText, ShieldCheck, Settings } from "lucide-react";
import type { AppPage } from "./AppSidebar";

interface MobileBottomNavProps {
  activePage: AppPage;
  ledgerCount: number;
  onNavigate: (page: AppPage) => void;
}

/**
 * Floating iOS-style pill tab bar for phones & small tablets (<1024px)
 * with vertically stacked icon + label and a smooth sliding oval pill indicator.
 */
export function MobileBottomNav({
  activePage,
  ledgerCount,
  onNavigate,
}: MobileBottomNavProps) {
  const activeIndex =
    activePage === "desk" ? 0 : activePage === "ledger" ? 1 : 2;

  return (
    <div className="lg:hidden fixed bottom-3 inset-x-4 z-40 pointer-events-none pb-[env(safe-area-inset-bottom)]">
      <nav
        aria-label="Primary mobile navigation"
        className="pointer-events-auto relative max-w-sm mx-auto rounded-full border border-border/80 bg-card/85 backdrop-blur-xl shadow-lg p-1.5 grid grid-cols-3 items-center"
      >
        {/* Sliding iOS-style oval pill indicator */}
        <span
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 start-1.5 w-[calc((100%-0.75rem)/3)] rounded-full bg-secondary border border-border/60 shadow-2xs transition-transform duration-200 ease-out pointer-events-none"
          style={{
            transform: `translateX(calc(${activeIndex} * 100%))`,
          }}
        />

        <button
          type="button"
          onClick={() => onNavigate("desk")}
          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 rounded-full text-[11px] font-semibold cursor-pointer active:scale-95 transition-all duration-150 ${
            activePage === "desk"
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileText className="w-5 h-5 shrink-0" />
          <span>Document</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("ledger")}
          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 rounded-full text-[11px] font-semibold cursor-pointer active:scale-95 transition-all duration-150 ${
            activePage === "ledger"
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <div className="relative">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            {ledgerCount > 0 && (
              <span className="absolute -top-1 -end-2.5 px-1 min-w-4 text-center rounded-full bg-foreground text-background text-[9px] font-mono font-bold leading-tight">
                {ledgerCount}
              </span>
            )}
          </div>
          <span>Privacy</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 rounded-full text-[11px] font-semibold cursor-pointer active:scale-95 transition-all duration-150 ${
            activePage === "settings"
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Settings className="w-5 h-5 shrink-0" />
          <span>Settings</span>
        </button>
      </nav>
    </div>
  );
}
