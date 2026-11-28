import { languageModules, supportedLanguages } from "@/lib/languageModules";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { extractJsonString } from "@/lib/cleanJSON";
import { checkAIAvailability, AI_APIS, getPrimaryLanguage, translateText, type AISession } from '@/lib/built-in-ai';
import { callRemotePromptAPI, callRemoteTranslateAPI } from "@/services/remoteAI";
import { safeCreateChatSession } from "./useChatSessionStore";

export type LessonQuestion = {
  question: string;
  type: "speech" | "written";
  answer: string;
};

type LanguageProgress = {
  language: string;
  languageCode: string;
  currentModule: number;
};

type dictionaryEntry = {
  original: string;
  translation: string;
  languageCode: string;
};

type LanguageStore = {
  languages: LanguageProgress[];
  selectedLanguage: string | null;
  setSelectedLanguage: (language: string) => void;
  updateProgress: (languageCode: string, module: number) => void;
  addLanguage: (language: string) => void;

  dictionary: dictionaryEntry[];
  storeInDictionary: (entry: dictionaryEntry) => void;

  // Persisted generated lessons by key `${languageCode}-${module}`
  savedLessons: Record<string, LessonQuestion[]>;
  // Ephemeral background generation state by key `${languageCode}-${module}`
  generatingLessons: Record<string, boolean>;
  lessonErrors: Record<string, string>;
  ensureLesson: (languageCode: string, module: number, force?: boolean) => Promise<LessonQuestion[] | undefined>;
};

// Module-level map of in-flight promises so leaving & returning to the page reuses the running request
const inFlightLessons = new Map<string, Promise<LessonQuestion[]>>();

export const useLanguageStore = create<LanguageStore>()(
  persist(
    (set, get) => ({
      languages: [],
      dictionary: [],
      selectedLanguage: null,
      savedLessons: {},
      generatingLessons: {},
      lessonErrors: {},

      setSelectedLanguage: (language) => {
        set({ selectedLanguage: language });
      },

      updateProgress: (languageCode, module) => {
        set((state) => ({
          languages: state.languages.map((l) =>
            l.languageCode === languageCode ? { ...l, currentModule: module } : l
          ),
        }));
      },

      addLanguage: (languageCode) => {
        const exists = get().languages.some((l) => l.languageCode === languageCode);
        if (!exists) {
          set((state) => ({
            languages: [...state.languages, { languageCode, language: supportedLanguages[languageCode], currentModule: 0 }],
          }));
        }
      },

      storeInDictionary: (entry) => {
        set((state) => ({
          dictionary: [...state.dictionary, entry],
        }));
      },

      ensureLesson: async (languageCode, module, force = false) => {
        if (!languageCode || !module) return undefined;
        const key = `${languageCode}-${module}`;

        // 1. Return already saved lesson unless forced to regenerate
        const existingSaved = get().savedLessons[key];
        if (!force && existingSaved && existingSaved.length > 0) {
          return existingSaved;
        }

        // 2. If already generating in the background, await the existing promise without reprompting
        const existingPromise = inFlightLessons.get(key);
        if (existingPromise) {
          return await existingPromise;
        }

        // 3. Start background generation and automatically save into store upon completion
        set((state) => {
          const nextErrors = { ...state.lessonErrors };
          delete nextErrors[key];
          return {
            generatingLessons: { ...state.generatingLessons, [key]: true },
            lessonErrors: nextErrors,
          };
        });

        const promise = generateModuleLessons(languageCode, module)
          .then((lessons: LessonQuestion[]) => {
            if (!Array.isArray(lessons) || lessons.length === 0) {
              throw new Error("Generated lesson was empty. Please try again.");
            }
            set((state) => ({
              savedLessons: { ...state.savedLessons, [key]: lessons },
              generatingLessons: { ...state.generatingLessons, [key]: false },
            }));
            return lessons;
          })
          .catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : "An unexpected error occurred while preparing the lesson.";
            set((state) => ({
              generatingLessons: { ...state.generatingLessons, [key]: false },
              lessonErrors: { ...state.lessonErrors, [key]: msg },
            }));
            throw err;
          })
          .finally(() => {
            inFlightLessons.delete(key);
          });

        inFlightLessons.set(key, promise);
        return await promise;
      },
    }),
    {
      name: "language-store", // Key for local storage
      partialize: (state) => ({
        languages: state.languages,
        dictionary: state.dictionary,
        selectedLanguage: state.selectedLanguage,
        savedLessons: state.savedLessons,
      }),
    }
  )
);


type SessionState = {
  sessions: Record<string, AISession>;
  getSession: (lang: string) => Promise<AISession | undefined>;
  ensureSession: (lang: string) => Promise<AISession>;
  removeSession: (lang: string) => void;
  clearSessions: () => void;
};


export const LessonGenerator: SessionState = {
  sessions: {},

  getSession: async function (languageCode: string) {
    return await LessonGenerator.ensureSession(languageCode);
  },

  ensureSession: async function (languageCode: string) {
    const existing = LessonGenerator.sessions[languageCode];
    if (existing) return existing;

    const language = supportedLanguages[languageCode];

    const modulesString = languageModules.map(mod => `Lesson ${mod.id} is about ${mod.title}`)
      .join(', ');

    const systemPrompt = `
      You are an expert ${language} instructor, 
      generate 20 questions for each module the user request for, the topics for each module are 
      ${modulesString}
      `;
    const newSession = await safeCreateChatSession({ systemPrompt, history: [] });

    LessonGenerator.sessions = {
      ...LessonGenerator.sessions,
      [languageCode]: newSession
    };

    return newSession;
  },

  removeSession: function (languageCode: string) {
    const updatedSessions = { ...LessonGenerator.sessions };
    delete updatedSessions[languageCode];

    LessonGenerator.sessions = updatedSessions;
  },

  clearSessions: function () { LessonGenerator.sessions = {}; }
};


export async function generateModuleLessons(language?: string, module?: number): Promise<LessonQuestion[]> {
  if (!language) return [];

  // Define schema for structured responses
  const schema = {
    type: "array",
    items: {
      type: "object",
      properties: {
        question: { type: "string" },
        type: { type: "string", enum: ["speech", "written"] },
        answer: { type: "string" }
      },
      required: ["question", "type", "answer"],
      additionalProperties: false
    }
  };

  // Check if local AI is available
  const availability = await checkAIAvailability(AI_APIS.PROMPT, { targetLanguage: language });

  // Try local LLM first (structured response)
  if (availability === 'available') {
    try {
      const { getSession } = LessonGenerator;
      const tutor = await getSession(language);

      const result = await tutor?.prompt(
        `Create lessons for module ${module}`,
        {
          responseConstraint: schema
        }
      );
      const jsonResponse = extractJsonString(result);
      if (jsonResponse) {
        return JSON.parse(jsonResponse) as LessonQuestion[];
      }
    } catch (err) {
      console.warn('Local LLM failed, switching to remote fallback:', err);
    }

  } else {
    console.warn(`Local AI unavailable (${availability}), using remote fallback.`);
  }

  // Remote fallback — no schema support, so we describe it textually
  const systemPrompt = `
You are an AI lesson creator. 
Generate a JSON array of lessons for module ${module} in ${language}. 
Each item should follow this structure:
[
  {
    "question": "string",
    "type": "speech" | "written",
    "answer": "string"
  }
]
Return *only* valid JSON — no explanations, markdown, or text outside the array.
  `.trim();

  const response = await callRemotePromptAPI({
    prompt: `Generate lessons for module ${module}`,
    systemPrompt,
  });

  const jsonResponse = extractJsonString(response);
  return jsonResponse ? (JSON.parse(jsonResponse) as LessonQuestion[]) : [];
}



export async function autoTranslate(
  text: string,
  targetLanguage: string
) {
  let result;
  let sourceLanguage;

  try {
    sourceLanguage = await getPrimaryLanguage(text);
    result = await translateText(text, { sourceLanguage, targetLanguage });

  } catch (err) {
    console.warn('Local LLM failed, switching to remote fallback:', err);
  }

  // Remote fallback
  if (!result) {
    result = await callRemoteTranslateAPI(text, targetLanguage);
  }

  return {
    translation: result,
    languageCode: sourceLanguage ? ` from ${supportedLanguages[sourceLanguage]}` : ''
  };
}
