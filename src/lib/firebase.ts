import { initializeApp, getApps, type FirebaseApp } from "@firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "@firebase/app-check";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  ThinkingLevel,
  type GenerativeModel,
  type HybridParams,
  type SchemaRequest,
  type TypedSchema,
} from "@firebase/ai";
import { AI_APIS, checkAIAvailability, createChatSession } from "./built-in-ai";
import type { InferenceSourceType } from "./ledger";

const env = import.meta.env ?? ({} as Record<string, string | undefined>);

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export function hasFirebaseCloudConfig(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId &&
      firebaseConfig.apiKey !== "your_firebase_api_key"
  );
}

let appInstance: FirebaseApp | null = null;
let appCheckInitialized = false;

export function getFirebaseApp(): FirebaseApp {
  if (appInstance) return appInstance;

  const existing = getApps();
  if (existing.length > 0) {
    appInstance = existing[0];
  } else {
    appInstance = initializeApp(
      hasFirebaseCloudConfig()
        ? firebaseConfig
        : {
            // Minimal local-only placeholder so on-device ChromeAdapter can still instantiate when offline
            apiKey: "local-on-device-only",
            projectId: "aisylum-local",
            appId: "1:000000000000:web:000000000000",
          }
    );
  }

  if (!appCheckInitialized && typeof window !== "undefined") {
    appCheckInitialized = true;
    try {
      const debugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;
      if (import.meta.env.DEV && debugToken) {
        (
          self as unknown as {
            FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
          }
        ).FIREBASE_APPCHECK_DEBUG_TOKEN =
          debugToken === "true" ? true : debugToken;
      }

      const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY;
      if (siteKey && siteKey !== "your_recaptcha_enterprise_site_key") {
        initializeAppCheck(appInstance, {
          provider: new ReCaptchaEnterpriseProvider(siteKey),
          isTokenAutoRefreshEnabled: true,
        });
      }
    } catch (err) {
      console.warn("Firebase App Check initialization skipped:", err);
    }
  }

  return appInstance;
}

export interface HybridGenerateOptions {
  mode: "only-on-device" | "prefer-on-device" | "only-in-cloud";
  prompt: string;
  systemInstruction?: string;
  responseJsonSchema?: Record<string, unknown>;
  responseSchema?: TypedSchema | SchemaRequest;
  outputLanguage?: string;
}

export interface HybridGenerateResult {
  text: string;
  inferenceSource: InferenceSourceType;
  modelUsed: string;
}

const MODE_MAP = {
  "only-on-device": InferenceMode.ONLY_ON_DEVICE,
  "prefer-on-device": InferenceMode.PREFER_ON_DEVICE,
  "only-in-cloud": InferenceMode.ONLY_IN_CLOUD,
} as const;

export function createHybridGenerativeModel(
  options: Omit<HybridGenerateOptions, "prompt">,
  cloudModelOverride?: string
): GenerativeModel {
  const app = getFirebaseApp();
  const ai = getAI(app, { backend: new GoogleAIBackend() });

  const lang = options.outputLanguage || "en";
  const supportedOnDeviceLangs = ["en", "es", "fr", "de", "ja"];
  const onDeviceLang = supportedOnDeviceLangs.includes(lang) ? lang : "en";
  const cloudModel = cloudModelOverride ?? "gemini-3.8-flash";

  const hybridParams: HybridParams = {
    mode: MODE_MAP[options.mode],
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: "text", languages: ["en", onDeviceLang] }],
        expectedOutputs: [{ type: "text", languages: [onDeviceLang] }],
      },
      promptOptions: options.responseJsonSchema
        ? { responseConstraint: options.responseJsonSchema }
        : undefined,
    },
    inCloudParams: {
      model: cloudModel,
      systemInstruction: options.systemInstruction,
      generationConfig: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        ...(options.responseJsonSchema || options.responseSchema
          ? {
              responseMimeType: "application/json",
              ...(options.responseJsonSchema
                ? { responseJsonSchema: options.responseJsonSchema }
                : {}),
              ...(options.responseSchema
                ? { responseSchema: options.responseSchema }
                : {}),
            }
          : {}),
      },
    },
  };

  return getGenerativeModel(ai, hybridParams);
}

function isTransientCloudError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("Deadline expired") ||
    msg.includes("429")
  );
}

/**
 * Runs hybrid generation via Firebase AI Logic SDK (`@firebase/ai`).
 * - In `only-on-device` mode: uses `InferenceMode.ONLY_ON_DEVICE`. Throws if local Gemini Nano is unavailable.
 * - In `prefer-on-device` or `only-in-cloud` mode: uses Firebase AI Logic and inspects `result.response.inferenceSource`
 *   to report accurately to the Data-Flow Ledger whether inference ran `ON_DEVICE` or `IN_CLOUD`.
 */
export async function runHybridInference(
  options: HybridGenerateOptions
): Promise<HybridGenerateResult> {
  const inputPrompt =
    options.mode === "only-in-cloud"
      ? options.prompt
      : options.systemInstruction
      ? `${options.systemInstruction}\n\n---\n\n${options.prompt}`
      : options.prompt;

  // Attempt via Firebase AI Logic SDK first; if primary cloud model hits transient 503/429, retry with gemini-3.5-flash-lite
  try {
    let cloudModelLabel = "Gemini 3.8 Flash (Firebase AI Logic · Cloud)";
    const model = createHybridGenerativeModel(options);
    let result;
    try {
      result = await model.generateContent(inputPrompt);
    } catch (firstErr) {
      if (options.mode !== "only-on-device" && isTransientCloudError(firstErr)) {
        await new Promise((r) => setTimeout(r, 800));
        const fastCloudModel = createHybridGenerativeModel(
          options,
          "gemini-3.5-flash-lite"
        );
        cloudModelLabel = "Gemini 3.5 Flash-Lite (Firebase AI Logic · Cloud)";
        result = await fastCloudModel.generateContent(inputPrompt);
      } else {
        throw firstErr;
      }
    }
    const text = result.response.text();
    const sdkSource = result.response.inferenceSource;

    const inferenceSource: InferenceSourceType =
      sdkSource === InferenceSource.ON_DEVICE
        ? "ON_DEVICE"
        : options.mode === "only-on-device"
        ? "ON_DEVICE"
        : "IN_CLOUD";

    return {
      text,
      inferenceSource,
      modelUsed:
        inferenceSource === "ON_DEVICE"
          ? "Gemini Nano (Firebase AI Logic · On-Device)"
          : cloudModelLabel,
    };
  } catch (sdkError) {
    // If ONLY_ON_DEVICE was requested or cloud config isn't set, try direct Chrome Prompt API before failing
    if (options.mode === "only-on-device" || options.mode === "prefer-on-device") {
      const nanoAvail = await checkAIAvailability(AI_APIS.PROMPT, {
        targetLanguage: options.outputLanguage || "en",
      });
      if (nanoAvail === "available") {
        const session = await createChatSession({
          systemPrompt: options.systemInstruction,
          history: [],
        });
        try {
          const text = await session.prompt(
            options.prompt,
            options.responseJsonSchema
              ? { responseConstraint: options.responseJsonSchema }
              : undefined
          );
          return {
            text,
            inferenceSource: "ON_DEVICE",
            modelUsed: "Gemini Nano (Chrome Built-in Prompt API)",
          };
        } finally {
          session.destroy();
        }
      }
    }

    throw sdkError;
  }
}

