import { initializeApp, getApps, type FirebaseApp } from "@firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  CustomProvider,
} from "@firebase/app-check";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type HybridParams,
  type SchemaRequest,
  type TypedSchema,
} from "@firebase/ai";
import { AI_APIS, checkAIAvailability, createChatSession } from "./built-in-ai";
import type { InferenceSourceType } from "./ledger";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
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
      if (debugToken) {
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
      } else if (hasFirebaseCloudConfig()) {
        // Lightweight fallback provider when running locally without a production ReCaptcha Enterprise key
        initializeAppCheck(appInstance, {
          provider: new CustomProvider({
            getToken: async () => ({
              token: "local-dev-appcheck-token",
              expireTimeMillis: Date.now() + 3600 * 1000,
            }),
          }),
          isTokenAutoRefreshEnabled: false,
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
  options: Omit<HybridGenerateOptions, "prompt">
): GenerativeModel {
  const app = getFirebaseApp();
  const ai = getAI(app, { backend: new GoogleAIBackend() });

  const lang = options.outputLanguage || "en";
  const supportedOnDeviceLangs = ["en", "es", "fr", "de", "ja"];
  const onDeviceLang = supportedOnDeviceLangs.includes(lang) ? lang : "en";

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
      model: "gemini-2.5-flash",
      systemInstruction: options.systemInstruction,
      generationConfig:
        options.responseJsonSchema || options.responseSchema
          ? {
              responseMimeType: "application/json",
              ...(options.responseJsonSchema
                ? { responseJsonSchema: options.responseJsonSchema }
                : {}),
              ...(options.responseSchema
                ? { responseSchema: options.responseSchema }
                : {}),
            }
          : undefined,
    },
  };

  return getGenerativeModel(ai, hybridParams);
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
  const fullPrompt = options.systemInstruction
    ? `${options.systemInstruction}\n\n---\n\n${options.prompt}`
    : options.prompt;

  // Attempt via Firebase AI Logic SDK first
  try {
    const model = createHybridGenerativeModel(options);
    const result = await model.generateContent(fullPrompt);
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
          : "Gemini 2.5 Flash (Firebase AI Logic · Cloud)",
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

