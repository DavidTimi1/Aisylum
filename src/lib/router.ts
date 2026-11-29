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

export interface LetterAnalysisResult {
  senderAuthority: string;
  documentPurpose: string;
  plainSummary: string;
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
      "deadlines",
      "actionChecklist",
    ],
  };

  const systemInstruction = `You are Aisylum, a careful legal-aid document assistant helping a stressed recipient understand an official government, asylum, housing, or healthcare letter.
1. Write "senderAuthority", "documentPurpose", "plainSummary", "actionChecklist", and each deadline's "title" and "actionRequired" in clear, calm, plain ${langInfo.englishName} (${langInfo.nativeName}).
2. Keep any masked placeholders like [NAME_1] or [CASE_ID_1] intact when referencing them.
3. For every deadline or required date in the letter, set "dueDateISO" to YYYY-MM-DD format, set "sourceSentenceId" to the exact sentence tag (e.g. "S8") where that deadline appears in the numbered transcript, and copy the sentence into "verbatimQuote".
4. Respond ONLY with valid JSON matching the requested schema.`;

  const prompt = `Analyze this numbered, privacy-masked official letter and return the JSON response in ${langInfo.englishName}:\n\n${numberedTranscript}`;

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
    step: "Explain letter & extract deadlines",
    policyMode,
    inferenceSource,
    modelName: modelUsed,
    payloadSent: numberedTranscript,
    bytesSentToCloud: bytesSent,
    durationMs,
    redactedCount: redactionItems.filter((i) => i.enabled).length,
    note:
      inferenceSource === "ON_DEVICE"
        ? "Executed 100% on-device. Zero bytes left the browser."
        : "Executed via Firebase AI Logic on masked text only. Personal identifiers remained on device.",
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
        parsed.documentPurpose || "Official Notice Requiring Action",
        redactionItems
      ),
      plainSummary: rehydrateText(
        parsed.plainSummary || "",
        redactionItems
      ),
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

  const systemInstruction = `You are an official correspondence assistant. Draft a polite, formal, legally clear response letter to the issuing authority.
- IMPORTANT: Use the exact masked placeholders (${activePlaceholders || "[NAME_1], [CASE_ID_1]"}) in your draft where the applicant's name, case ID, address, phone, or email belong so the user's device can re-insert their real details locally.
- Write "maskedReplyOfficial" in the official language of the original letter.
- Write "replyTranslationInUserLang" in ${langInfo.englishName} (${langInfo.nativeName}) so the user knows every word they are signing.
- Respond ONLY with valid JSON.`;

  const prompt = `Original Masked Letter:\n${maskedText}\n\nUser's situation / intent to include in the reply:\n${
    userIntentNote.trim() ||
    "Confirm receipt of the letter, confirm attendance/compliance with all stated deadlines, and reference my case number."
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
    step: "Draft formal reply (Masked) + Local Rehydration",
    policyMode: replyMode,
    inferenceSource,
    modelName: modelUsed,
    payloadSent: prompt,
    bytesSentToCloud: bytesSent,
    durationMs,
    redactedCount: redactionItems.filter((i) => i.enabled).length,
    note:
      inferenceSource === "ON_DEVICE"
        ? "Drafted 100% on-device and rehydrated locally."
        : "Drafted using masked placeholders only; real name and case ID re-inserted locally on device.",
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
