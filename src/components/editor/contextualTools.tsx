import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Sparkles, Type, Copy, X, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { checkAIAvailability, AI_APIS, proofreadText, rewriteText, type RewriterOptions } from "@/lib/built-in-ai";
import { callRemoteProofreadAPI, callRemoteRewriteAPI } from "@/services/remoteAI";
import { toast } from "sonner";
import { MarkdownText } from "@/components/ui/markdown-text";

interface ContextualToolsProps {
  selectedText: string;
  onClear: () => void;
}

export function ContextualTools({ selectedText, onClear }: ContextualToolsProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleProofread = async () => {
    setLoading(true);
    setResult(null);
    try {
      const availability = await checkAIAvailability(AI_APIS.PROOFREADER);
      if (availability === 'available') {
        const localRes = await proofreadText(selectedText);
        if (localRes && localRes.corrections && localRes.corrections.length > 0) {
          let corrected = selectedText;
          const sorted = [...localRes.corrections].sort((a, b) => b.start - a.start);
          for (const c of sorted) {
            corrected = corrected.slice(0, c.start) + c.correction + corrected.slice(c.end);
          }
          setResult(corrected);
        } else {
          setResult(selectedText);
        }
      } else {
        const remoteRes = await callRemoteProofreadAPI(selectedText);
        setResult(remoteRes);
      }
      toast.success("Proofreading completed!");
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Proofreading failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSimplify = async () => {
    setLoading(true);
    setResult(null);
    try {
      const availability = await checkAIAvailability(AI_APIS.REWRITER);
      if (availability === 'available') {
        const localRes = await rewriteText(selectedText, { length: 'shorter' });
        setResult(localRes);
      } else {
        const remoteRes = await callRemoteRewriteAPI(selectedText, { length: 'shorter' });
        setResult(remoteRes);
      }
      toast.success("Text simplified!");
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Simplification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleChangeTone = async (tone: string) => {
    setLoading(true);
    setResult(null);
    try {
      const availability = await checkAIAvailability(AI_APIS.REWRITER);
      const toneMap: Record<string, RewriterOptions['tone']> = {
        formal: 'more-formal',
        casual: 'more-casual',
      };
      const localTone = toneMap[tone] || 'as-is';
      if (availability === 'available') {
        const localRes = await rewriteText(selectedText, { tone: localTone });
        setResult(localRes);
      } else {
        const remoteRes = await callRemoteRewriteAPI(selectedText, { tone });
        setResult(remoteRes);
      }
      toast.success(`Tone changed to ${tone}!`);
    } catch (err: unknown) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Failed to change tone");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (result) {
      navigator.clipboard.writeText(result);
      toast.success("Copied to clipboard!");
    }
  };

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 lg:bottom-8 z-50 animate-in fade-in slide-in-from-bottom-2 w-[90%] max-w-lg">
      <div className="flex flex-col gap-2 bg-card/95 border border-border shadow-lg p-3 rounded-xl backdrop-blur-md">
        <div className="flex items-center gap-2 justify-between">
          <span className="text-xs text-foreground/50 truncate max-w-[150px]">
            Selection: "{selectedText}"
          </span>
          <Button
            size="icon"
            variant="ghost"
            onClick={onClear}
            className="h-6 w-6 text-foreground/60 hover:text-destructive shrink-0"
            aria-label="Close toolbar"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={handleProofread}
            disabled={loading}
            className="gap-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Proofread
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handleSimplify}
            disabled={loading}
            className="gap-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Simplify
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" className="gap-2" disabled={loading}>
                <Type className="h-4 w-4" />
                Tone
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => handleChangeTone("formal")}>
                Formal
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleChangeTone("professional")}>
                Professional
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleChangeTone("casual")}>
                Casual
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {result && (
          <div className="mt-2 p-3 bg-foreground/5 border border-border/50 rounded-lg text-sm text-foreground space-y-2 max-h-32 overflow-y-auto relative animate-in fade-in slide-in-from-top-1">
            <div className="pr-8">
              <MarkdownText content={result} />
            </div>
            <Button
              size="icon"
              variant="secondary"
              onClick={handleCopy}
              className="absolute top-2 right-2 h-7 w-7"
              title="Copy result"
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
