import { runHybridInference } from "./firebase";
import { useLedgerStore } from "./ledger";
import { extractJsonString } from "./cleanJSON";
import {
  applyRedactionItems,
  assignPlaceholders,
  extractRegexRedactions,
  getCategoryLabel,
  addCustomRedaction,
  rehydrateText,
  type RedactionCategory,
  type RedactionItem,
} from "./redact-core";

export {
  applyRedactionItems,
  extractRegexRedactions,
  getCategoryLabel,
  addCustomRedaction,
  rehydrateText,
  type RedactionCategory,
  type RedactionItem,
};

export interface RedactionResult {
  originalText: string;
  maskedText: string;
  items: RedactionItem[];
  usedNanoPass: boolean;
}

/**
 * Full Step-2 Redaction Pass:
 * 1. Always runs local regex rules first.
 * 2. If local Gemini Nano is available (`only-on-device`), runs a structured-output NER pass
 *    to catch additional names and addresses without sending a single byte to the cloud.
 */
export async function maskPersonalDetails(
  originalText: string,
  allowOnDeviceAI = true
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
  if (allowOnDeviceAI) {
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

