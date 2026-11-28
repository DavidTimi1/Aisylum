import { useState } from "react";
import { Button } from "@/components/ui/button";
import { errorToast } from "@/hooks/use-toast";
import { autoTranslate, useLanguageStore } from "@/stores/languageStore";
import { ChevronDownIcon, ChevronUpIcon, Loader2Icon, MicIcon, Volume2Icon } from "lucide-react";
import { listenOnce, speakText } from "@/lib/speech";
import { toast } from "sonner";
import { MarkdownText } from "@/components/ui/markdown-text";

export default function TranslatorPanel() {
  const [input, setInput] = useState("");
  const [translation, setTranslation] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { dictionary, storeInDictionary } = useLanguageStore();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [isListening, setIsListening] = useState(false);

  const toggleOpen = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <div>
      <h2 className="text-2xl font-semibold text-foreground mb-4 montserrat-font">Translator</h2>
      <div className="mb-4">
        <textarea
          className="textarea w-full mb-2 border rounded-lg p-4 bg-background/50 focus:outline-none focus:ring-2 focus:ring-primary/40"
          placeholder="Enter text to translate..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <div className="flex gap-2">
          <Button onClick={handleTranslate} disabled={isLoading || !input}>
            {isLoading ? (
              <Loader2Icon className="w-5 h-5 animate-spin mr-1" />
            ) : null}
            Translate to English
          </Button>
          <Button variant="outline" onClick={handleVoiceInput} disabled={isListening}>
            {isListening ? (
              <Loader2Icon className="w-5 h-5 animate-spin mr-1" />
            ) : (
              <MicIcon className="w-5 h-5 mr-1" />
            )}
            {isListening ? "Listening..." : "Voice Input"}
          </Button>
        </div>
      </div>
      {translation && (
        <div className="p-4 bg-background/50 border border-foreground/10 rounded-lg flex items-center justify-between gap-4">
          <div className="text-foreground flex-1">
            <MarkdownText content={translation} />
          </div>
          <Button variant="ghost" size="icon" onClick={handlePlayTranslation} className="shrink-0">
            <Volume2Icon className="w-5 h-5" />
          </Button>
        </div>
      )}

      <h3 className="text-xl font-semibold text-foreground mt-6 mb-4 montserrat-font">Dictionary</h3>
      <ul className="space-y-2">
        {dictionary.map((entry, idx) => (
        <li
          key={idx}
          className="p-3 bg-background/50 border border-foreground/10 rounded-lg"
        >
          <button
            onClick={() => toggleOpen(idx)}
            className="flex justify-between items-center w-full text-left"
          >
            <div>
              <span className="font-medium">{entry.original}</span>
              <span className="ml-2 text-sm text-muted-foreground">
                [{entry.languageCode}]
              </span>
            </div>
            {openIndex === idx ? (
              <ChevronUpIcon className="w-4 h-4" />
            ) : (
              <ChevronDownIcon className="w-4 h-4" />
            )}
          </button>

          {openIndex === idx && (
            <div className="mt-2 text-sm text-muted-foreground border-t border-foreground/10 pt-2">
              {entry.translation}
            </div>
          )}
        </li>
        ))}
      </ul>
    </div>
  );

  async function handleVoiceInput() {
    setIsListening(true);
    try {
      const res = await listenOnce("en-US", 5000);
      setInput((prev) => (prev ? prev + " " + res.transcript : res.transcript));
      toast.success("Voice captured!");
    } catch {
      toast.error("Speech recognition failed or timed out.");
    } finally {
      setIsListening(false);
    }
  }

  async function handlePlayTranslation() {
    if (!translation) return;
    try {
      await speakText(translation, "en-US");
    } catch {
      toast.error("Text-to-speech failed");
    }
  }

  async function handleTranslate() {
    if (!input) return 
    setIsLoading(true);

    try {
      const translationPair = await autoTranslate(input, 'en')
      setTranslation( translationPair.translation );
      storeInDictionary({ original: input, ...translationPair });
      setInput("");

    } catch (error) {
      errorToast("Error Translating", (error as Error).message)

    } finally {
      setIsLoading(false);
    }
  }
}
