export type AIAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

export interface AICapabilities {
    available: AIAvailability;
    defaultTopK?: number;
    maxTopK?: number;
    defaultTemperature?: number;
}

interface DownloadProgressEvent {
    loaded: number;
    total: number;
}

export interface DownloadMonitorTarget {
    addEventListener(type: 'downloadprogress', listener: (e: DownloadProgressEvent) => void): void;
}

export interface AIAvailabilityOptions {
    sourceLanguage?: string;
    targetLanguage?: string;
}

export async function downloadAIModel(
    apiName: string,
    onProgress?: (progress: number) => void,
    langOptions?: AIAvailabilityOptions
): Promise<boolean> {
    const api = getWindowAI(apiName);
    if (!api || typeof api.create !== 'function') {
        throw new Error(`${apiName} API is not supported in this browser`);
    }

    const monitor = onProgress
        ? createDownloadMonitor((loaded, total) => {
            onProgress(total > 0 ? loaded / total : 0);
        })
        : undefined;

    const options: Record<string, unknown> = {};
    if (monitor) {
        options.monitor = monitor;
    }

    if (apiName === AI_APIS.TRANSLATOR) {
        options.sourceLanguage = langOptions?.sourceLanguage || 'en';
        options.targetLanguage = langOptions?.targetLanguage || 'es';
    } else if (apiName === AI_APIS.PROMPT) {
        const targetLang = langOptions?.targetLanguage || 'en';
        options.expectedOutputs = [{ type: 'text', languages: [targetLang] }];
    }

    const session = (await api.create(options)) as { destroy?: () => void } | undefined;
    if (onProgress) {
        onProgress(1);
    }
    if (session && typeof session.destroy === 'function') {
        session.destroy();
    }
    return true;
}

export interface AISession {
    prompt(input: string, args?: Record<string, unknown>): Promise<string>;
    promptStreaming?(input: string): ReadableStream<string>;
    destroy(): void;
}


export const AI_APIS = {
    PROMPT: 'LanguageModel',
    SUMMARIZER: 'Summarizer',
    WRITER: 'Writer',
    REWRITER: 'Rewriter',
    TRANSLATOR: 'Translator',
    LANGUAGE_DETECTOR: 'LanguageDetector',
    PROOFREADER: 'Proofreader'
} as const;

export type AI_API_NAME = (typeof AI_APIS)[keyof typeof AI_APIS];

interface WindowAIApi {
    availability(options?: Record<string, unknown>): Promise<AIAvailability>;
    params?(): Promise<{ defaultTemperature: number; defaultTopK: number }>;
    create(options?: Record<string, unknown>): Promise<unknown>;
}

const getWindowAI = (apiName: string): WindowAIApi | undefined => {
    return (window as unknown as Record<string, WindowAIApi | undefined>)[apiName];
};


export const checkAIAvailability = async (
    apiName: string,
    langOptions?: AIAvailabilityOptions
): Promise<AIAvailability> => {
    const api = getWindowAI(apiName);
    if (!api || typeof api.availability !== 'function') {
        return 'unavailable';
    }

    let availability: AIAvailability;
    if (apiName === AI_APIS.TRANSLATOR) {
        const sourceLanguage = langOptions?.sourceLanguage || 'en';
        const targetLanguage = langOptions?.targetLanguage || 'es';
        const effectiveTarget = sourceLanguage === targetLanguage
            ? (sourceLanguage === 'en' ? 'es' : 'en')
            : targetLanguage;
        availability = await api.availability({
            sourceLanguage,
            targetLanguage: effectiveTarget,
        });
    } else {
        availability = await api.availability({
            language: langOptions?.targetLanguage || 'en'
        });
    }
    return availability;
};

/**
 * Convert streaming chunks to incremental updates
 * (Chrome's current implementation returns cumulative text)
 */
export async function* streamToIncrementalChunks(
    stream: ReadableStream<string>
): AsyncGenerator<string> {
    const reader = stream.getReader();
    let previousText = '';

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const currentText = value;
            const newContent = currentText.slice(previousText.length);
            previousText = currentText;

            if (newContent) {
                yield newContent;
            }
        }
    } finally {
        reader.releaseLock();
    }
}

/**
 * Monitor download progress
 */
export function createDownloadMonitor(
    onProgress: (loaded: number, total: number) => void
) {
    return (m: DownloadMonitorTarget) => {
        m.addEventListener('downloadprogress', (e: DownloadProgressEvent) => {
            onProgress(e.loaded, e.total);
        });
    };
}



export interface PromptOptions {
    systemPrompt?: string;
    history: Array<{ role: string; content: string }>;
}

/**
 * Create a chat session with Prompt API
 */
export async function createChatSession(
    options: PromptOptions
): Promise<AISession> {
    const isAvailable = await checkAIAvailability(AI_APIS.PROMPT) === 'available';
    const LanguageModel = getWindowAI(AI_APIS.PROMPT);

    if (!isAvailable || !LanguageModel) {
        throw new Error('Prompt API not available');
    }

    return (await LanguageModel.create({
        expectedOutputs: [
            { type: "text", languages: ['en'] }
        ],

        initialPrompts: [
            ...(options.systemPrompt
                ? [{ role: 'system', content: options.systemPrompt }]
                : []),
            ...options.history
        ]
    })) as AISession;
}

/**
 * Send a message and get streaming response
 */
export async function* streamAIResponse(
    session: AISession,
    message: string
): AsyncGenerator<string> {
    if (!session.promptStreaming) {
        const res = await session.prompt(message);
        yield res;
        return;
    }
    const stream = session.promptStreaming(message);
    yield* streamToIncrementalChunks(stream);
}


// =============================================================================
// SUMMARIZER API
// =============================================================================

export interface SummarizerOptions {
    type?: 'key-points' | 'tl;dr' | 'teaser' | 'headline';
    format?: 'plain-text' | 'markdown';
    length?: 'short' | 'medium' | 'long';
}

export interface AISummarizer {
    summarize(text: string, options?: SummarizerOptions): Promise<string>;
    summarizeStreaming(text: string, options?: SummarizerOptions): ReadableStream<string>;
    destroy(): void;
}

/**
 * Create summarizer
 */
export async function createSummarizer(
    options: SummarizerOptions = {},
    onDownloadProgress?: (progress: number) => void
) {
    const isAvailable = await checkAIAvailability(AI_APIS.SUMMARIZER) === 'available';
    const Summarizer = getWindowAI(AI_APIS.SUMMARIZER);

    if (!isAvailable || !Summarizer) {
        throw new Error('Summarizer API not available');
    }

    const summarizerOptions: Record<string, unknown> = {
        type: options.type || 'tl;dr',
        format: options.format || 'plain-text',
        length: options.length || 'medium',
    };

    if (onDownloadProgress) {
        summarizerOptions.monitor = createDownloadMonitor((loaded, total) => {
            onDownloadProgress(loaded / total);
        });
    }

    const summarizer = await Summarizer.create(summarizerOptions);
    return summarizer as AISummarizer;
}


// =============================================================================
// LANGUAGE DETECTOR API
// =============================================================================

interface LanguageDetectionResult {
    detectedLanguage: string;
    confidence: number;
}


/**
 * Detect language from text
 */
interface LanguageDetectorSession {
    detect(text: string): Promise<LanguageDetectionResult[]>;
    destroy(): void;
}

let languageDetectorInstance: LanguageDetectorSession;

export async function detectLanguage(
    text: string,
    topResults: number = 3,
    onDownloadProgress?: (progress: number) => void
) {
    const isAvailable = await checkAIAvailability(AI_APIS.LANGUAGE_DETECTOR) === 'available';
    const LanguageDetector = getWindowAI(AI_APIS.LANGUAGE_DETECTOR);

    if (!isAvailable || !LanguageDetector) {
        throw new Error('LanguageDetector API not available');
    }

    // 2. Create download monitor (if needed)
    let monitor;
    if (onDownloadProgress) {
        monitor = {
            download: (loaded: number, total: number) => {
                onDownloadProgress(loaded / total);
            },
        };
    }

    // 3. Initialize the model (only once)
    if (!languageDetectorInstance) {
        languageDetectorInstance = (await LanguageDetector.create({
            monitor,
        })) as LanguageDetectorSession;
    }

    const results = await languageDetectorInstance.detect(text);
    return results.slice(0, topResults);
}

/**
 * Get primary detected language
 */
export async function getPrimaryLanguage(text: string) {
    const results = await detectLanguage(text, 1);
    return results[0]?.detectedLanguage;
}


// =============================================================================
// TRANSLATOR API
// =============================================================================

export interface TranslatorSession {
    translate(text: string): Promise<string>;
    translateStreaming(text: string): ReadableStream<string>;
    destroy(): void;
}

export interface TranslatorOptions {
    sourceLanguage: string;
    targetLanguage: string;
}

/**
 * Translate text
 */

const TranslatorCache: { [key: string]: TranslatorSession } = {};

export async function translateText(
    text: string,
    options: TranslatorOptions,
    onDownloadProgress?: (progress: number) => void
): Promise<string> {
    const Translator = getWindowAI(AI_APIS.TRANSLATOR);
    if (!Translator) {
        throw new Error('Translator API not supported');
    }

    const translatorOptions: Record<string, unknown> = {
        sourceLanguage: options.sourceLanguage,
        targetLanguage: options.targetLanguage,
    };
    const keyValue = `${options.sourceLanguage}-${options.targetLanguage}`;

    if (onDownloadProgress) {
        translatorOptions.monitor = createDownloadMonitor((loaded, total) => {
            onDownloadProgress(loaded / total);
        });
    }

    if (keyValue in TranslatorCache) {
        if (onDownloadProgress) {
            onDownloadProgress(1);
        }
    } else {
        const buffer = (await Translator.create(translatorOptions)) as TranslatorSession;
        TranslatorCache[keyValue] = buffer;
    }
    const translator = TranslatorCache[keyValue];
    const result = await translator.translate(text);
    return result;
}


// =============================================================================
// WRITER API
// =============================================================================

export interface WriterOptions {
    tone?: 'formal' | 'neutral' | 'casual';
    format?: 'markdown' | 'plain-text';
    length?: 'short' | 'medium' | 'long';
    sharedContext?: string;
}

interface WriterSession {
    write(prompt: string): Promise<string>;
    destroy(): void;
}

/**
 * Generate new content
 */
export async function writeContent(
    prompt: string,
    options: WriterOptions = {},
    onDownloadProgress?: (progress: number) => void
): Promise<string> {
    const Writer = getWindowAI(AI_APIS.WRITER);
    if (!Writer) {
        throw new Error('Writer API not supported');
    }

    const writerOptions: Record<string, unknown> = {
        tone: options.tone || 'neutral',
        format: options.format || 'plain-text',
        length: options.length || 'medium',
    };

    if (options.sharedContext) {
        writerOptions.sharedContext = options.sharedContext;
    }

    if (onDownloadProgress) {
        writerOptions.monitor = createDownloadMonitor((loaded, total) => {
            onDownloadProgress(loaded / total);
        });
    }

    const writer = (await Writer.create(writerOptions)) as WriterSession;
    const result = await writer.write(prompt);
    writer.destroy();
    return result;
}

// =============================================================================
// REWRITER API
// =============================================================================

export interface RewriterOptions {
    tone?: 'as-is' | 'more-formal' | 'more-casual';
    format?: 'as-is' | 'plain-text' | 'markdown';
    length?: 'as-is' | 'shorter' | 'longer';
    sharedContext?: string;
    language?: string;
}

interface RewriterSession {
    rewrite(text: string): Promise<string>;
    destroy(): void;
}

/**
 * Rewrite existing text
 */
export async function createRewriter(
    text: string,
    options: RewriterOptions = {},
    onDownloadProgress?: (progress: number) => void
) {
    const Rewriter = getWindowAI(AI_APIS.REWRITER);
    if (!Rewriter) {
        throw new Error('Rewriter API not supported');
    }

    const rewriterOptions: Record<string, unknown> = {
        tone: options.tone || 'as-is',
        format: options.format || 'as-is',
        length: options.length || 'as-is',
    };

    if (options.sharedContext) {
        rewriterOptions.sharedContext = options.sharedContext;
    }

    if (options.language) {
        rewriterOptions.outputLanguage = options.language;
        rewriterOptions.expectedInputLanguage = [options.language];
    }


    if (onDownloadProgress) {
        rewriterOptions.monitor = createDownloadMonitor((loaded, total) => {
            onDownloadProgress(loaded / total);
        });
    }

    const rewriter = (await Rewriter.create(rewriterOptions)) as RewriterSession;
    const result = await rewriter.rewrite(text);
    rewriter.destroy();
    return result;
}

/**
 * Rewrite existing text
 */
export async function rewriteText(
    text: string,
    options: RewriterOptions = {},
    onDownloadProgress?: (progress: number) => void
): Promise<string> {
    const Rewriter = getWindowAI(AI_APIS.REWRITER);
    if (!Rewriter) {
        throw new Error('Rewriter API not supported');
    }

    const rewriterOptions: Record<string, unknown> = {
        tone: options.tone || 'as-is',
        format: options.format || 'as-is',
        length: options.length || 'as-is',
    };

    if (options.sharedContext) {
        rewriterOptions.sharedContext = options.sharedContext;
    }

    if (options.language) {
        rewriterOptions.outputLanguage = options.language;
        rewriterOptions.expectedInputLanguage = [options.language];
    }

    if (onDownloadProgress) {
        rewriterOptions.monitor = createDownloadMonitor((loaded, total) => {
            onDownloadProgress(loaded / total);
        });
    }

    const rewriter = (await Rewriter.create(rewriterOptions)) as RewriterSession;
    const result = await rewriter.rewrite(text);
    rewriter.destroy();
    return result;
}

// =============================================================================
// PROOFREADER API
// =============================================================================

export interface ProofreadingResult {
    corrections: Array<{
        original: string;
        correction: string;
        start: number;
        end: number;
        explanation?: string;
    }>;
}

interface ProofreaderSession {
    proofread(text: string): Promise<ProofreadingResult>;
    destroy(): void;
}

/**
 * Proofread text
 */
export async function proofreadText(
    text: string,
    expectedLanguages: string[] = ['en'],
    onDownloadProgress?: (progress: number) => void
): Promise<ProofreadingResult> {
    const Proofreader = getWindowAI(AI_APIS.PROOFREADER);
    if (!Proofreader) {
        throw new Error('Proofreader API not supported');
    }

    const proofreaderOptions: Record<string, unknown> = {
        expectedInputLanguages: expectedLanguages,
    };

    if (onDownloadProgress) {
        proofreaderOptions.monitor = createDownloadMonitor((loaded, total) => {
            onDownloadProgress(loaded / total);
        });
    }

    const proofreader = (await Proofreader.create(proofreaderOptions)) as ProofreaderSession;
    const result = await proofreader.proofread(text);
    proofreader.destroy();
    return result;
}
