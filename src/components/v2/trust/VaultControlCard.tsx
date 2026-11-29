import { useState } from "react";
import { Lock, Unlock, Trash2, AlertTriangle } from "lucide-react";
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
  const [passcode, setPasscode] = useState("");
  const [vaultExists, setVaultExists] = useState(hasEncryptedVault);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSnapshot) {
      toast.error("Load a letter first before saving to the vault.");
      return;
    }
    try {
      await saveToEncryptedVault(passcode, currentSnapshot);
      setVaultExists(true);
      setPasscode("");
      toast.success("Encrypted with AES-GCM 256-bit and saved locally.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save vault.");
    }
  };

  const handleUnlock = async () => {
    try {
      const restored = await unlockEncryptedVault<VaultSnapshot>(passcode);
      setPasscode("");
      onRestoreSnapshot(restored);
      toast.success(`Unlocked "${restored.sourceLabel}".`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Incorrect passcode.");
    }
  };

  const handleWipe = async () => {
    await wipeAllDeviceData();
    setVaultExists(false);
    setConfirmWipe(false);
    onWipeComplete();
  };

  return (
    <div className="space-y-5">
      {/* WebCrypto Passcode Vault */}
      <div className="p-4 sm:p-5 rounded-xl border border-border bg-card space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Lock className="w-4 h-4 text-[var(--local-teal)]" />
            <span>Encrypted Device Vault (AES-GCM 256-bit)</span>
          </h3>
          {vaultExists && (
            <button
              type="button"
              onClick={() => {
                clearEncryptedVault();
                setVaultExists(false);
                toast.success("Encrypted vault cleared.");
              }}
              className="text-xs font-semibold text-[var(--danger-red)] hover:underline cursor-pointer"
            >
              Delete Vault
            </button>
          )}
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Letters stay in temporary memory by default. Set a passcode to save
          encrypted locally on this device.
        </p>

        <form onSubmit={handleSave} className="flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Passcode (min 4 characters)..."
            className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />

          {currentSnapshot && (
            <Button
              type="submit"
              size="sm"
              disabled={passcode.length < 4}
              className="bg-[var(--local-teal)] hover:bg-[var(--local-teal)]/90 text-white"
            >
              <Lock className="w-3.5 h-3.5 me-1.5" />
              Encrypt & Save
            </Button>
          )}

          {vaultExists && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={passcode.length < 4}
              onClick={handleUnlock}
            >
              <Unlock className="w-3.5 h-3.5 me-1.5" />
              Unlock
            </Button>
          )}
        </form>
      </div>

      {/* Emergency Wipe */}
      <div className="p-4 sm:p-5 rounded-xl border-2 border-[var(--danger-red)]/40 bg-[var(--danger-red-bg)]/20 space-y-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[var(--danger-red)] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-foreground">
              One-Tap Emergency Wipe
            </h3>
            <p className="text-xs text-muted-foreground">
              Immediately clears active letter, ledger, encrypted vault, and
              browser storage. (Does not erase OS browser history.)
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
      </div>
    </div>
  );
}

