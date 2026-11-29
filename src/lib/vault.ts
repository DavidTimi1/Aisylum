/**
 * Threat-model features:
 * - WebCrypto (PBKDF2 + AES-GCM 256-bit) encrypted local storage for saving letters with a passcode.
 * - One-tap wipe (`wipeAllData`) that destroys IndexedDB databases, localStorage, sessionStorage, and in-memory state.
 */

const VAULT_STORAGE_KEY = "aisylum_encrypted_vault_v2";

interface EncryptedVaultPayload {
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  savedAt: number;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(
  passcode: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(passcode),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as BufferSource,
      iterations: 120000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function hasEncryptedVault(): boolean {
  try {
    return Boolean(localStorage.getItem(VAULT_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function saveToEncryptedVault<T>(
  passcode: string,
  data: T
): Promise<void> {
  if (!passcode || passcode.length < 4) {
    throw new Error("Passcode must be at least 4 characters.");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passcode, salt);

  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as unknown as BufferSource },
    key,
    encoded
  );

  const payload: EncryptedVaultPayload = {
    saltBase64: bytesToBase64(salt),
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(ciphertextBuffer)),
    savedAt: Date.now(),
  };

  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(payload));
}

export async function unlockEncryptedVault<T>(passcode: string): Promise<T> {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) {
    throw new Error("No encrypted vault found on this device.");
  }

  const payload = JSON.parse(raw) as EncryptedVaultPayload;
  const salt = base64ToBytes(payload.saltBase64);
  const iv = base64ToBytes(payload.ivBase64);
  const ciphertext = base64ToBytes(payload.ciphertextBase64);

  try {
    const key = await deriveKey(passcode, salt);
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      key,
      ciphertext as unknown as BufferSource
    );
    const jsonStr = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(jsonStr) as T;
  } catch {
    throw new Error("Incorrect passcode. Could not decrypt vault.");
  }
}

export function clearEncryptedVault(): void {
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * One-tap emergency wipe: clears localStorage, sessionStorage, and deletes IndexedDB stores.
 */
export async function wipeAllDeviceData(): Promise<void> {
  try {
    localStorage.clear();
  } catch {
    // ignore
  }

  try {
    sessionStorage.clear();
  } catch {
    // ignore
  }

  if (typeof indexedDB !== "undefined") {
    const dbNames = ["Aisylum DB", "TrustNavigatorDB"];
    if (typeof indexedDB.databases === "function") {
      try {
        const dbs = await indexedDB.databases();
        for (const db of dbs) {
          if (db.name && !dbNames.includes(db.name)) {
            dbNames.push(db.name);
          }
        }
      } catch {
        // ignore
      }
    }

    await Promise.all(
      dbNames.map(
        (name) =>
          new Promise<void>((resolve) => {
            try {
              const req = indexedDB.deleteDatabase(name);
              req.onsuccess = () => resolve();
              req.onerror = () => resolve();
              req.onblocked = () => resolve();
            } catch {
              resolve();
            }
          })
      )
    );
  }
}

