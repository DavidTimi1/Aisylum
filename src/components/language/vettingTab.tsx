import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { safeCreateChatSession } from "@/stores/useChatSessionStore";
import { extractJsonString } from "@/lib/cleanJSON";
import { toast } from "sonner";
import { MarkdownText } from "@/components/ui/markdown-text";

export function VettingTab() {
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ simplified: string; keywords: string[] } | null>(null);

  const handleVet = async () => {
    setIsLoading(true);
    setError(null);
    setResult(null);

    const systemPrompt = `You are a legal assistant helping refugees and asylum seekers. Simplify the provided document text into easy-to-understand plain language, while preserving all crucial dates, deadlines, and requirements. Also, extract a list of important keywords. You must respond ONLY with a valid JSON object matching this schema:
{
  "simplified": "string containing plain language explanation",
  "keywords": ["array", "of", "important", "keywords", "or", "dates"]
}
Do not write any markdown or extra text before or after the JSON.`;

    try {
      const session = await safeCreateChatSession({
        systemPrompt,
        history: []
      });

      const rawResponse = await session.prompt(inputText);
      const jsonStr = extractJsonString(rawResponse);
      
      if (!jsonStr) {
        throw new Error("Invalid response format received from AI.");
      }

      const parsed = JSON.parse(jsonStr);
      if (!parsed.simplified || !Array.isArray(parsed.keywords)) {
        throw new Error("Simplification response missing required fields.");
      }

      setResult(parsed);
      toast.success("Document vetted and simplified successfully!");
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to vet document. Please try again.");
      toast.error("Vetting failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div className="space-y-3">
        <label className="text-sm font-medium text-foreground">
          Paste Official Text Here
        </label>
        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Paste official documents, legal notices, or government forms here..."
          className="min-h-[200px] text-base w-full p-4 border border-foreground/10 rounded-lg bg-background/50 focus:outline-none focus:ring-2 focus:ring-primary/40"
          disabled={isLoading}
        />
        <Button
          onClick={handleVet}
          disabled={!inputText.trim() || isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              VETTING & SIMPLIFYING...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 mr-2" />
              VET & SIMPLIFY
            </>
          )}
        </Button>
      </div>

      {isLoading && (
        <div className="space-y-4 border border-border/50 rounded-xl p-6 bg-foreground/5 animate-pulse">
          <div className="h-4 bg-foreground/10 rounded w-1/3 mb-4"></div>
          <div className="h-3 bg-foreground/10 rounded w-full"></div>
          <div className="h-3 bg-foreground/10 rounded w-5/6"></div>
          <div className="h-3 bg-foreground/10 rounded w-4/5"></div>
        </div>
      )}

      {error && (
        <div className="p-4 border border-destructive/40 bg-destructive/10 rounded-xl text-destructive flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Vetting Failed</p>
            <p className="text-sm opacity-80">{error}</p>
            <Button onClick={handleVet} variant="outline" size="sm" className="mt-2 text-destructive border-destructive/20 hover:bg-destructive/10">
              Retry
            </Button>
          </div>
        </div>
      )}

      {result && (
        <div className="space-y-4 border border-border rounded-xl p-6 bg-background/50 hover:border-primary/40 transition-colors">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Simplified Version
            </h3>
            <MarkdownText content={result.simplified} className="text-foreground" />
          </div>

          <div className="space-y-2 pt-4 border-t border-border">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-primary" />
              Official Keywords & Requirements
            </h3>
            <div className="flex flex-wrap gap-2">
              {result.keywords.map((keyword) => (
                <span
                  key={keyword}
                  className="px-2 py-1 bg-primary/10 text-primary rounded-md text-xs font-medium"
                >
                  {keyword}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
