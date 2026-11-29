import { RouteFlowDiagram } from "@/components/v2/visuals/StepIllustrations";
import { StatusBadge } from "@/components/v2/visuals/StatusBadge";
import { ShieldCheck, CloudCog } from "lucide-react";

interface ConsentRouteBannerProps {
  isLocal: boolean;
  languageNativeName: string;
}

/**
 * Pure visual route diagram showing whether the next step stays 100% on-device
 * or sends only redacted placeholders to Firebase AI Logic.
 */
export function ConsentRouteBanner({
  isLocal,
  languageNativeName,
}: ConsentRouteBannerProps) {
  return (
    <div
      className={`rounded-2xl border-2 bg-card p-4 space-y-3 ${
        isLocal
          ? "border-[var(--local-teal)]/40"
          : "border-[var(--cloud-amber)]/40"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Next Step Route
        </span>
        <StatusBadge
          tone={isLocal ? "local" : "cloud"}
          icon={
            isLocal ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <CloudCog className="w-3.5 h-3.5" />
            )
          }
          label={isLocal ? "0 Bytes Leave" : "Masked Cloud"}
        />
      </div>

      <RouteFlowDiagram isLocal={isLocal} className="w-full h-14" />

      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border">
        <span>Output Language</span>
        <span className="font-bold text-foreground">{languageNativeName}</span>
      </div>
    </div>
  );
}

