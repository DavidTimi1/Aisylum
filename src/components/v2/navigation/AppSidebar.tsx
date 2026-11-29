import {
  FileText,
  Plus,
  Trash2,
  ShieldCheck,
  Settings,
  CheckCircle2,
  EyeOff,
  FileUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DeskDocument } from "@/stores/documentDeskStore";

export type AppPage = "desk" | "ledger" | "settings";

interface AppSidebarProps {
  documents: DeskDocument[];
  activeDocId: string | null;
  activePage: AppPage;
  ledgerCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNewDocument: () => void;
  onSelectDocument: (id: string) => void;
  onDeleteDocument: (id: string) => void;
  onNavigate: (page: AppPage) => void;
  onQuickWipe: () => void;
}

function getStepMeta(step: DeskDocument["step"]) {
  if (step === 3) {
    return { label: "Analyzed", icon: CheckCircle2, tone: "text-[var(--local-teal)]" };
  }
  if (step === 2) {
    return { label: "Masked", icon: EyeOff, tone: "text-[var(--cloud-amber)]" };
  }
  return { label: "Draft", icon: FileUp, tone: "text-muted-foreground" };
}

function SidebarContent({
  documents,
  activeDocId,
  activePage,
  ledgerCount,
  onNewDocument,
  onSelectDocument,
  onDeleteDocument,
  onNavigate,
  onQuickWipe,
  onCloseMobile,
}: Omit<AppSidebarProps, "mobileOpen">) {
  return (
    <div className="h-full flex flex-col bg-card border-e border-border select-none">
      {/* Brand Header */}
      <div className="px-4 h-16 border-b border-border flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate("desk");
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 cursor-pointer group"
        >
          <img
            src="/logo.png"
            alt="Aisylum"
            className="w-8 h-8 rounded-lg object-contain shrink-0"
          />
          <div className="text-start">
            <span className="block font-bold text-base leading-none text-foreground tracking-tight">
              Aisylum
            </span>
            <span className="block text-[11px] text-muted-foreground mt-0.5">
              Document Reader
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-muted-foreground hover:bg-secondary cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary New Document Button */}
      <div className="p-3.5 shrink-0">
        <Button
          type="button"
          onClick={() => {
            onNewDocument();
            onCloseMobile();
          }}
          className="w-full justify-center gap-2 font-semibold bg-foreground text-background hover:bg-foreground/90"
        >
          <Plus className="w-4 h-4" />
          <span>New Document</span>
        </Button>
      </div>

      {/* Recent Documents List */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
        <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
          <span>Recent Documents</span>
          <span className="font-mono">{documents.length}</span>
        </div>

        {documents.length === 0 ? (
          <div className="mx-1 p-4 rounded-xl border border-dashed border-border text-center space-y-1">
            <FileText className="w-5 h-5 mx-auto text-muted-foreground/60" />
            <p className="text-xs text-muted-foreground">
              No active documents yet
            </p>
          </div>
        ) : (
          documents.map((doc) => {
            const isSelected = activePage === "desk" && activeDocId === doc.id;
            const meta = getStepMeta(doc.step);
            const StepIcon = meta.icon;
            const deadlineCount = doc.analysis?.deadlines.length || 0;

            return (
              <div
                key={doc.id}
                onClick={() => {
                  onSelectDocument(doc.id);
                  onNavigate("desk");
                  onCloseMobile();
                }}
                className={`group state-transition p-2.5 rounded-xl cursor-pointer flex items-start justify-between gap-2 border ${
                  isSelected
                    ? "bg-secondary border-border shadow-2xs"
                    : "bg-transparent border-transparent hover:bg-secondary/60"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-semibold text-foreground truncate">
                    {doc.title}
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className={`inline-flex items-center gap-1 font-medium ${meta.tone}`}>
                      <StepIcon className="w-3 h-3 shrink-0" />
                      <span>{meta.label}</span>
                    </span>
                    {deadlineCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded bg-background border border-border text-muted-foreground font-mono">
                        {deadlineCount} due
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteDocument(doc.id);
                  }}
                  aria-label={`Remove ${doc.title}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md text-muted-foreground hover:text-[var(--danger-red)] hover:bg-background state-transition cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom App Navigation & Quick Wipe */}
      <div className="p-3 border-t border-border space-y-1 shrink-0 bg-card">
        <button
          type="button"
          onClick={() => {
            onNavigate("ledger");
            onCloseMobile();
          }}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium cursor-pointer state-transition ${
            activePage === "ledger"
              ? "bg-secondary text-foreground font-semibold"
              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4" />
            <span>Privacy Log</span>
          </span>
          <span className="text-xs font-mono px-1.5 py-0.2 rounded bg-background border border-border">
            {ledgerCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onNavigate("settings");
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer state-transition ${
            activePage === "settings"
              ? "bg-secondary text-foreground font-semibold"
              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onQuickWipe();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold text-[var(--danger-red)] hover:bg-[var(--danger-red-bg)]/60 cursor-pointer state-transition"
        >
          <Trash2 className="w-4 h-4" />
          <span>Wipe Session</span>
        </button>
      </div>
    </div>
  );
}

export function AppSidebar(props: AppSidebarProps) {
  return (
    <>
      {/* Persistent Desktop Sidebar (lg+) */}
      <aside className="hidden lg:block w-[264px] shrink-0 h-dvh sticky top-0">
        <SidebarContent {...props} />
      </aside>

      {/* Slide-over Mobile / Tablet Drawer (<lg) */}
      {props.mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Recent documents menu"
          onClick={props.onCloseMobile}
          className="animate-modal-backdrop lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[280px] max-w-[85vw] h-full shadow-2xl"
          >
            <SidebarContent {...props} />
          </div>
        </div>
      )}
    </>
  );
}

