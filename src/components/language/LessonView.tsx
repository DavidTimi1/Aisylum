import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { languageModules } from "@/lib/languageModules";
import { generateModuleLessons, useLanguageStore } from "@/stores/languageStore";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon, Volume2, Mic, Loader2 } from "lucide-react";
import useActivityStore from "@/stores/activityStore";
import { errorToast } from "@/hooks/use-toast";
import { LessonSkeleton } from "./LessonsSkeleton";
import { speakText, listenOnce } from "@/lib/speech";
import { toast } from "sonner";

export default function LessonView() {
    const [lesson, setLesson] = useState<{ question: string; type: "speech" | "written"; answer: string }[]>([]);
    const [showAnswer, setShowAnswer] = useState(false);
    const { selectedLanguage, languages, updateProgress } = useLanguageStore();
    const currentModule = languages.find((l) => l.languageCode === selectedLanguage)?.currentModule;
    const [showAllModules, setShowAllModules] = useState(false);
    const { addLanguageActivity } = useActivityStore();
    const [isLoading, setIsLoading] = useState(false);
    const [reload, setReload] = useState(false);
    const [error, setError] = useState('');

    const generateLesson = useCallback(async () => {
        if (!selectedLanguage || !currentModule) return;
        setIsLoading(true);

        try {
            const tutLessons = await generateModuleLessons(selectedLanguage, currentModule);
            setLesson(tutLessons);

        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'An unexpected error occurred while loading the lesson.';
            errorToast("Error Generating Lesson", msg);
            setError(msg);

        } finally {
            setIsLoading(false);
        }
    }, [selectedLanguage, currentModule]);

    useEffect(() => {
        if (currentModule) {
            generateLesson();
        }
    }, [currentModule, reload, generateLesson]);

    if (showAllModules || !currentModule) {
        return <AllLessons goToLesson={(moduleIndex: number) => {
            setShowAllModules(false);
            saveProgress(moduleIndex);
        }} />;
    }

    return (
        <div>
            <h2 className="text-2xl font-semibold text-foreground mb-4">Current Lesson ({currentModule})</h2>

            {
                isLoading ? (
                    <LessonSkeleton />
                ) : error ? (
                    <LessonErrorView message={error} onRetry={triggerReload} />

                ) : lesson.length === 0 ? (
                    <p className="text-sm text-foreground/60">
                        No lesson available. Select a language to start learning.
                    </p>

                ) : (
                    <div className="space-y-4">
                        {
                            lesson.map((item, idx) => (
                                <div key={idx} className="p-3 bg-background/50 border border-foreground/10 rounded-lg">
                                    <p className="text-foreground">{idx + 1}. {item.question}</p>

                                    {item.type === "speech" && (
                                        <SpeechPractice targetText={item.answer} langCode={selectedLanguage || "en"} />
                                    )}
                                    {showAnswer && <p className="text-sm text-primary mt-2">{item.answer}</p>}
                                </div>
                            ))
                        }
                        <Button onClick={() => setShowAnswer((prev) => !prev)}>
                            {showAnswer ? "Hide Answer" : "Show Answer"}
                        </Button>
                        <div className="flex w-full justify-between items-center gap-3 mt-20">
                            <Button variant="outline" onClick={checkPreviousLesson}>
                                <ChevronLeftIcon className="w-4 h-4" />
                                Previous Lesson
                            </Button>
                            <Button variant="outline" onClick={goToNextLesson}>
                                Next Lesson
                                <ChevronRightIcon className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                )
            }
        </div>
    );

    function triggerReload() {
        setReload((prev) => !prev);
    }

    function saveProgress(moduleIndex: number) {
        handleUpdateProgress(selectedLanguage!, moduleIndex);
    }

    function checkPreviousLesson() {
        if (!currentModule || currentModule <= 1) return;

        handleUpdateProgress(selectedLanguage!, currentModule - 1);
    }

    function goToNextLesson() {
        if (!currentModule || currentModule >= 20) return;

        handleUpdateProgress(selectedLanguage!, currentModule + 1);
    }

    function handleUpdateProgress(language: string, newModule: number) { // middleman
        updateProgress(language, newModule);
        addLanguageActivity(language, newModule);
    }
}


const AllLessons = ({ goToLesson }: { goToLesson: (moduleIndex: number) => void }) => {
    const { selectedLanguage } = useLanguageStore();

    return (
        <div>
            <h2 className="text-2xl font-semibold text-foreground mb-4">
                All Lessons
            </h2>
            {
                !selectedLanguage ? (
                    <p className="text-sm text-foreground/60">
                        No lesson available. Select a language to start learning.
                    </p>

                ) : (
                    <ul className="space-y-2">
                        {
                            languageModules.map((module) => (
                                <li
                                    key={module.id}
                                    className="p-3 bg-background/50 border border-foreground/10 rounded-lg cursor-pointer hover:bg-primary/10"
                                    onClick={() => goToLesson(module.id)}
                                >
                                    <h3 className="font-semibold montserrat-font-normal text-foreground">{module.title}</h3>
                                    <p className="text-sm text-foreground/60">{module.description}</p>
                                </li>
                            ))
                        }
                    </ul>
                )}
        </div>
    );
};


function LessonErrorView({ message, onRetry }: { message: string; onRetry: () => void }) {
    return (
      <div className="p-4 border border-destructive/40 bg-destructive/10 rounded-lg text-destructive space-y-3">
        <p className="font-medium flex gap-2 items-center">
            <AlertTriangleIcon className="w-5 h-5" />
             Error Loading Lesson
        </p>
        <p className="text-sm opacity-80">{message}</p>

        <Button onClick={onRetry} className="mt-2">
          Reload Lesson
        </Button>
      </div>
    );
  }

function calculateSimilarity(str1: string, str2: string) {
  const clean = (s: string) => s.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()?]/g, "").trim().split(/\s+/);
  const words1 = clean(str1);
  const words2 = clean(str2);
  const matchCount = words1.filter(w => words2.includes(w)).length;
  const maxLen = Math.max(words1.length, words2.length);
  if (maxLen === 0) return 0;
  return Math.round((matchCount / maxLen) * 100);
}

function SpeechPractice({ targetText, langCode }: { targetText: string; langCode: string }) {
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState("");
  const [result, setResult] = useState<string | null>(null);

  const mapLang = (l: string) => (l.length === 2 ? (l === "en" ? "en-US" : `${l}-${l.toUpperCase()}`) : l);

  const handleListen = async () => {
    try {
      await speakText(targetText, mapLang(langCode));
    } catch {
      toast.error("Text-to-speech failed");
    }
  };

  const handleSpeak = async () => {
    setIsListening(true);
    setResult(null);
    setSpokenText("");
    try {
      const res = await listenOnce(mapLang(langCode), 6000);
      setSpokenText(res.transcript);
      const score = calculateSimilarity(res.transcript, targetText);
      if (score >= 75) {
        setResult(`Success! Match Score: ${score}%`);
      } else {
        setResult(`Try again. Match Score: ${score}%`);
      }
    } catch {
      setResult("Speech recognition failed or timed out. Please try again.");
    } finally {
      setIsListening(false);
    }
  };

  return (
    <div className="mt-3 flex flex-col gap-2 p-3 bg-foreground/5 rounded-lg border border-foreground/10">
      <p className="text-xs font-semibold text-foreground/60 uppercase tracking-wider">Pronunciation Practice</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={handleListen}>
          <Volume2 className="w-4 h-4 mr-1" /> Listen
        </Button>
        <Button size="sm" onClick={handleSpeak} disabled={isListening}>
          {isListening ? (
            <Loader2 className="w-4 h-4 animate-spin mr-1" />
          ) : (
            <Mic className="w-4 h-4 mr-1" />
          )}
          {isListening ? "Listening..." : "Speak"}
        </Button>
      </div>
      {spokenText && <p className="text-xs text-foreground/75 mt-1">You said: "{spokenText}"</p>}
      {result && <p className="text-xs font-semibold text-primary mt-1">{result}</p>}
    </div>
  );
}
