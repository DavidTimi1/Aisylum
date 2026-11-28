// utils/speech.ts
export function speakText(text: string, lang = "en-US") {
  if (!("speechSynthesis" in window)) {
    return Promise.reject(new Error("TTS not supported"));
  }
  return new Promise<void>((resolve) => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.onend = () => resolve();
    speechSynthesis.cancel(); // clear any current
    speechSynthesis.speak(utter);
  });
}

type ListenResult = { transcript: string; confidence: number | null };

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternative>>;
}

interface SpeechRecognitionErrorEvent {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export function listenOnce(lang = "en-US", timeout = 5000): Promise<ListenResult> {
  // Browser prefixes
  const win = window as unknown as WindowWithSpeech;
  const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!SpeechRecognition) return Promise.reject(new Error("SpeechRecognition not supported"));

  return new Promise((resolve, reject) => {
    const rec = new SpeechRecognition();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    const timer = setTimeout(() => {
      try {
        rec.stop();
      } catch {
        // ignore stop error on timeout
      }
      reject(new Error("timeout"));
    }, timeout);

    rec.onresult = (ev: SpeechRecognitionResultEvent) => {
      clearTimeout(timer);
      const result = ev.results[0][0];
      resolve({ transcript: result.transcript, confidence: result.confidence ?? null });
    };
    rec.onerror = (e: SpeechRecognitionErrorEvent) => {
      clearTimeout(timer);
      reject(new Error(e.error || "Speech recognition error"));
    };
    rec.onend = () => { /* handled via result or error */ };
    rec.start();
  });
}
