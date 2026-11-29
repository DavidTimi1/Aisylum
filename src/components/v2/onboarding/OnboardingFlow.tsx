import { useState } from "react";
import { ArrowRight, Lock, Check, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ScanLetterIllustration,
  RedactionMaskIllustration,
  CalendarVerifyIllustration,
} from "@/components/v2/visuals/StepIllustrations";
import { DISPLAY_LANGUAGES } from "@/lib/router";
import { saveToEncryptedVault } from "@/lib/vault";
import { toast } from "sonner";

interface OnboardingFlowProps {
  selectedLanguage: string;
  onSelectLanguage: (code: string) => void;
  onComplete: () => void;
}

/**
 * Setup-focused first-run onboarding (not a tour):
 * Step 1: Reading language selection (clarifies what the language setting controls)
 * Step 2: Optional Passcode Vault setup (or instant ephemeral mode)
 * Step 3: Visual 3-icon summary of the workflow (minimal text)
 */
export function OnboardingFlow({
  selectedLanguage,
  onSelectLanguage,
  onComplete,
}: OnboardingFlowProps) {
  const [page, setPage] = useState<1 | 2 | 3>(1);
  const [passcode, setPasscode] = useState("");
  const [vaultSaved, setVaultSaved] = useState(false);

  const handleInitVault = async () => {
    if (passcode.length < 4) return;
    try {
      await saveToEncryptedVault(passcode, {
        initializedAt: Date.now(),
      });
      setVaultSaved(true);
      toast.success("Passcode lock initialized.");
      setPage(3);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to set passcode."
      );
    }
  };

  return (
    <div className="min-h-dvh paper-canvas flex items-center justify-center p-4 sm:p-6">
      <div className="animate-modal-dialog w-full max-w-xl paper-sheet rounded-2xl border border-border overflow-hidden">
        {/* Top Progress Dots & Skip */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src="/logo.png"
              alt="Aisylum"
              className="w-7 h-7 rounded-md object-contain shrink-0"
            />
            <span className="font-bold text-sm text-foreground">
              Aisylum Setup
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((dot) => (
                <span
                  key={dot}
                  className={`h-1.5 rounded-full state-transition ${
                    page === dot
                      ? "w-5 bg-foreground"
                      : page > dot
                      ? "w-1.5 bg-[var(--local-teal)]"
                      : "w-1.5 bg-border"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={onComplete}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Skip
            </button>
          </div>
        </div>

        {/* Step Body */}
        <div className="p-6 sm:p-8">
          {page === 1 && (
            <div className="animate-step-enter space-y-6">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Step 1 of 3 · Reading Language</span>
                </div>
                <h1 className="text-2xl font-bold editorial-heading text-foreground">
                  Which language do you read best?
                </h1>
                <p className="text-sm text-muted-foreground">
                  Aisylum explains official documents, deadlines, and reply
                  translations in this language.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {DISPLAY_LANGUAGES.map((lang) => {
                  const isSelected = selectedLanguage === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => onSelectLanguage(lang.code)}
                      className={`state-transition p-3 rounded-xl border text-start cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "border-foreground bg-secondary font-bold text-foreground shadow-2xs"
                          : "border-border bg-card hover:bg-secondary/50 text-foreground"
                      }`}
                    >
                      <span className="text-sm truncate">{lang.nativeName}</span>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[var(--local-teal)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  onClick={() => setPage(2)}
                  className="bg-foreground text-background hover:bg-foreground/90 font-semibold"
                >
                  Continue
                  <ArrowRight className="w-4 h-4 ms-1.5" />
                </Button>
              </div>
            </div>
          )}

          {page === 2 && (
            <div className="animate-step-enter space-y-6">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Step 2 of 3 · Device Privacy</span>
                </div>
                <h1 className="text-2xl font-bold editorial-heading text-foreground">
                  Optional PIN for saved documents
                </h1>
                <p className="text-sm text-muted-foreground">
                  By default, documents stay in temporary browser memory and
                  disappear when you close this tab. Set a PIN only if you want
                  to save encrypted documents on this device.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-border bg-secondary/40 space-y-3">
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Optional PIN (min 4 characters)..."
                  className="w-full rounded-lg border border-input bg-card px-3.5 py-2.5 text-sm text-foreground"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPage(3)}
                    className="text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Use temporary session only →
                  </button>

                  <Button
                    type="button"
                    size="sm"
                    disabled={passcode.length < 4}
                    onClick={handleInitVault}
                    className="bg-foreground text-background"
                  >
                    {vaultSaved ? "PIN Set" : "Set PIN"}
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage(1)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={() => setPage(3)}
                  className="bg-foreground text-background hover:bg-foreground/90 font-semibold"
                >
                  Continue
                  <ArrowRight className="w-4 h-4 ms-1.5" />
                </Button>
              </div>
            </div>
          )}

          {page === 3 && (
            <div className="animate-step-enter space-y-6">
              <div className="space-y-1.5 text-center">
                <h1 className="text-2xl font-bold editorial-heading text-foreground">
                  How your Document Desk works
                </h1>
                <p className="text-sm text-muted-foreground">
                  No accounts. Personal details are masked before analysis.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl border border-border bg-secondary/40 flex flex-col items-center text-center gap-2.5">
                  <ScanLetterIllustration className="w-12 h-12" />
                  <div className="text-sm font-bold text-foreground">
                    1. Scan or Upload
                  </div>
                  <p className="text-xs text-muted-foreground">
                    In-app camera or PDF/Word file
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-secondary/40 flex flex-col items-center text-center gap-2.5">
                  <RedactionMaskIllustration className="w-12 h-12" />
                  <div className="text-sm font-bold text-foreground">
                    2. Mask Identity
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Tap any name or ID to hide it
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-secondary/40 flex flex-col items-center text-center gap-2.5">
                  <CalendarVerifyIllustration className="w-12 h-12" />
                  <div className="text-sm font-bold text-foreground">
                    3. Deadlines & Reply
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Verified dates, .ics & formal draft
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPage(2)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  size="lg"
                  onClick={onComplete}
                  className="bg-foreground text-background hover:bg-foreground/90 font-semibold px-6"
                >
                  Open Document Desk
                  <ArrowRight className="w-4 h-4 ms-2" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

