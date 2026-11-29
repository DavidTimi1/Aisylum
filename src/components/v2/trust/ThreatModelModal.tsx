import { ShieldCheck, ShieldOff, Camera, AlertTriangle, ExternalLink } from "lucide-react";
import { AdaptiveModal } from "@/components/v2/primitives/AdaptiveModal";

interface ThreatModelModalProps {
  open: boolean;
  onClose: () => void;
}

const PROTECTION_ROWS = [
  {
    risk: "Data exposure to an AI provider",
    protects:
      "Masks identifying details locally first, enforces local-only mode for sensitive steps when Nano is ready, and shows every masked payload in the Ledger.",
    limits:
      "Regex/NER masking can miss unusual names if you don't tap-to-mask them. In fallback mode, masked text still reaches Google via Firebase AI Logic.",
  },
  {
    risk: "Shared phone or family member access",
    protects:
      "In-memory default (nothing saved unless requested), WebCrypto AES-GCM passcode vault, neutral install name (DocReader), and 1-tap Wipe.",
    limits:
      "Cannot erase OS-level traces such as your browser history, DNS cache, or downloaded .ics calendar files.",
  },
  {
    risk: "Camera roll / gallery copies",
    protects:
      "In-app viewfinder captures the letter directly into browser memory (getUserMedia) so no photo is saved to your device gallery.",
    limits:
      "If you use the native file picker to upload an existing photo, that original image remains in your device's gallery until you delete it.",
  },
  {
    risk: "Network observers (Wi-Fi / ISP)",
    protects:
      "HTTPS encrypts cloud traffic in transit; On-Device Nano mode sends 0 bytes over the network.",
    limits:
      "Does not hide the fact that you visited this website from a network observer or ISP.",
  },
  {
    risk: "Forced device unlock or forensic exam",
    protects: "Nothing reliable.",
    limits:
      "Out of scope. Do not rely on any web app to resist forensic extraction or coerced unlocking.",
  },
];

/**
 * Plain, honest "What Aisylum protects and what it doesn't" screen.
 * Prevents false sense of security for at-risk users.
 */
export function ThreatModelModal({ open, onClose }: ThreatModelModalProps) {
  return (
    <AdaptiveModal
      open={open}
      onClose={onClose}
      title="What Aisylum Protects — And What It Doesn't"
      subtitle="Honest security boundaries. No exaggerated privacy claims."
      size="xl"
    >
      <div className="space-y-5">
        <div className="p-3.5 rounded-xl bg-[var(--cloud-amber-bg)]/50 border border-[var(--cloud-amber)]/40 text-sm text-foreground flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[var(--cloud-amber)] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Important:</strong> A false sense of security can cause real
            harm. Review these limits before deciding whether to use On-Device
            mode or Masked Cloud mode.
          </p>
        </div>

        {/* Responsive Matrix Cards */}
        <div className="space-y-3">
          {PROTECTION_ROWS.map((row) => (
            <div
              key={row.risk}
              className="rounded-xl border border-border bg-card p-4 space-y-2.5"
            >
              <h3 className="text-sm font-bold text-foreground">{row.risk}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed">
                <div className="p-2.5 rounded-lg bg-[var(--local-teal-bg)]/40 border border-[var(--local-teal)]/20 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[var(--local-teal)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[var(--local-teal)] block mb-0.5">
                      What Aisylum does
                    </span>
                    <span className="text-foreground">{row.protects}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-secondary/70 border border-border flex items-start gap-2">
                  <ShieldOff className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-muted-foreground block mb-0.5">
                      What it cannot do
                    </span>
                    <span className="text-foreground">{row.limits}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Camera Roll & API Tier Transparency */}
        <div className="p-4 rounded-xl border border-border bg-secondary/40 text-xs text-muted-foreground space-y-2 leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <Camera className="w-4 h-4 text-[var(--local-teal)]" />
            <span>Cloud AI Tier & Data-Use Terms</span>
          </div>
          <p>
            When Masked Cloud fallback runs via Firebase AI Logic (Gemini
            Developer API), data-use terms depend on the project’s API billing
            tier (paid tiers do not use prompts to train models; free tiers may
            be subject to Google’s product improvement terms). That is why
            Aisylum strips your name, case number, address, phone, and DOB{" "}
            <strong>before</strong> any cloud request leaves your browser.
          </p>
          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[var(--local-teal)] hover:underline"
          >
            <span>Read Gemini API Data Terms</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </AdaptiveModal>
  );
}

