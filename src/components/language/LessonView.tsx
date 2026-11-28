import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { languageModules, supportedLanguages } from "@/lib/languageModules";
import { useLanguageStore } from "@/stores/languageStore";
import { AlertTriangleIcon, ChevronLeftIcon, ChevronRightIcon, Volume2, Mic, Loader2, RefreshCw, ListIcon } from "lucide-react";
import useActivityStore from "@/stores/activityStore";
import { errorToast } from "@/hooks/use-toast";
import { LessonSkeleton } from "./LessonsSkeleton";
import { speakText, listenOnce } from "@/lib/speech";
import { toast } from "sonner";
import { MarkdownText } from "@/components/ui/markdown-text";

export default function LessonView() {
    const [showAnswer, setShowAnswer] = useState(false);
    const {
        selectedLanguage,
        languages,
        updateProgress,
        savedLessons,
        generatingLessons,
        lessonErrors,
        ensureLesson,
    } = useLanguageStore();

    const currentModule = languages.find((l) => l.languageCode === selectedLanguage)?.currentModule;
    const [showAllModules, setShowAllModules] = useState(false);
    const { addLanguageActivity } = useActivityStore();

    const lessonKey = selectedLanguage && currentModule ? `${selectedLanguage}-${currentModule}` : "";
    const lesson = lessonKey ? savedLessons[lessonKey] || [] : [];
    const isLoading = lessonKey ? !!generatingLessons[lessonKey] : false;
    const error = lessonKey ? lessonErrors[lessonKey] || "" : "";

    const currentModuleMeta = languageModules.find((m) => m.id === currentModule);
    const selectedLanguageName = selectedLanguage ? supportedLanguages[selectedLanguage] : undefined;

    useEffect(() => {
        if (selectedLanguage && currentModule) {
            ensureLesson(selectedLanguage, currentModule).catch((err: unknown) => {
                const msg = err instanceof Error ? err.message : "An unexpected error occurred while loading the lesson.";
                errorToast("Error Generating Lesson", msg);
            });
        }
    }, [selectedLanguage, currentModule, ensureLesson]);

    if (showAllModules || !currentModule) {
        return <AllLessons goToLesson={(moduleIndex: number) => {
            setShowAllModules(false);
            saveProgress(moduleIndex);
        }} />;
    }

    return (
        <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                    <h2 className="text-2xl font-semibold text-foreground">
                        Lesson {currentModule}{currentModuleMeta ? `: ${currentModuleMeta.title}` : ""}
                    </h2>
                    {currentModuleMeta && (
                        <p className="text-sm text-foreground/60 mt-0.5">{currentModuleMeta.description}</p>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAllModules(true)}
                    >
                        <ListIcon className="w-4 h-4 mr-1.5" />
                        All Modules
                    </Button>
                    {lesson.length > 0 && !isLoading && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={triggerReload}
                            title="Regenerate new questions for this lesson"
                        >
                            <RefreshCw className="w-4 h-4 mr-1.5" />
                            Regenerate
                        </Button>
                    )}
                </div>
            </div>

            {
                isLoading ? (
                    <LessonSkeleton
                        moduleTitle={currentModuleMeta?.title}
                        languageName={selectedLanguageName}
                    />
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
                                    <div className="text-foreground flex gap-1.5 items-baseline">
                                        <span className="font-medium shrink-0">{idx + 1}.</span>
                                        <MarkdownText content={item.question} className="flex-1" />
                                    </div>

                                    {item.type === "speech" && (
                                        <SpeechPractice targetText={item.answer} langCode={selectedLanguage || "en"} />
                                    )}
                                    {showAnswer && (
                                        <div className="text-sm text-primary mt-2">
                                            <MarkdownText content={item.answer} />
                                        </div>
                                    )}
                                </div>
                            ))
                        }
                        <Button onClick={() => setShowAnswer((prev) => !prev)}>
                            {showAnswer ? "Hide Answer" : "Show Answer"}
                        </Button>
                        <div className="flex w-full justify-between items-center gap-3 mt-20">
                            <Button variant="outline" onClick={checkPreviousLesson} disabled={currentModule <= 1}>
                                <ChevronLeftIcon className="w-4 h-4" />
                                Previous Lesson
                            </Button>
                            <Button variant="outline" onClick={goToNextLesson} disabled={currentModule >= 20}>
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
        if (!selectedLanguage || !currentModule) return;
        ensureLesson(selectedLanguage, currentModule, true).catch((err: unknown) => {
            const msg = err instanceof Error ? err.message : "An unexpected error occurred while loading the lesson.";
            errorToast("Error Generating Lesson", msg);
        });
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
    const { selectedLanguage, savedLessons, generatingLessons } = useLanguageStore();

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
                            languageModules.map((module) => {
                                const key = `${selectedLanguage}-${module.id}`;
                                const isSaved = !!savedLessons[key]?.length;
                                const isGenerating = !!generatingLessons[key];

                                return (
                                    <li
                                        key={module.id}
                                        className="p-3 bg-background/50 border border-foreground/10 rounded-lg cursor-pointer hover:bg-primary/10 flex items-center justify-between gap-3"
                                        onClick={() => goToLesson(module.id)}
                                    >
                                        <div>
                                            <h3 className="font-semibold montserrat-font-normal text-foreground">
                                                {module.id}. {module.title}
                                            </h3>
                                            <p className="text-sm text-foreground/60">{module.description}</p>
                                        </div>

                                        {isGenerating ? (
                                            <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium flex items-center gap-1.5 shrink-0">
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                Preparing...
                                            </span>
                                        ) : isSaved ? (
                                            <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium shrink-0">
                                                Saved
                                            </span>
                                        ) : null}
                                    </li>
                                );
                            })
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
