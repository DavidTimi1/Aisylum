import { Globe, Sun, Moon, ShieldCheck, Download, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  VaultControlCard,
  type VaultSnapshot,
} from "@/components/v2/trust/VaultControlCard";
import { DISPLAY_LANGUAGES } from "@/lib/router";

interface SettingsPageProps {
  targetLanguage: string;
  onChangeLanguage: (lang: string) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  nanoStatus: "available" | "downloadable" | "downloading" | "unavailable";
  useOnDeviceAI: boolean;
  onToggleOnDeviceAI: (enabled: boolean) => void;
  isDownloadingNano: boolean;
  nanoProgress: number | null;
  onDownloadNano: () => void;
  currentSnapshot: VaultSnapshot | null;
  onRestoreSnapshot: (snap: VaultSnapshot) => void;
  onWipeComplete: () => void;
  onReopenOnboarding: () => void;
}

export function SettingsPage({
  targetLanguage,
  onChangeLanguage,
  isDark,
  onToggleTheme,
  nanoStatus,
  useOnDeviceAI,
  onToggleOnDeviceAI,
  isDownloadingNano,
  nanoProgress,
  onDownloadNano,
  currentSnapshot,
  onRestoreSnapshot,
  onWipeComplete,
  onReopenOnboarding,
}: SettingsPageProps) {
  return (
    <div className="animate-step-enter max-w-4xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold editorial-heading text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Reading language, appearance, on-device AI model, and passcode-locked
          local storage.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Language, Appearance & On-Device AI */}
        <div className="space-y-5">
          {/* Reading Language */}
          <section className="paper-sheet p-5 rounded-2xl border border-border space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Globe className="w-4 h-4 text-[var(--local-teal)]" />
              <span>Reading & Explanation Language</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Controls the language used for plain-language document summaries,
              deadline labels, and reply translations.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DISPLAY_LANGUAGES.map((lang) => {
                const active = targetLanguage === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onChangeLanguage(lang.code)}
                    className={`state-transition px-3 py-2 rounded-lg border text-start text-sm cursor-pointer flex items-center justify-between ${
                      active
                        ? "border-foreground bg-secondary font-bold text-foreground"
                        : "border-border bg-card hover:bg-secondary/50 text-foreground"
                    }`}
                  >
                    <span>{lang.nativeName}</span>
                    <span className="text-[10px] font-mono text-muted-foreground uppercase">
                      {lang.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Appearance & On-Device Model */}
          <section className="paper-sheet p-5 rounded-2xl border border-border space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-foreground">
                  Paper Theme
                </div>
                <div className="text-xs text-muted-foreground">
                  {isDark ? "Dark Charcoal Ink" : "Warm Archival Paper"}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleTheme}
              >
                {isDark ? (
                  <>
                    <Sun className="w-4 h-4 me-1.5" />
                    Light Paper
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 me-1.5" />
                    Dark Ink
                  </>
                )}
              </Button>
            </div>

            <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--local-teal)] shrink-0" />
                  <span>On-Device AI (Gemini Nano)</span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {!useOnDeviceAI
                    ? "Switched off — treating device as masked cloud mode"
                    : nanoStatus === "available"
                    ? "Active on this device"
                    : nanoStatus === "downloadable"
                    ? "Available to download for offline use"
                    : "Unavailable on this browser — using masked cloud mode"}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {useOnDeviceAI && nanoStatus === "downloadable" && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isDownloadingNano}
                    onClick={onDownloadNano}
                    className="bg-foreground text-background"
                  >
                    {isDownloadingNano ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 me-1.5 animate-spin" />
                        {nanoProgress ?? 0}%
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5 me-1.5" />
                        Download
                      </>
                    )}
                  </Button>
                )}

                <Switch
                  checked={useOnDeviceAI}
                  onCheckedChange={onToggleOnDeviceAI}
                  aria-label="Enable on-device AI"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-border flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-foreground">
                  Setup Wizard
                </div>
                <div className="text-xs text-muted-foreground">
                  Re-run language and vault setup
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReopenOnboarding}
              >
                <RotateCcw className="w-3.5 h-3.5 me-1.5" />
                Open Setup
              </Button>
            </div>
          </section>
        </div>

        {/* Right Column: Encrypted Vault & Emergency Wipe */}
        <div>
          <VaultControlCard
            currentSnapshot={currentSnapshot}
            onRestoreSnapshot={onRestoreSnapshot}
            onWipeComplete={onWipeComplete}
          />
        </div>
      </div>
    </div>
  );
}

