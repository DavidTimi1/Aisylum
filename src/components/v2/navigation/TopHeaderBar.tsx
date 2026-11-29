import {
  ShieldCheck,
  CloudCog,
  Trash2,
  Cpu,
  Globe,
  Sun,
  Moon,
  ShieldAlert,
  Download,
  Loader2,
} from "lucide-react";
import { StatusBadge } from "@/components/v2/visuals/StatusBadge";
import { DISPLAY_LANGUAGES, type DisplayLanguage } from "@/lib/router";

interface TopHeaderBarProps {
  canRunStrictlyLocal: boolean;
  nanoStatus: "available" | "downloadable" | "downloading" | "unavailable";
  isDownloadingNano: boolean;
  nanoProgress: number | null;
  targetLang: string;
  langInfo: DisplayLanguage;
  ledgerCount: number;
  isDark: boolean;
  onResetHome: () => void;
  onChangeLanguage: (lang: string) => void;
  onDownloadNano: () => void;
  onOpenLedger: () => void;
  onOpenThreatModel: () => void;
  onToggleTheme: () => void;
  onQuickWipe: () => void;
}

export function TopHeaderBar({
  canRunStrictlyLocal,
  nanoStatus,
  isDownloadingNano,
  nanoProgress,
  targetLang,
  langInfo,
  ledgerCount,
  isDark,
  onResetHome,
  onChangeLanguage,
  onDownloadNano,
  onOpenLedger,
  onOpenThreatModel,
  onToggleTheme,
  onQuickWipe,
}: TopHeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Neutral Brand Mark + Live Capability Pill */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onResetHome}
            className="flex items-center gap-2 cursor-pointer shrink-0 group"
            aria-label="Aisylum Home"
          >
            <div className="w-8 h-8 rounded-lg bg-foreground text-background flex items-center justify-center font-bold text-sm group-hover:opacity-90 state-transition">
              A
            </div>
            <span className="font-bold text-base sm:text-lg tracking-tight text-foreground hidden xs:inline">
              Aisylum
            </span>
          </button>

          {/* Capability Badge — concise, zero clutter */}
          {canRunStrictlyLocal ? (
            <StatusBadge
              tone="local"
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
              label="Local AI"
              title={`Gemini Nano active on-device for ${langInfo.nativeName}. Zero bytes leave your browser.`}
            />
          ) : (
            <StatusBadge
              tone="cloud"
              icon={<CloudCog className="w-3.5 h-3.5" />}
              label="Masked Cloud"
              title={
                !langInfo.supportedOnDevice
                  ? `${langInfo.nativeName} uses masked cloud mode (on-device supports EN, ES, FR, DE, JA).`
                  : "Local AI unavailable on this device. Personal details are masked before cloud inference."
              }
            />
          )}

          {nanoStatus === "downloadable" && (
            <button
              type="button"
              disabled={isDownloadingNano}
              onClick={onDownloadNano}
              className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-[var(--local-teal)] text-[var(--local-teal)] hover:bg-[var(--local-teal-bg)]/40 cursor-pointer state-transition"
            >
              {isDownloadingNano ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{nanoProgress ?? 0}%</span>
                </>
              ) : (
                <>
                  <Download className="w-3 h-3" />
                  <span>Install Local AI</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Right: Clean, tactile utility cluster */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Native-Script Language Picker */}
          <div className="relative flex items-center">
            <Globe className="w-3.5 h-3.5 text-muted-foreground absolute start-2.5 pointer-events-none" />
            <select
              value={targetLang}
              onChange={(e) => onChangeLanguage(e.target.value)}
              aria-label="Choose explanation language"
              className="ps-8 pe-2 py-1.5 rounded-lg border border-input bg-card text-xs font-semibold text-foreground cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring max-w-[115px] sm:max-w-[155px]"
            >
              {DISPLAY_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          {/* Honest Threat Model & Limits button */}
          <button
            type="button"
            onClick={onOpenThreatModel}
            title="What Aisylum protects and what it doesn't"
            aria-label="What Aisylum protects and what it doesn't"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground cursor-pointer state-transition"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-[var(--cloud-amber)] shrink-0" />
            <span className="hidden md:inline">Limits</span>
          </button>

          {/* Data-Flow Ledger trigger */}
          <button
            type="button"
            onClick={onOpenLedger}
            title="Inspect Data-Flow Ledger & Encrypted Vault"
            aria-label={`Open Data-Flow Ledger, ${ledgerCount} calls logged`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground cursor-pointer state-transition"
          >
            <Cpu className="w-3.5 h-3.5 text-[var(--local-teal)] shrink-0" />
            <span className="hidden sm:inline">Ledger</span>
            <span className="px-1.5 py-0.2 rounded-full bg-secondary font-mono text-[11px] font-bold">
              {ledgerCount}
            </span>
          </button>

          {/* Dark/Light Paper Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light paper theme" : "Switch to dark ink theme"}
            className="p-2 rounded-lg border border-border bg-card hover:bg-secondary text-foreground cursor-pointer state-transition"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* 1-Tap Emergency Wipe */}
          <button
            type="button"
            onClick={onQuickWipe}
            title="Wipe active letter, ledger, and vault from this device immediately"
            aria-label="Wipe all data"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--danger-red)]/40 bg-[var(--danger-red-bg)] text-[var(--danger-red)] hover:opacity-90 text-xs font-bold cursor-pointer state-transition"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xs:inline">Wipe</span>
          </button>
        </div>
      </div>
    </header>
  );
}

