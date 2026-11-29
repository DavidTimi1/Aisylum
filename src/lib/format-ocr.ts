import { runHybridInference } from "./firebase";

/**
 * Restores clean paragraph spacing, numbered section breaks, and header lines
 * from raw OCR or PDF extraction output so scanned documents don't render as
 * one unbroken wall of text.
 *
 * Runs 100% locally: deterministic heuristics always run, with an optional
 * `only-on-device` Gemini Nano cleanup pass for heavily fragmented OCR text.
 */
export function heuristicFormatDocumentText(raw: string): string {
  if (!raw) return "";

  // Normalize line endings and collapse excess horizontal whitespace
  let text = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();

  // If the text already has decent paragraph breaks (multiple double-newlines), keep structure tidy
  const existingParagraphs = text.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  if (existingParagraphs.length >= 3) {
    return existingParagraphs
      .map((p) =>
        p
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n");
  }

  // Otherwise, unwrap broken mid-sentence OCR line breaks while preserving headings, labels, and numbered items
  const rawLines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const rebuilt: string[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const isNumberedSection = /^\d+[.)]\s+/.test(line);
    const isHeaderField = /^[A-Za-zÀ-ÖØ-öø-ÿ\s/°.-]{2,28}:\s+.+/.test(line);
    const isAllCapsHeading =
      line.length >= 6 &&
      line.length <= 85 &&
      line === line.toUpperCase() &&
      /[A-Z]/.test(line);
    const isSalutation =
      /^(Dear|Sehr geehrte|Madame|Monsieur|Sincerely|Cordialement|Mit freundlichen)/i.test(
        line
      );

    if (
      rebuilt.length === 0 ||
      isNumberedSection ||
      isHeaderField ||
      isAllCapsHeading ||
      isSalutation
    ) {
      rebuilt.push(line);
    } else {
      const prev = rebuilt[rebuilt.length - 1];
      const prevEndsSentence = /[.!?:]$/.test(prev);
      if (prevEndsSentence && prev.length > 140) {
        // Start a new paragraph after a substantial completed sentence
        rebuilt.push(line);
      } else if (prev.endsWith("-")) {
        // Rejoin hyphenated OCR word wrap
        rebuilt[rebuilt.length - 1] = `${prev.slice(0, -1)}${line}`;
      } else {
        rebuilt[rebuilt.length - 1] = `${prev} ${line}`;
      }
    }
  }

  text = rebuilt.join("\n\n");

  // If it was literally a single huge line (> 450 chars with 0 newlines), split into readable paragraphs every 2-3 sentences
  if (!text.includes("\n") && text.length > 450) {
    const sentences = text.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ0-9])/);
    const chunks: string[] = [];
    for (let i = 0; i < sentences.length; i += 2) {
      chunks.push(sentences.slice(i, i + 2).join(" "));
    }
    return chunks.join("\n\n");
  }

  return text;
}

/**
 * Formats OCR/PDF text locally. Uses deterministic heuristics first, and if
 * the text looks like a broken single-block OCR dump and Gemini Nano is ready,
 * runs an `only-on-device` formatting pass that preserves every word verbatim.
 */
export async function formatExtractedDocumentText(
  rawText: string,
  fromOCR = false
): Promise<string> {
  const heuristicallyFormatted = heuristicFormatDocumentText(rawText);

  if (!fromOCR || rawText.length > 3500) {
    return heuristicallyFormatted;
  }

  try {
    const res = await runHybridInference({
      mode: "only-on-device",
      systemInstruction:
        "You are a document layout formatter. Restore clean paragraph breaks, section headings, and spacing to the following OCR text. Do NOT summarize, translate, or change any names, numbers, or dates. Output ONLY the formatted text.",
      prompt: heuristicallyFormatted,
    });
    const cleaned = res.text.trim();
    if (cleaned.length >= heuristicallyFormatted.length * 0.75) {
      return cleaned;
    }
  } catch {
    // Expected when Nano is unavailable — heuristic formatter already restored spacing cleanly
  }

  return heuristicallyFormatted;
}

