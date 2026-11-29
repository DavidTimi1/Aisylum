import {
  NAME_PARTICLES,
  RELATION_WORDS,
  SALUTATION_WORDS,
  STREET_COMPOUND_DE,
  STREET_PREFIX_NUMBER_FIRST,
  STREET_PREFIX_NUMBER_LAST,
  STREET_SUFFIX_EN,
  TITLE_WORDS,
  UNIT_WORDS_EN,
  ciAlternation,
  isOrgLikeLine,
  isSalutationStop,
  isTitle,
  labelCandidates,
  normalizeText,
  type FieldCategory,
} from "./lexicon.ts";

export type RedactionCategory =
  | "NAME"
  | "CASE_ID"
  | "DOB"
  | "ADDRESS"
  | "PHONE"
  | "EMAIL"
  | "CUSTOM";

export interface RedactionItem {
  id: string;
  placeholder: string; // e.g., "[NAME_1]", "[CASE_ID_1]"
  original: string;
  category: RedactionCategory;
  source: "regex" | "nano" | "user";
  enabled: boolean;
}

const CATEGORY_LABELS: Record<RedactionCategory, string> = {
  NAME: "Full Name",
  CASE_ID: "Case / ID Number",
  DOB: "Date of Birth",
  ADDRESS: "Street Address",
  PHONE: "Phone Number",
  EMAIL: "Email Address",
  CUSTOM: "User Masked Detail",
};

export function getCategoryLabel(cat: RedactionCategory): string {
  return CATEGORY_LABELS[cat] || "Personal Detail";
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Recomputes maskedText from originalText given the current list of RedactionItems.
 * Longer original strings are replaced first so partial overlaps don't corrupt tokens.
 */
export function applyRedactionItems(
  originalText: string,
  items: RedactionItem[]
): string {
  let result = originalText;
  const active = items
    .filter((i) => i.enabled && i.original.trim().length > 1)
    .sort((a, b) => b.original.length - a.original.length);

  for (const item of active) {
    const pattern = new RegExp(escapeRegExp(item.original), "gi");
    result = result.replace(pattern, item.placeholder);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Generic pattern building blocks                                      */
/* ------------------------------------------------------------------ */

const NAME_TOKEN = String.raw`(?:\p{Lu}[\p{L}'’-]+|\p{Lu}\.)`;
const NAME_LINK = String.raw`(?:de|del|della|di|da|van|von|der|den|al|el|bin|ibn|le|la|du|des)`;
const NAME_SEQ = String.raw`${NAME_TOKEN}(?:[ \t]+(?:${NAME_LINK}[ \t]+)?${NAME_TOKEN}){0,3}`;
const TITLES_CASE_SENSITIVE = TITLE_WORDS.map(escapeRegExp).join("|");
const TITLES_ANY_CASE = ciAlternation(TITLE_WORDS);

const DATE_WRITTEN = String.raw`\d{1,2}(?:st|nd|rd|th|\.|er)?[ \t]+(?:de[ \t]+)?\p{L}{3,}\.?(?:[ \t]+de)?[ \t]+\d{4}|\p{L}{3,}\.?[ \t]+\d{1,2}(?:st|nd|rd|th)?,?[ \t]+\d{4}`;
const DATE_NUMERIC = String.raw`\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2}`;
const BIRTH_YEARS = String.raw`(?:19[2-9]\d|200\d|201[0-2])`;

const EMAIL_RE = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;
const IBAN_RE = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g;

/** "<anything>number/nummer/numéro/Nr/No/Case/Ref ..." followed by a token containing a digit. */
const INLINE_ID_RE = new RegExp(
  String.raw`(?<![\p{L}])(?:\p{L}*(?:nummer|number|numéro|número|numero|numer)|case|file|reference|ref|application|claim|dossier|aktenzeichen|az|expediente|nr|no)\.?[ \t]*[:#]?[ \t]*((?=[\p{L}\p{N}/-]*\d)[\p{L}\p{N}][\p{L}\p{N}/-]{4,24})(?![\p{L}\p{N}])`,
  "dgiu"
);
/** Uppercase letters + digits joined by - or / (e.g. XX-123-456, AB-2026-12345-C). */
const ID_SEPARATED_RE =
  /\b(?=[A-Z0-9/-]*\d)(?=[A-Z0-9/-]*[A-Z])[A-Z0-9]{1,6}(?:[-/][A-Z0-9]{1,12}){1,4}\b/g;
/** One 8-24 char token mixing uppercase letters and digits (e.g. ABC123456789). */
const ID_MIXED_RE =
  /\b(?=[A-Z0-9]{8,24}\b)(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,24}\b/g;
/** Year-prefixed or sequence numbers such as 2026/448192 (but never 12/2026). */
const ID_SLASH_RE = /\b(?:\d{4,6}\/\d{3,8}|\d{2,3}\/\d{5,8})\b/g;
const ID_LONG_DIGITS_RE = /(?<![\p{L}\p{N}.,/-])\d{9,}(?![\p{L}\p{N}])/gu;
const ID_IGNORE_PREFIX = /^(?:COVID|ISO|IEC|DIN|RFC|SARS|HTTP)/;

const DOB_CONTEXT_RE = new RegExp(
  String.raw`(?<![\p{L}])(?:born(?:[ \t]+on)?|dob|date[ \t]+of[ \t]+birth|geboren(?:[ \t]+am)?|geb\.|né(?:e)?[ \t]+le|nac(?:ido|ió|ida)[ \t]+el|nat[ao][ \t]+il)[ \t]*[:.-]?[ \t]*(${DATE_NUMERIC}|${DATE_WRITTEN})`,
  "dgiu"
);
const DATE_HISTORIC_NUMERIC_RE = new RegExp(
  String.raw`\b(?:\d{1,2}[./-]\d{1,2}[./-]${BIRTH_YEARS}|${BIRTH_YEARS}-\d{2}-\d{2})\b`,
  "g"
);
const DATE_HISTORIC_WRITTEN_RE = new RegExp(
  String.raw`\b(?:\d{1,2}(?:st|nd|rd|th|\.|er)?[ \t]+(?:de[ \t]+)?\p{L}{3,}\.?(?:[ \t]+de)?[ \t]+${BIRTH_YEARS}|\p{L}{3,}\.?[ \t]+\d{1,2}(?:st|nd|rd|th)?,?[ \t]+${BIRTH_YEARS})\b`,
  "gu"
);

const PHONE_INTL_RE =
  /(?<![\p{L}\p{N}+-])(?:\+|00)\d[\d\s().-]{6,18}\d(?![\p{L}\p{N}])/gu;
const PHONE_GROUPED_RE =
  /(?<![\p{L}\p{N}+/-])\(?\d{2,5}\)?[\s.-]\d{3,4}[\s.-]\d{3,4}(?![\p{L}\p{N}/-])/gu;

const ADDRESS_EN_RE = new RegExp(
  String.raw`(?:(?:${UNIT_WORDS_EN.join("|")})[ \t]+[\w-]+,[ \t]*)?\d{1,5}[A-Za-z]?(?:[-/]\d{1,4})?[ \t]+(?:\p{Lu}[\p{L}'’.-]*[ \t]+){1,3}(?:${ciAlternation(STREET_SUFFIX_EN)})\b\.?(?:,?[ \t]*(?:${ciAlternation(UNIT_WORDS_EN)})\.?[ \t]*#?[\w-]+)?`,
  "gu"
);
const STREET_PARTICLES = String.raw`(?:de[ \t]+la|de[ \t]+l['’]|de|du|des|del|della|di|da|d['’])`;
const ADDRESS_ROMANCE_NUMBER_FIRST_RE = new RegExp(
  String.raw`\d{1,4}(?:[ \t]?(?:bis|ter))?,?[ \t]+(?:${ciAlternation(STREET_PREFIX_NUMBER_FIRST)})[ \t]+(?:${STREET_PARTICLES}[ \t]*)?\p{Lu}[\p{L}'’-]*(?:[ \t]+(?:(?:de|du|des|la|le|les|del|della|di)[ \t]+)?\p{Lu}[\p{L}'’-]*){0,2}`,
  "gu"
);
const ADDRESS_PREFIX_NUMBER_LAST_RE = new RegExp(
  String.raw`(?<![\p{L}])(?:${ciAlternation(STREET_PREFIX_NUMBER_LAST)})[ \t]+(?:(?:de[ \t]+la|de|del|della|di|da)[ \t]+)?[\p{L}'’.-]+(?:[ \t]+\p{Lu}[\p{L}'’-]*){0,2},?[ \t]*(?:n[°ºo.]*[ \t]*)?\d{1,4}(?:[/-]\d{1,4})?[A-Za-z]?(?![\p{L}\p{N}])`,
  "gu"
);
const ADDRESS_DE_COMPOUND_RE = new RegExp(
  String.raw`(?<![\p{L}])\p{Lu}[\p{L}-]*(?:${ciAlternation(STREET_COMPOUND_DE)})[ \t]+\d{1,4}[ \t]?[A-Za-z]?(?![\p{L}\p{N}])`,
  "gu"
);
const ADDRESS_DE_SEPARATE_RE =
  /(?<![\p{L}])(?:\p{Lu}[\p{L}-]+[ \t]+)?(?:Straße|Strasse|Str\.)[ \t]+\d{1,4}[ \t]?[A-Za-z]?(?![\p{L}\p{N}])/gu;
const POSTCODE_RES = [
  /(?<![\p{L}\p{N}-])\d{5}[ \t]+\p{Lu}[\p{L}'’-]+(?:[ -]\p{Lu}[\p{L}'’-]+)?/gu, // 5-digit postcode + city (DE/FR/ES/IT)
  /\b[A-Z]{1,2}\d[A-Z\d]?[ ]?\d[A-Z]{2}\b/g, // UK
  /(?<![\p{L}\p{N}-])\d{2}-\d{3}[ \t]+\p{Lu}[\p{L}'’-]+/gu, // PL
  /\b[A-Z]\d[A-Z][ ]?\d[A-Z]\d\b/g, // CA
  /\b[A-Z]{2}[ ]+\d{5}(?:-\d{4})?\b/g, // US state + ZIP
];

const SALUTATION_NAME_RE = new RegExp(
  String.raw`(?<![\p{L}])(?:${ciAlternation(SALUTATION_WORDS)})[ \t]+(?:(?:${TITLES_ANY_CASE})\.?[ \t]+)?(${NAME_SEQ})`,
  "dgu"
);
const TITLE_NAME_RE = new RegExp(
  String.raw`(?<![\p{L}])(?:${TITLES_CASE_SENSITIVE})\.?(?:[ \t]+|[ \t]*\n[ \t]*)(${NAME_SEQ})`,
  "dgu"
);
const RELATION_NAME_RE = new RegExp(
  String.raw`(?<![\p{L}])(?:${ciAlternation(RELATION_WORDS)})[ \t]+(${NAME_SEQ})`,
  "dgu"
);

function isDateLike(value: string): boolean {
  const v = value.trim();
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(v) ||
    /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(v) ||
    /^\d{1,2}[./]\d{4}$/.test(v) ||
    new RegExp(`^(?:${DATE_WRITTEN})$`, "u").test(v)
  );
}

function isPlausibleName(captured: string): boolean {
  const tokens = captured.split(/[ \t]+/);
  const first = tokens[0] ?? "";
  if (!first || isSalutationStop(first) || isTitle(first)) return false;
  return tokens.every((t) => !isTitle(t) && !isSalutationStop(t));
}

function toCategory(cat: FieldCategory): RedactionCategory {
  return cat === "ID" ? "CASE_ID" : cat;
}

/** Validates a labelled value and returns the sub-range that should be masked. */
function pickFieldValue(
  cat: FieldCategory,
  value: string
): { offset: number; length: number } | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const offset = value.indexOf(trimmed);
  const whole = { offset, length: trimmed.length };

  switch (cat) {
    case "EMAIL":
      return trimmed.includes("@") ? whole : null;
    case "PHONE":
      return (trimmed.match(/\d/g)?.length ?? 0) >= 6 && trimmed.length <= 30
        ? whole
        : null;
    case "DOB":
      return /\d/.test(trimmed) && trimmed.length <= 40 ? whole : null;
    case "ID": {
      if (!/\d/.test(trimmed) || isDateLike(trimmed)) return null;
      const tokens = trimmed.split(/\s+/);
      if (tokens.length <= 3 && trimmed.length <= 40) return whole;
      const token = tokens.find((t) => /\d/.test(t) && !isDateLike(t));
      return token
        ? { offset: offset + trimmed.indexOf(token), length: token.length }
        : null;
    }
    case "NAME": {
      if (/\d/.test(trimmed) || trimmed.length > 60) return null;
      const words = trimmed.split(/\s+/);
      if (words.length > 5) return null;
      const looksLikeName = words.every(
        (w) => /^\p{Lu}/u.test(w) || NAME_PARTICLES.has(normalizeText(w))
      );
      if (!looksLikeName || isSalutationStop(words[0])) return null;
      return whole;
    }
    case "ADDRESS":
      return trimmed.length >= 5 && trimmed.length <= 100 && /\p{L}/u.test(trimmed)
        ? whole
        : null;
  }
}

function appearsInLowercase(text: string, word: string): boolean {
  const pattern = new RegExp(
    String.raw`(?<![\p{L}])${escapeRegExp(word.toLowerCase())}(?![\p{L}])`,
    "u"
  );
  return pattern.test(text);
}

/**
 * Deterministic local pass that recognises *kinds* of personal data rather than
 * the contents of any specific letter:
 *   1. "Label: value" fields (multilingual label vocabulary + value validation)
 *   2. emails, IBANs, identifier shapes, birth dates, phone numbers
 *   3. street addresses, postcodes and unlabelled recipient blocks
 *   4. names from salutations, titles and family-relation context
 *   5. name propagation to every other mention, skipping words that also
 *      appear in lowercase (i.e. ordinary vocabulary)
 * Procedural deadlines are never masked: only dates in plausible birth years
 * or dates introduced by a birth keyword are treated as personal.
 */
export function extractRegexRedactions(text: string): RedactionItem[] {
  const found: Array<{
    original: string;
    category: RedactionCategory;
    source: "regex";
  }> = [];
  const seen = new Set<string>();
  const claimed: Array<[number, number]> = [];
  const addressAnchors: number[] = [];

  const addItem = (original: string, category: RedactionCategory) => {
    const key = original.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ original, category, source: "regex" });
  };

  const claim = (
    rawStart: number,
    rawEnd: number,
    category: RedactionCategory
  ): boolean => {
    let start = rawStart;
    let end = rawEnd;
    while (start < end && /\s/.test(text[start])) start += 1;
    while (end > start && /[\s.,;:!?)"'”»]/.test(text[end - 1])) end -= 1;
    if (end - start < 3) return false;
    if (claimed.some(([a, b]) => start < b && end > a)) return false;
    claimed.push([start, end]);
    addItem(text.slice(start, end), category);
    return true;
  };

  const scan = (
    re: RegExp,
    category: RedactionCategory,
    options: { group?: number; accept?: (value: string) => boolean; anchor?: boolean } = {}
  ) => {
    const { group = 0, accept, anchor = false } = options;
    for (const m of text.matchAll(re)) {
      const range: [number, number] | undefined =
        group === 0
          ? [m.index, m.index + m[0].length]
          : (m.indices?.[group] as [number, number] | undefined);
      if (!range) continue;
      const value = text.slice(range[0], range[1]);
      if (accept && !accept(value)) continue;
      if (anchor) addressAnchors.push(range[0]);
      claim(range[0], range[1], category);
    }
  };

  // 1. "Label: value" lines
  const labelledLine =
    /^[ \t]*[-•*]?[ \t]*([^\n:：]{2,45}?)[ \t]*[:：][ \t]*(\S[^\n]*)$/gmu;
  for (const m of text.matchAll(labelledLine)) {
    const candidates = labelCandidates(m[1]);
    if (candidates.length === 0) continue;
    const value = m[2];
    const valueStart = m.index + m[0].length - value.length;
    for (const cat of candidates) {
      const picked = pickFieldValue(cat, value);
      if (!picked) continue;
      claim(
        valueStart + picked.offset,
        valueStart + picked.offset + picked.length,
        toCategory(cat)
      );
      break;
    }
  }

  // 2. Contact points, identifiers, dates
  scan(EMAIL_RE, "EMAIL");
  scan(INLINE_ID_RE, "CASE_ID", {
    group: 1,
    accept: (v) => !isDateLike(v) && !ID_IGNORE_PREFIX.test(v),
  });
  scan(IBAN_RE, "CASE_ID");
  scan(ID_SEPARATED_RE, "CASE_ID", {
    accept: (v) => v.length >= 6 && !ID_IGNORE_PREFIX.test(v),
  });
  scan(ID_MIXED_RE, "CASE_ID", { accept: (v) => !ID_IGNORE_PREFIX.test(v) });
  scan(ID_SLASH_RE, "CASE_ID");
  scan(DOB_CONTEXT_RE, "DOB", { group: 1 });
  scan(DATE_HISTORIC_NUMERIC_RE, "DOB");
  scan(DATE_HISTORIC_WRITTEN_RE, "DOB");
  scan(PHONE_INTL_RE, "PHONE");
  scan(PHONE_GROUPED_RE, "PHONE");
  scan(ID_LONG_DIGITS_RE, "CASE_ID");

  // 3. Addresses
  for (const re of [
    ADDRESS_EN_RE,
    ADDRESS_ROMANCE_NUMBER_FIRST_RE,
    ADDRESS_PREFIX_NUMBER_LAST_RE,
    ADDRESS_DE_COMPOUND_RE,
    ADDRESS_DE_SEPARATE_RE,
  ]) {
    scan(re, "ADDRESS", { anchor: true });
  }
  for (const re of POSTCODE_RES) scan(re, "ADDRESS", { anchor: true });

  // 4. Names from context
  const nameScan = (re: RegExp) =>
    scan(re, "NAME", { group: 1, accept: isPlausibleName });
  nameScan(SALUTATION_NAME_RE);
  nameScan(TITLE_NAME_RE);
  nameScan(RELATION_NAME_RE);

  // Unlabelled recipient block: a name-like line directly above an address line.
  for (const anchor of addressAnchors) {
    const lineStart = text.lastIndexOf("\n", anchor - 1) + 1;
    if (lineStart <= 1) continue;
    const prevEnd = lineStart - 1;
    const prevStart = text.lastIndexOf("\n", prevEnd - 1) + 1;
    const prevLine = text.slice(prevStart, prevEnd).replace(/\r$/, "");
    const trimmed = prevLine.trim();
    if (trimmed.length < 3 || trimmed.length > 40 || /\d/.test(trimmed)) continue;
    if (isOrgLikeLine(trimmed)) continue;

    const words = trimmed.split(/[ \t]+/);
    const nameWords = words.filter((w) => !isTitle(w));
    const droppedTitle = nameWords.length < words.length;
    if (nameWords.length < (droppedTitle ? 1 : 2) || nameWords.length > 4) continue;
    const nameLike = nameWords.every(
      (w) => /^(?:\p{Lu}[\p{L}'’-]+|\p{Lu}\.)$/u.test(w) || NAME_PARTICLES.has(normalizeText(w))
    );
    if (!nameLike || !isPlausibleName(nameWords.join(" "))) continue;

    const nameText = nameWords.join(" ");
    const offsetInLine = prevLine.indexOf(nameWords[0]);
    const start = prevStart + offsetInLine;
    claim(start, start + nameText.length, "NAME");
  }

  // 5. Propagate names to every other mention
  const fullNames = found.filter((f) => f.category === "NAME").map((f) => f.original);
  for (const full of fullNames) {
    const parts = full
      .split(/\s+/)
      .flatMap((w) => [
        w,
        ...(w.includes("-") ? w.split("-").filter((p) => p.length >= 4) : []),
      ]);
    for (const raw of parts) {
      const part = raw.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
      if (part.length < 3 || !/^\p{Lu}/u.test(part)) continue;
      if (NAME_PARTICLES.has(normalizeText(part)) || isTitle(part)) continue;
      if (isSalutationStop(part) || appearsInLowercase(text, part)) continue;
      addItem(part, "NAME");
    }
  }

  return assignPlaceholders(found);
}

export function assignPlaceholders(
  rawItems: Array<{
    original: string;
    category: RedactionCategory;
    source: "regex" | "nano" | "user";
  }>
): RedactionItem[] {
  const counts: Record<RedactionCategory, number> = {
    NAME: 0,
    CASE_ID: 0,
    DOB: 0,
    ADDRESS: 0,
    PHONE: 0,
    EMAIL: 0,
    CUSTOM: 0,
  };

  return rawItems.map((item, idx) => {
    counts[item.category] += 1;
    const num = counts[item.category];
    return {
      id: `redact_${idx}_${Date.now()}`,
      placeholder: `[${item.category}_${num}]`,
      original: item.original,
      category: item.category,
      source: item.source,
      enabled: true,
    };
  });
}

/**
 * Adds a user-specified word or phrase to the redaction list and recomputes placeholders.
 */
export function addCustomRedaction(
  originalText: string,
  currentItems: RedactionItem[],
  termToMask: string,
  category: RedactionCategory = "CUSTOM"
): { items: RedactionItem[]; maskedText: string } {
  const cleaned = termToMask.trim();
  if (!cleaned) {
    return {
      items: currentItems,
      maskedText: applyRedactionItems(originalText, currentItems),
    };
  }

  const existingIdx = currentItems.findIndex(
    (i) => i.original.toLowerCase() === cleaned.toLowerCase()
  );

  let nextItems: RedactionItem[];
  if (existingIdx >= 0) {
    nextItems = currentItems.map((item, idx) =>
      idx === existingIdx ? { ...item, enabled: true } : item
    );
  } else {
    const categoryCount =
      currentItems.filter((i) => i.category === category).length + 1;
    const newItem: RedactionItem = {
      id: `redact_user_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      placeholder: `[${category}_${categoryCount}]`,
      original: cleaned,
      category,
      source: "user",
      enabled: true,
    };
    nextItems = [...currentItems, newItem];
  }

  return {
    items: nextItems,
    maskedText: applyRedactionItems(originalText, nextItems),
  };
}

/**
 * Replaces placeholders like `[NAME_1]`, `[CASE_ID_1]` with their real values 100% locally on the device.
 */
export function rehydrateText(
  textWithPlaceholders: string,
  items: RedactionItem[]
): string {
  if (!textWithPlaceholders) return "";
  let rehydrated = textWithPlaceholders;
  for (const item of items) {
    if (!item.enabled) continue;
    const pattern = new RegExp(escapeRegExp(item.placeholder), "gi");
    rehydrated = rehydrated.replace(pattern, item.original);
  }
  return rehydrated;
}
