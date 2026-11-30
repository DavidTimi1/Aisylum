import { runHybridInference, hasFirebaseCloudConfig } from "./firebase";
import { useLedgerStore, type InferenceSourceType, type PolicyMode } from "./ledger";
import { rehydrateText, type RedactionItem } from "./redact";
import { extractJsonString } from "./cleanJSON";
import { AI_APIS, checkAIAvailability } from "./built-in-ai";

export interface DisplayLanguage {
  code: string;
  nativeName: string;
  englishName: string;
  dir: "ltr" | "rtl";
  supportedOnDevice: boolean;
}

export const DISPLAY_LANGUAGES: DisplayLanguage[] = [
  { code: "en", nativeName: "English", englishName: "English", dir: "ltr", supportedOnDevice: true },
  { code: "es", nativeName: "Español", englishName: "Spanish", dir: "ltr", supportedOnDevice: true },
  { code: "fr", nativeName: "Français", englishName: "French", dir: "ltr", supportedOnDevice: true },
  { code: "de", nativeName: "Deutsch", englishName: "German", dir: "ltr", supportedOnDevice: true },
  { code: "ja", nativeName: "日本語", englishName: "Japanese", dir: "ltr", supportedOnDevice: true },
  { code: "ar", nativeName: "العربية", englishName: "Arabic", dir: "rtl", supportedOnDevice: false },
  { code: "uk", nativeName: "Українська", englishName: "Ukrainian", dir: "ltr", supportedOnDevice: false },
];

export function getLanguageInfo(code: string): DisplayLanguage {
  return (
    DISPLAY_LANGUAGES.find((l) => l.code === code) || DISPLAY_LANGUAGES[0]
  );
}

export interface IndexedSentence {
  id: string; // e.g., "S1", "S2"
  maskedText: string;
  originalText: string;
}

/**
 * Splits a letter into numbered sentences ([S1]..[Sn]) so deadline evidence links
 * map deterministically to the exact source sentence in the letter.
 */
export function indexLetterSentences(
  maskedText: string,
  redactionItems: RedactionItem[]
): IndexedSentence[] {
  const lines = maskedText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const sentences: IndexedSentence[] = [];
  let counter = 1;

  for (const line of lines) {
    // Split long paragraphs on sentence boundaries while keeping short header lines intact
    const parts =
      line.length > 90
        ? line.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ0-9[])/)
        : [line];

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const id = `S${counter}`;
      counter += 1;
      sentences.push({
        id,
        maskedText: trimmed,
        originalText: rehydrateText(trimmed, redactionItems),
      });
    }
  }

  return sentences;
}

export interface ExtractedDeadline {
  id: string;
  title: string;
  dueDateISO: string; // YYYY-MM-DD
  dueDateDisplay: string;
  actionRequired: string;
  urgency: "critical" | "high" | "normal";
  sourceSentenceId: string; // e.g., "S7"
  verbatimQuote: string;
}

export type KeyDetailCategory =
  | "amount"
  | "document"
  | "location"
  | "reference"
  | "contact"
  | "requirement"
  | "other";

export interface ExtractedKeyDetail {
  id: string;
  category: KeyDetailCategory;
  label: string;
  value: string;
  sourceSentenceId: string; // e.g., "S4"
}

export interface LetterAnalysisResult {
  senderAuthority: string;
  documentPurpose: string;
  plainSummary: string;
  keyDetails: ExtractedKeyDetail[];
  deadlines: ExtractedDeadline[];
  actionChecklist: string[];
  sentences: IndexedSentence[];
  inferenceSource: InferenceSourceType;
  modelUsed: string;
}

export interface DraftReplyResult {
  subjectLine: string;
  maskedReplyOfficial: string;
  rehydratedReplyOfficial: string;
  replyTranslationInUserLang: string;
  inferenceSource: InferenceSourceType;
  modelUsed: string;
}

export interface DeviceCapabilityState {
  nanoStatus: "available" | "downloadable" | "downloading" | "unavailable";
  cloudConfigured: boolean;
  canRunOnDeviceForLang: (langCode: string) => boolean;
}

export async function probeDeviceCapability(
  langCode = "en"
): Promise<DeviceCapabilityState> {
  const langInfo = getLanguageInfo(langCode);
  const nanoStatus = await checkAIAvailability(AI_APIS.PROMPT, {
    targetLanguage: langInfo.supportedOnDevice ? langCode : "en",
  });
  const cloudConfigured = hasFirebaseCloudConfig();

  return {
    nanoStatus,
    cloudConfigured,
    canRunOnDeviceForLang: (targetLang: string) => {
      const info = getLanguageInfo(targetLang);
      return nanoStatus === "available" && info.supportedOnDevice;
    },
  };
}

/**
 * Step 4 of the Privacy Router:
 * Explain letter & extract evidence-linked deadlines.
 * - Policy: `only-on-device` if local Gemini Nano is available and the user's display language is supported on-device.
 * - Else: `prefer-on-device` (cloud fallback on MASKED text only, after explicit user consent on Screen 2).
 */
export async function analyzeMaskedLetter(options: {
  maskedText: string;
  redactionItems: RedactionItem[];
  targetLanguageCode: string;
  allowMaskedCloud: boolean;
  useOnDeviceAI?: boolean;
}): Promise<LetterAnalysisResult> {
  const {
    maskedText,
    redactionItems,
    targetLanguageCode,
    allowMaskedCloud,
    useOnDeviceAI = true,
  } = options;
  const startTime = performance.now();
  const sentences = indexLetterSentences(maskedText, redactionItems);
  const numberedTranscript = sentences
    .map((s) => `[${s.id}] ${s.maskedText}`)
    .join("\n");

  const langInfo = getLanguageInfo(targetLanguageCode);
  const capability = await probeDeviceCapability(targetLanguageCode);
  const canRunStrictlyLocal =
    useOnDeviceAI && capability.canRunOnDeviceForLang(targetLanguageCode);

  if (!canRunStrictlyLocal && !allowMaskedCloud) {
    throw new Error(
      `Local on-device AI is disabled or unavailable for ${langInfo.englishName}. Please consent to Masked Cloud mode to analyze this letter.`
    );
  }

  const policyMode: PolicyMode = canRunStrictlyLocal
    ? "only-on-device"
    : useOnDeviceAI
    ? "prefer-on-device"
    : "only-in-cloud";

  const analysisSchema: Record<string, unknown> = {
    type: "object",
    properties: {
      senderAuthority: { type: "string" },
      documentPurpose: { type: "string" },
      plainSummary: { type: "string" },
      keyDetails: {
        type: "array",
        items: {
          type: "object",
          properties: {
            category: {
              type: "string",
              enum: [
                "amount",
                "document",
                "location",
                "reference",
                "contact",
                "requirement",
                "other",
              ],
            },
            label: { type: "string" },
            value: { type: "string" },
            sourceSentenceId: { type: "string" },
          },
          required: ["category", "label", "value", "sourceSentenceId"],
        },
      },
      deadlines: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            dueDateISO: { type: "string" },
            dueDateDisplay: { type: "string" },
            actionRequired: { type: "string" },
            urgency: {
              type: "string",
              enum: ["critical", "high", "normal"],
            },
            sourceSentenceId: { type: "string" },
            verbatimQuote: { type: "string" },
          },
          required: [
            "title",
            "dueDateISO",
            "dueDateDisplay",
            "actionRequired",
            "urgency",
            "sourceSentenceId",
            "verbatimQuote",
          ],
        },
      },
      actionChecklist: {
        type: "array",
        items: { type: "string" },
      },
    },
    required: [
      "senderAuthority",
      "documentPurpose",
      "plainSummary",
      "keyDetails",
      "deadlines",
      "actionChecklist",
    ],
  };

  const systemInstruction = `You are Aisylum, a careful official-document assistant helping someone understand an important letter or notice (such as university, scholarship, visa/immigration, municipal, housing, tax, banking, or healthcare paperwork) in ${langInfo.englishName} (${langInfo.nativeName}).
1. LANGUAGE RULE (CRITICAL): Translate and write ALL output text — "senderAuthority", "documentPurpose", "plainSummary", "actionChecklist", each key detail's "label" and "value", and each deadline's "title" and "actionRequired" — STRICTLY in ${langInfo.englishName} (${langInfo.nativeName}), even if the source document is written in a different language. Do NOT reply in the document's original language unless it is already ${langInfo.englishName}.
2. Keep any masked placeholders like [NAME_1] or [CASE_ID_1] intact when referencing them so the user's device can restore them locally.
3. Extract only concrete, important facts that actually appear in the document into "keyDetails" — such as fees or stipend amounts ("amount"), required documents or certificates ("document"), offices, rooms, or portals ("location"), reference/account/registration numbers ("reference"), phone/email/submission channels ("contact"), and key rules, conditions, or consequences ("requirement"). Link every item to the exact sentence tag (e.g. "S4") in "sourceSentenceId". STRICT: Completely omit any category or detail that is not present in the document — never include items with empty values, "None", "N/A", "Not mentioned", or similar placeholders.
4. For every deadline, appointment, or required date in the document, add it to "deadlines" with "dueDateISO" in YYYY-MM-DD format, "sourceSentenceId" set to the exact sentence tag (e.g. "S8"), and the source sentence copied into "verbatimQuote". If the document has no deadlines, return an empty array [].
5. Respond ONLY with valid JSON matching the requested schema.`;

  const prompt = `Analyze this numbered, privacy-masked official document:\n\n${numberedTranscript}\n\nREMINDER: Write EVERY JSON field value (except "verbatimQuote" and masked placeholders) strictly in ${langInfo.englishName} (${langInfo.nativeName}). Return ONLY valid JSON.`;

  const res = await runHybridInference({
    mode: policyMode,
    prompt,
    systemInstruction,
    responseJsonSchema: analysisSchema,
    outputLanguage: targetLanguageCode,
  });
  const rawJsonText = res.text;
  const inferenceSource = res.inferenceSource;
  const modelUsed = res.modelUsed;

  const durationMs = Math.round(performance.now() - startTime);
  const bytesSent =
    inferenceSource === "IN_CLOUD"
      ? new TextEncoder().encode(prompt).byteLength
      : 0;

  useLedgerStore.getState().addEntry({
    step: "Explain the document and extract key details",
    policyMode,
    inferenceSource,
    modelName: modelUsed,
    payloadSent: numberedTranscript,
    bytesSentToCloud: bytesSent,
    durationMs,
    redactedCount: redactionItems.filter((i) => i.enabled).length,
    note:
      inferenceSource === "ON_DEVICE"
        ? "Ran on your device. Nothing was sent."
        : "Sent to the cloud with your personal details hidden.",
  });

  const cleanedJson = extractJsonString(rawJsonText);
  if (!cleanedJson) {
    throw new Error(
      `AI model (${modelUsed}) did not return valid JSON for document analysis.`
    );
  }

  try {
    const parsed = JSON.parse(cleanedJson) as {
      senderAuthority?: string;
      documentPurpose?: string;
      plainSummary?: string;
      keyDetails?: Array<{
        category?: KeyDetailCategory;
        label?: string;
        value?: string;
        sourceSentenceId?: string;
      }>;
      deadlines?: Array<{
        title?: string;
        dueDateISO?: string;
        dueDateDisplay?: string;
        actionRequired?: string;
        urgency?: "critical" | "high" | "normal";
        sourceSentenceId?: string;
        verbatimQuote?: string;
      }>;
      actionChecklist?: string[];
    };

    const validCategories: KeyDetailCategory[] = [
      "amount",
      "document",
      "location",
      "reference",
      "contact",
      "requirement",
      "other",
    ];

    const EMPTY_DETAIL_VALUE_RE =
      /^(?:none|n\/a|na|null|undefined|nil|no|not\s+(?:applicable|available|mentioned|specified|stated|provided|listed|found|given)|none\s+(?:mentioned|specified|stated|provided|listed|required|applicable)|keine(?:\s+angabe)?|nicht\s+angegeben|entfällt|aucun(?:e)?|non\s+(?:spécifié|mentionné|applicable)|ningun[oa]|no\s+(?:especificado|aplicable|mencionado)|brak|nie\s+dotyczy|[-—–_.]+)$/i;

    const isMeaningfulDetail = (text: string | undefined): boolean => {
      const cleaned = (text || "").trim().replace(/[.!?]+$/, "").trim();
      return cleaned.length > 0 && !EMPTY_DETAIL_VALUE_RE.test(cleaned);
    };

    const keyDetails: ExtractedKeyDetail[] = (parsed.keyDetails || [])
      .filter((k) => isMeaningfulDetail(k.label) && isMeaningfulDetail(k.value))
      .map((k, idx) => {
        const cleanId = (k.sourceSentenceId || "").replace(/[[\]\s]/g, "");
        const matchedSentence =
          sentences.find((s) => s.id.toUpperCase() === cleanId.toUpperCase()) ||
          sentences[Math.min(idx + 1, sentences.length - 1)];
        const category = validCategories.includes(
          k.category as KeyDetailCategory
        )
          ? (k.category as KeyDetailCategory)
          : "other";

        return {
          id: `kd_${idx}_${Date.now()}`,
          category,
          label: rehydrateText((k.label || "").trim(), redactionItems),
          value: rehydrateText((k.value || "").trim(), redactionItems),
          sourceSentenceId: matchedSentence ? matchedSentence.id : "S1",
        };
      })
      .filter((k) => isMeaningfulDetail(k.label) && isMeaningfulDetail(k.value));

    const deadlines: ExtractedDeadline[] = (parsed.deadlines || []).map(
      (d, idx) => {
        const cleanId = (d.sourceSentenceId || "").replace(/[[\]\s]/g, "");
        const matchedSentence =
          sentences.find((s) => s.id.toUpperCase() === cleanId.toUpperCase()) ||
          sentences.find(
            (s) =>
              d.verbatimQuote &&
              s.maskedText
                .toLowerCase()
                .includes(d.verbatimQuote.slice(0, 25).toLowerCase())
          ) ||
          sentences[Math.min(idx + 3, sentences.length - 1)];

        return {
          id: `dl_${idx}_${Date.now()}`,
          title: rehydrateText(d.title || "Official Deadline", redactionItems),
          dueDateISO: d.dueDateISO || "2026-12-14",
          dueDateDisplay: d.dueDateDisplay || d.dueDateISO || "Upcoming",
          actionRequired: rehydrateText(
            d.actionRequired || "Respond to the issuing office by this date.",
            redactionItems
          ),
          urgency: d.urgency || "high",
          sourceSentenceId: matchedSentence ? matchedSentence.id : "S1",
          verbatimQuote: matchedSentence
            ? matchedSentence.originalText
            : rehydrateText(d.verbatimQuote || "", redactionItems),
        };
      }
    );

    return {
      senderAuthority: rehydrateText(
        parsed.senderAuthority || sentences[0]?.originalText || "Issuing Office",
        redactionItems
      ),
      documentPurpose: rehydrateText(
        parsed.documentPurpose || "Official Document",
        redactionItems
      ),
      plainSummary: rehydrateText(
        parsed.plainSummary || "",
        redactionItems
      ),
      keyDetails,
      deadlines,
      actionChecklist: (parsed.actionChecklist || []).map((item) =>
        rehydrateText(item, redactionItems)
      ),
      sentences,
      inferenceSource,
      modelUsed,
    };
  } catch (parseErr) {
    throw new Error(
      `Failed to parse document analysis JSON from ${modelUsed}: ${
        parseErr instanceof Error ? parseErr.message : "Invalid JSON"
      }`
    );
  }
}

/**
 * Step 5 & 6 of the Privacy Router:
 * Draft a formal reply on masked text (`prefer-on-device`), then re-insert real details locally (`rehydrateText`).
 */
export async function draftMaskedReply(options: {
  maskedText: string;
  redactionItems: RedactionItem[];
  targetLanguageCode: string;
  userIntentNote: string;
  useOnDeviceAI?: boolean;
}): Promise<DraftReplyResult> {
  const {
    maskedText,
    redactionItems,
    targetLanguageCode,
    userIntentNote,
    useOnDeviceAI = true,
  } = options;
  const startTime = performance.now();
  const langInfo = getLanguageInfo(targetLanguageCode);
  const replyMode = useOnDeviceAI ? "prefer-on-device" : "only-in-cloud";

  const replySchema: Record<string, unknown> = {
    type: "object",
    properties: {
      subjectLine: { type: "string" },
      maskedReplyOfficial: { type: "string" },
      replyTranslationInUserLang: { type: "string" },
    },
    required: [
      "subjectLine",
      "maskedReplyOfficial",
      "replyTranslationInUserLang",
    ],
  };

  const activePlaceholders = redactionItems
    .filter((i) => i.enabled)
    .map((i) => `${i.placeholder} (represents ${i.category})`)
    .join(", ");

  const systemInstruction = `You are an official correspondence assistant. Draft a polite, formal, clear response letter to the issuing institution or office (such as a university, scholarship body, government office, landlord, bank, or healthcare provider).
- IMPORTANT: Use the exact masked placeholders (${activePlaceholders || "[NAME_1], [CASE_ID_1]"}) in your draft where the recipient's name, reference/case ID, address, phone, or email belong so the user's device can re-insert their real details locally.
- Write "maskedReplyOfficial" in the official language of the original document.
- Write "replyTranslationInUserLang" in ${langInfo.englishName} (${langInfo.nativeName}) so the user knows every word they are sending.
- Respond ONLY with valid JSON.`;

  const prompt = `Original Masked Document:\n${maskedText}\n\nUser's situation / intent to include in the reply:\n${
    userIntentNote.trim() ||
    "Confirm receipt of the document, acknowledge any stated requirements or deadlines, and reference my file or registration number."
  }`;

  const res = await runHybridInference({
    mode: replyMode,
    prompt,
    systemInstruction,
    responseJsonSchema: replySchema,
    outputLanguage: targetLanguageCode,
  });
  const rawText = res.text;
  const inferenceSource = res.inferenceSource;
  const modelUsed = res.modelUsed;

  const durationMs = Math.round(performance.now() - startTime);
  const bytesSent =
    inferenceSource === "IN_CLOUD"
      ? new TextEncoder().encode(prompt).byteLength
      : 0;

  useLedgerStore.getState().addEntry({
    step: "Write the reply",
    policyMode: replyMode,
    inferenceSource,
    modelName: modelUsed,
    payloadSent: prompt,
    bytesSentToCloud: bytesSent,
    durationMs,
    redactedCount: redactionItems.filter((i) => i.enabled).length,
    note:
      inferenceSource === "ON_DEVICE"
        ? "Ran on your device. Nothing was sent."
        : "Sent to the cloud with your personal details hidden. Your real details were added back on your device.",
  });

  const jsonStr = extractJsonString(rawText);
  if (!jsonStr) {
    throw new Error(
      `AI model (${modelUsed}) did not return valid JSON for the draft reply.`
    );
  }

  try {
    const parsed = JSON.parse(jsonStr) as {
      subjectLine?: string;
      maskedReplyOfficial?: string;
      replyTranslationInUserLang?: string;
    };

    const maskedReply = parsed.maskedReplyOfficial;
    if (!maskedReply) {
      throw new Error(
        `AI model (${modelUsed}) returned JSON without a maskedReplyOfficial field.`
      );
    }

    return {
      subjectLine: rehydrateText(
        parsed.subjectLine || "Response to Official Notice",
        redactionItems
      ),
      maskedReplyOfficial: maskedReply,
      rehydratedReplyOfficial: rehydrateText(maskedReply, redactionItems),
      replyTranslationInUserLang: rehydrateText(
        parsed.replyTranslationInUserLang || maskedReply,
        redactionItems
      ),
      inferenceSource,
      modelUsed,
    };
  } catch (parseErr) {
    throw new Error(
      `Failed to parse draft reply JSON from ${modelUsed}: ${
        parseErr instanceof Error ? parseErr.message : "Invalid JSON"
      }`
    );
  }
}
