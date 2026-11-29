import { useState } from "react";
import { Lock, Unlock, Trash2, AlertTriangle, ShieldCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  clearEncryptedVault,
  hasEncryptedVault,
  saveToEncryptedVault,
  unlockEncryptedVault,
  wipeAllDeviceData,
} from "@/lib/vault";
import { toast } from "sonner";

export interface VaultSnapshot {
  sourceLabel: string;
  originalText: string;
  maskedText: string;
  targetLanguageCode: string;
  savedAt: number;
}

interface VaultControlCardProps {
  currentSnapshot: VaultSnapshot | null;
  onRestoreSnapshot: (snapshot: VaultSnapshot) => void;
  onWipeComplete: () => void;
}

export function VaultControlCard({
  currentSnapshot,
  onRestoreSnapshot,
  onWipeComplete,
}: VaultControlCardProps) {
  const [savePasscode, setSavePasscode] = useState("");
  const [unlockPasscode, setUnlockPasscode] = useState("");
  const [vaultExists, setVaultExists] = useState(hasEncryptedVault);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [confirmDeleteSaved, setConfirmDeleteSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSnapshot) {
      toast.error("Open a document on the Desk first before saving it.");
      return;
    }
    if (savePasscode.length < 4) {
      toast.error("PIN must be at least 4 characters.");
      return;
    }
    try {
      await saveToEncryptedVault(savePasscode, currentSnapshot);
      setVaultExists(true);
      setSavePasscode("");
      toast.success(
        `"${currentSnapshot.sourceLabel}" saved and encrypted on this device.`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save document.");
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockPasscode.length < 4) {
      toast.error("PIN must be at least 4 characters.");
      return;
    }
    try {
      const restored = await unlockEncryptedVault<VaultSnapshot>(unlockPasscode);
      setUnlockPasscode("");
      onRestoreSnapshot(restored);
      toast.success(`Restored "${restored.sourceLabel}" to your Desk.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Incorrect PIN.");
    }
  };

  const handleDeleteSaved = () => {
    clearEncryptedVault();
    setVaultExists(false);
    setConfirmDeleteSaved(false);
    toast.success("Saved document deleted from this device.");
  };

  const handleWipe = async () => {
    await wipeAllDeviceData();
    setVaultExists(false);
    setConfirmWipe(false);
    onWipeComplete();
    toast.success("All device data and session memory erased.");
  };

  return (
    <div className="space-y-5">
      {/* Saved Document & PIN Protection */}
      <section className="paper-sheet p-5 rounded-2xl border border-border space-y-4">
        <div>
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Lock className="w-4 h-4 text-[var(--local-teal)]" />
            <span>Saved Document & PIN</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Choose whether documents disappear when you close this tab, or stay
            saved locally behind a PIN.
          </p>
        </div>

        {/* Current Device Storage Status */}
        <div
          className={`p-3.5 rounded-xl border flex items-start gap-3 ${
            vaultExists
              ? "border-[var(--local-teal)]/30 bg-[var(--local-teal-bg)]/20"
              : "border-border bg-secondary/40"
          }`}
        >
          {vaultExists ? (
            <ShieldCheck className="w-5 h-5 text-[var(--local-teal)] shrink-0 mt-0.5" />
          ) : (
            <Clock className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-foreground">
              {vaultExists
                ? "Document saved on this device (PIN encrypted)"
                : "Temporary session only"}
            </div>
            <p className="text-muted-foreground">
              {vaultExists
                ? "Your document is saved in browser storage encrypted with AES-256. Enter your PIN below to reopen it."
                : "Nothing is stored on this device. When you close or refresh this tab, all text disappears immediately."}
            </p>
          </div>
        </div>

        {/* Reopen Saved Document Form (if a saved document exists) */}
        {vaultExists && (
          <form
            onSubmit={handleUnlock}
            className="p-3.5 rounded-xl border border-border bg-card space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-foreground">
                Reopen Saved Document
              </span>
              {!confirmDeleteSaved ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSaved(true)}
                  className="text-[11px] font-semibold text-[var(--danger-red)] hover:underline cursor-pointer"
                >
                  Delete saved file
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDeleteSaved}
                    className="text-[11px] font-bold text-[var(--danger-red)] hover:underline cursor-pointer"
                  >
                    Confirm delete
                  </button>
                  <span className="text-muted-foreground text-[10px]">·</span>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSaved(false)}
                    className="text-[11px] text-muted-foreground hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={unlockPasscode}
                onChange={(e) => setUnlockPasscode(e.target.value)}
                placeholder="Enter your PIN..."
                className="flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground"
              />
              <Button
                type="submit"
                size="sm"
                disabled={unlockPasscode.length < 4}
                className="bg-foreground text-background shrink-0"
              >
                <Unlock className="w-3.5 h-3.5 me-1.5" />
                Reopen on Desk
              </Button>
            </div>
          </form>
        )}

        {/* Save Current Document Form (if an active document is open) */}
        {currentSnapshot && (
          <form
            onSubmit={handleSave}
            className="p-3.5 rounded-xl border border-border bg-card space-y-2.5"
          >
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-foreground">
                Save Current Document to Device
              </div>
              <p className="text-[11px] text-muted-foreground">
                Saves &ldquo;{currentSnapshot.sourceLabel}&rdquo; encrypted with
                your PIN so you can resume later without rescanning.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                value={savePasscode}
                onChange={(e) => setSavePasscode(e.target.value)}
                placeholder="Create a PIN (min 4 chars)..."
                className="flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground"
              />
              <Button
                type="submit"
                size="sm"
                disabled={savePasscode.length < 4}
                className="bg-[var(--local-teal)] hover:bg-[var(--local-teal)]/90 text-white shrink-0"
              >
                <Lock className="w-3.5 h-3.5 me-1.5" />
                Save with PIN
              </Button>
            </div>
          </form>
        )}

        {!currentSnapshot && !vaultExists && (
          <p className="text-xs text-muted-foreground italic">
            To save a document with a PIN, open or scan a document on your Desk
            first.
          </p>
        )}
      </section>

      {/* Emergency Wipe */}
      <section className="paper-sheet p-5 rounded-2xl border-2 border-[var(--danger-red)]/40 bg-[var(--danger-red-bg)]/20 space-y-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[var(--danger-red)] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-foreground">
              Emergency Wipe
            </h3>
            <p className="text-xs text-muted-foreground">
              Instantly erases all open documents, saved encrypted files, and
              privacy logs from this browser.
            </p>
          </div>
        </div>

        {!confirmWipe ? (
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={() => setConfirmWipe(true)}
            className="bg-[var(--danger-red)] hover:bg-[var(--danger-red)]/90 text-white font-bold"
          >
            <Trash2 className="w-3.5 h-3.5 me-1.5" />
            Wipe All Local Data
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleWipe}
              className="bg-[var(--danger-red)] hover:bg-[var(--danger-red)]/90 text-white font-bold"
            >
              Confirm Wipe Now
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConfirmWipe(false)}
            >
              Cancel
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
