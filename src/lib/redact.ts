import { runHybridInference } from "./firebase";
import { useLedgerStore } from "./ledger";
import { extractJsonString } from "./cleanJSON";

export type RedactionCategory =
  | "NAME"
  | "CASE_ID"
  | "DOB"
  | "ADDRESS"
  | "PHONE"
  | "EMAIL"
  | "CUSTOM";

export interface RedactionItem {
  id: string;
  placeholder: string; // e.g., "[NAME_1]", "[CASE_ID_1]"
  original: string;
  category: RedactionCategory;
  source: "regex" | "nano" | "user";
  enabled: boolean;
}

export interface RedactionResult {
  originalText: string;
  maskedText: string;
  items: RedactionItem[];
  usedNanoPass: boolean;
}

const CATEGORY_LABELS: Record<RedactionCategory, string> = {
  NAME: "Full Name",
  CASE_ID: "Case / ID Number",
  DOB: "Date of Birth",
  ADDRESS: "Street Address",
  PHONE: "Phone Number",
  EMAIL: "Email Address",
  CUSTOM: "User Masked Detail",
};

export function getCategoryLabel(cat: RedactionCategory): string {
  return CATEGORY_LABELS[cat] || "Personal Detail";
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Recomputes maskedText from originalText given the current list of RedactionItems.
 * Longer original strings are replaced first so partial overlaps don't corrupt tokens.
 */
export function applyRedactionItems(
  originalText: string,
  items: RedactionItem[]
): string {
  let result = originalText;
  const active = items
    .filter((i) => i.enabled && i.original.trim().length > 1)
    .sort((a, b) => b.original.length - a.original.length);

  for (const item of active) {
    const pattern = new RegExp(escapeRegExp(item.original), "gi");
    result = result.replace(pattern, item.placeholder);
  }
  return result;
}

/**
 * Deterministic local regex pass for emails, phones, case/alien/file IDs, context-aware DOBs,
 * salutations/recipient names, and street addresses.
 * Context-aware DOB matching ensures procedural deadlines (e.g., "December 14, 2026") are NEVER masked.
 */
export function extractRegexRedactions(text: string): RedactionItem[] {
  const found: Array<{
    original: string;
    category: RedactionCategory;
    source: "regex";
  }> = [];

  const addCandidate = (original: string, category: RedactionCategory) => {
    const cleaned = original.trim().replace(/[.,;:]+$/, "");
    if (cleaned.length < 3) return;
    if (
      found.some(
        (f) => f.original.toLowerCase() === cleaned.toLowerCase()
      )
    ) {
      return;
    }
    found.push({ original: cleaned, category, source: "regex" });
  };

  // 1. Emails
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  for (const m of text.matchAll(emailRegex)) {
    addCandidate(m[0], "EMAIL");
  }

  // 2. Case / Alien / Application / Reference IDs (e.g. A-094-882-310, AZ-2026-88412-B, BAMF-7741-992, CAF-992014-X, etc.)
  const caseIdPatterns = [
    /\bA-\d{3}-\d{3}-\d{3}\b/g,
    /\b[A-Z]{2,5}-\d{4}-\d{4,8}(?:-[A-Z0-9]{1,4})?\b/g,
    /\b(?:Case|File|Reference|Ref|Alien|Application|Dossier|Aktenzeichen|Az\.|N°\s*Dossier|Allocataire)\s*(?:No\.?|Number|#|:)?\s*([A-Z0-9][A-Z0-9-/]{5,22})\b/gi,
  ];
  for (const pat of caseIdPatterns) {
    for (const m of text.matchAll(pat)) {
      addCandidate(m[1] || m[0], "CASE_ID");
    }
  }

  // 3. Context-aware Dates of Birth (ONLY when preceded by DOB / Born / Geburtsdatum / Né(e) le, OR year < 2010)
  const dobContextRegex =
    /(?:DOB|Date of Birth|Born|Geburtsdatum|Geboren am|Né\(e\) le|Date de naissance|Fecha de nacimiento)\s*[:.-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+[A-Za-zäöüéû]+\s+\d{4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2})/gi;
  for (const m of text.matchAll(dobContextRegex)) {
    if (m[1]) addCandidate(m[1], "DOB");
  }

  // Standalone dates with birth years (1930-2012) so deadline years (2025-2030) are never touched
  const historicalDateRegex =
    /\b(\d{1,2}[./-]\d{1,2}[./-](?:19[3-9]\d|200\d|201[0-2])|(?:19[3-9]\d|200\d|201[0-2])-\d{2}-\d{2})\b/g;
  for (const m of text.matchAll(historicalDateRegex)) {
    addCandidate(m[1], "DOB");
  }

  // 4. Phone numbers (international +XX or structured XXX-XXX-XXXX, avoiding dates/IDs)
  const phoneRegex =
    /(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\+\d{2,3}[\s.-]\d{2,4}[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g;
  for (const m of text.matchAll(phoneRegex)) {
    addCandidate(m[0], "PHONE");
  }

  // 5. Recipient / Applicant Names from common letter headers & salutations
  const namePatterns = [
    /(?:Applicant|Recipient|Claimant|Name|Beneficiary|Antragsteller(?:in)?|Destinataire|Titular)\s*:\s*([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ-]+){1,3})/g,
    /(?:Dear|Sehr geehrte(?:r)?\s+(?:Frau|Herr)?|Madame,\s*Monsieur|Chère|Cher|Estimado(?:a)?)\s+([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ-]+){1,3})/g,
  ];
  for (const pat of namePatterns) {
    for (const m of text.matchAll(pat)) {
      if (m[1]) {
        const candidate = m[1]
          .replace(/^(Mr|Mrs|Ms|Mx|Dr|Herr|Frau|Monsieur|Madame)\.?\s+/i, "")
          .trim();
        addCandidate(candidate, "NAME");
      }
    }
  }

  // 6. Street Addresses (labeled or common street + number patterns)
  const addressPatterns = [
    /(?:Address|Residence|Anschrift|Adresse|Domicilio)\s*:\s*([^\n]{8,65})/gi,
    /\b(\d{1,5}\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ.]+\s+(?:Street|St\.|Avenue|Ave\.|Road|Rd\.|Boulevard|Blvd\.|Lane|Ln\.|Drive|Dr\.|Way|Court|Ct\.)(?:,?\s*(?:Apt\.?|Unit|#)\s*[A-Z0-9-]+)?)/g,
    /\b([A-ZÄÖÜ][a-zäöüß]+(?:straße|str\.|weg|platz|allee)\s+\d{1,4}[a-zA-Z]?(?:,\s*\d{5}\s+[A-ZÄÖÜ][a-zäöüß]+)?)/g,
  ];
  for (const pat of addressPatterns) {
    for (const m of text.matchAll(pat)) {
      if (m[1]) addCandidate(m[1], "ADDRESS");
    }
  }

  return assignPlaceholders(found);
}

function assignPlaceholders(
  rawItems: Array<{
    original: string;
    category: RedactionCategory;
    source: "regex" | "nano" | "user";
  }>
): RedactionItem[] {
  const counts: Record<RedactionCategory, number> = {
    NAME: 0,
    CASE_ID: 0,
    DOB: 0,
    ADDRESS: 0,
    PHONE: 0,
    EMAIL: 0,
    CUSTOM: 0,
  };

  return rawItems.map((item, idx) => {
    counts[item.category] += 1;
    const num = counts[item.category];
    return {
      id: `redact_${idx}_${Date.now()}`,
      placeholder: `[${item.category}_${num}]`,
      original: item.original,
      category: item.category,
      source: item.source,
      enabled: true,
    };
  });
}

/**
 * Full Step-2 Redaction Pass:
 * 1. Always runs local regex rules first.
 * 2. If local Gemini Nano is available (`only-on-device`), runs a structured-output NER pass
 *    to catch additional names and addresses without sending a single byte to the cloud.
 */
export async function maskPersonalDetails(
  originalText: string
): Promise<RedactionResult> {
  const startTime = performance.now();
  const regexItems = extractRegexRedactions(originalText);
  let allRaw: Array<{
    original: string;
    category: RedactionCategory;
    source: "regex" | "nano" | "user";
  }> = regexItems.map((r) => ({
    original: r.original,
    category: r.category,
    source: r.source,
  }));

  let usedNanoPass = false;

  // Attempt optional on-device Nano structured NER pass (ONLY_ON_DEVICE — never touches cloud)
  try {
    const nerSchema = {
      type: "object",
      properties: {
        names: { type: "array", items: { type: "string" } },
        addresses: { type: "array", items: { type: "string" } },
        caseIds: { type: "array", items: { type: "string" } },
      },
      required: ["names", "addresses", "caseIds"],
    };

    const nerPrompt = `Extract only the recipient's personal names, residential street addresses, and personal case/ID numbers from this letter. Do NOT include agency names, officer names if generic, or deadline dates.\n\nLetter:\n${originalText.slice(0, 3000)}`;

    const nanoResult = await runHybridInference({
      mode: "only-on-device",
      prompt: nerPrompt,
      systemInstruction:
        "You are a local PII detector. Output only valid JSON with arrays: names, addresses, caseIds.",
      responseJsonSchema: nerSchema,
    });

    const jsonStr = extractJsonString(nanoResult.text);
    if (jsonStr) {
      const parsed = JSON.parse(jsonStr) as {
        names?: string[];
        addresses?: string[];
        caseIds?: string[];
      };

      const mergeEntity = (val: string, category: RedactionCategory) => {
        const cleaned = val.trim();
        if (cleaned.length < 3 || !originalText.includes(cleaned)) return;
        if (
          !allRaw.some(
            (existing) =>
              existing.original.toLowerCase() === cleaned.toLowerCase()
          )
        ) {
          allRaw = [...allRaw, { original: cleaned, category, source: "nano" }];
        }
      };

      parsed.names?.forEach((n) => mergeEntity(n, "NAME"));
      parsed.addresses?.forEach((a) => mergeEntity(a, "ADDRESS"));
      parsed.caseIds?.forEach((c) => mergeEntity(c, "CASE_ID"));
      usedNanoPass = true;
    }
  } catch {
    // Expected on devices without Gemini Nano — regex + interactive Tap-to-Mask handles it locally
    usedNanoPass = false;
  }

  const finalItems = assignPlaceholders(allRaw);
  const maskedText = applyRedactionItems(originalText, finalItems);
  const durationMs = Math.round(performance.now() - startTime);

  useLedgerStore.getState().addEntry({
    step: "Mask personal details (PII Redaction)",
    policyMode: usedNanoPass ? "only-on-device" : "local-deterministic",
    inferenceSource: usedNanoPass ? "ON_DEVICE" : "LOCAL_RULE",
    modelName: usedNanoPass
      ? "Local Regex + Gemini Nano (only-on-device)"
      : "Local Deterministic Regex Engine",
    payloadSent: "[Processed 100% locally in browser memory — 0 bytes transmitted]",
    bytesSentToCloud: 0,
    durationMs,
    redactedCount: finalItems.filter((i) => i.enabled).length,
    note: usedNanoPass
      ? "Enhanced with on-device Gemini Nano entity recognition."
      : "Local regex rules applied. Use Tap-to-Mask on Screen 2 to mask any additional names or addresses.",
  });

  return {
    originalText,
    maskedText,
    items: finalItems,
    usedNanoPass,
  };
}

/**
 * Adds a user-specified word or phrase to the redaction list and recomputes placeholders.
 */
export function addCustomRedaction(
  originalText: string,
  currentItems: RedactionItem[],
  termToMask: string,
  category: RedactionCategory = "CUSTOM"
): { items: RedactionItem[]; maskedText: string } {
  const cleaned = termToMask.trim();
  if (!cleaned) {
    return {
      items: currentItems,
      maskedText: applyRedactionItems(originalText, currentItems),
    };
  }

  const existingIdx = currentItems.findIndex(
    (i) => i.original.toLowerCase() === cleaned.toLowerCase()
  );

  let nextItems: RedactionItem[];
  if (existingIdx >= 0) {
    nextItems = currentItems.map((item, idx) =>
      idx === existingIdx ? { ...item, enabled: true } : item
    );
  } else {
    const categoryCount =
      currentItems.filter((i) => i.category === category).length + 1;
    const newItem: RedactionItem = {
      id: `redact_user_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      placeholder: `[${category}_${categoryCount}]`,
      original: cleaned,
      category,
      source: "user",
      enabled: true,
    };
    nextItems = [...currentItems, newItem];
  }

  return {
    items: nextItems,
    maskedText: applyRedactionItems(originalText, nextItems),
  };
}

/**
 * Replaces placeholders like `[NAME_1]`, `[CASE_ID_1]` with their real values 100% locally on the device.
 */
export function rehydrateText(
  textWithPlaceholders: string,
  items: RedactionItem[]
): string {
  if (!textWithPlaceholders) return "";
  let rehydrated = textWithPlaceholders;
  for (const item of items) {
    if (!item.enabled) continue;
    const pattern = new RegExp(escapeRegExp(item.placeholder), "gi");
    rehydrated = rehydrated.replace(pattern, item.original);
  }
  return rehydrated;
}

