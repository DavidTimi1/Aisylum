import { checkAIAvailability, getPrimaryLanguage, rewriteText, AI_APIS } from "@/lib/built-in-ai";
import { rewriteClearlyRemote } from '@/services/remoteAI';

/**
 * Rewrites text more clearly using the local Prompt API if available,
 * otherwise falls back to a remote API endpoint.
 */
export async function rewriteClearly(text: string): Promise<string> {
  const language = await getPrimaryLanguage(text);

  // Check if the AI API is available in the browser
  const availability = await checkAIAvailability(AI_APIS.REWRITER);

  if (availability === 'available') {
    try {
      // Try local model first
      const rewrittenText = await rewriteText(text, { language }, console.log);
      return rewrittenText;

    } catch (err) {
      console.warn('Local rewrite failed unexpectedly:', err);
      return await rewriteClearlyRemote(text, language);
    }

  } else {
    console.warn(`Local AI unavailable (${availability}), using remote fallback.`);
    // Fallback path
    return await rewriteClearlyRemote(text, language);
  }
}
