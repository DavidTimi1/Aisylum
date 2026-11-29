/**
 * Shared, language-agnostic vocabulary used by the redaction engine.
 * Keep every list here (instead of scattering word lists across files) so the
 * detectors stay generic: they describe *kinds* of fields, titles, and street
 * words in many languages, never the contents of any particular letter.
 */

export type FieldCategory = "EMAIL" | "PHONE" | "DOB" | "ID" | "NAME" | "ADDRESS";

/** Lowercase, strip accents, and fold ß so keywords match across diacritics. */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ß/g, "ss");
}

/**
 * Builds a case-insensitive regex fragment for a literal word without relying on
 * the `i` flag (which would also make `\p{Lu}` match lowercase letters).
 */
export function ci(word: string): string {
  return [...word]
    .map((ch) => {
      if (ch === " ") return String.raw`[ \t]+`;
      const lower = ch.toLowerCase();
      const upper = ch.toUpperCase();
      if (lower !== upper) return `[${lower}${upper}]`;
      return /[.*+?^${}()|[\]\\/]/.test(ch) ? `\\${ch}` : ch;
    })
    .join("");
}

export function ciAlternation(words: string[]): string {
  return words.map(ci).join("|");
}

/* ------------------------------------------------------------------ */
/* Field-label vocabulary ("Name:", "Telefon:", "Domicilio:", ...)      */
/* ------------------------------------------------------------------ */

/**
 * Matching rules per entry:
 *  - plain word  → a label word that *starts with* it ("telefon" ⇒ "telefonnummer")
 *  - "=word"     → exact label word only (for short tokens like "no", "id")
 *  - "*word"     → label word that *contains* it ("*nummer" ⇒ "kundennummer")
 *  - "two words" or "e-mail" → substring of the whole label
 */
const RAW_LABEL_KEYWORDS: Record<FieldCategory, string[]> = {
  EMAIL: [
    "email", "e-mail", "courriel", "correo", "posta elettronica", "e-post",
    "poczta", "пошта", "почта",
  ],
  PHONE: [
    "phone", "tel", "telefon", "telephone", "telefono", "mobile", "mobil",
    "handy", "cell", "gsm", "portable", "celular", "fax", "телефон", "тел",
  ],
  DOB: [
    "birth", "born", "=dob", "geburt", "geboren", "naissance", "ne le",
    "nacimiento", "nacido", "nascita", "nascimento", "urodz", "data ur",
    "народж",
  ],
  ID: [
    "case", "file", "ref", "number", "=no", "=nr", "=num", "=n", "=id", "=az",
    "*nummer", "*number", "aktenzeichen", "dossier", "numero", "expediente",
    "passport", "pasaporte", "reisepass", "permit", "aufenthaltstitel", "ssn",
    "social security", "insurance", "versicherung", "=nif", "=nie", "=dni",
    "pesel", "tax", "steuer", "identif", "policy", "account", "konto", "iban",
    "customer", "kunden", "client", "claim", "application", "antrag",
    "registration", "alien", "matricule", "=bsn", "=nino", "licen", "receipt",
    "ticket", "visa",
  ],
  NAME: [
    "*name", "nom", "nombre", "nome", "imie", "nazwisko", "prenom", "vorname",
    "nachname", "apellido", "applicant", "antragsteller", "recipient",
    "destinataire", "empfanger", "claimant", "beneficiary", "titular",
    "patient", "spouse", "husband", "wife", "child", "=son", "daughter",
    "mother", "father", "parent", "guardian", "representative", "attorney",
    "lawyer", "counsel", "sponsor", "witness", "holder", "tenant", "ehepartner",
    "ehemann", "ehefrau", "tochter", "sohn", "mutter", "vater", "conjoint",
    "epoux", "epouse", "fils", "fille", "enfant", "заявник", "отримувач",
    "прізвище", "піб",
  ],
  ADDRESS: [
    "address", "adres", "anschrift", "domicile", "domicilio", "direccion",
    "indirizzo", "адрес", "residence", "residenza", "wohnort", "wohnsitz",
    "wohnung", "street", "strasse", "postal", "zip", "plz", "postcode",
    "code postal", "lieu de",
  ],
};

type Matcher = {
  kind: "exact" | "prefix" | "substring" | "phrase";
  value: string;
};

function compileMatcher(keyword: string): Matcher {
  if (keyword.startsWith("=")) {
    return { kind: "exact", value: normalizeText(keyword.slice(1)) };
  }
  if (keyword.startsWith("*")) {
    return { kind: "substring", value: normalizeText(keyword.slice(1)) };
  }
  const value = normalizeText(keyword);
  return /[\s-]/.test(value)
    ? { kind: "phrase", value }
    : { kind: "prefix", value };
}

const CATEGORY_ORDER: FieldCategory[] = [
  "EMAIL",
  "PHONE",
  "DOB",
  "ID",
  "NAME",
  "ADDRESS",
];

const MATCHERS = Object.fromEntries(
  CATEGORY_ORDER.map((cat) => [cat, RAW_LABEL_KEYWORDS[cat].map(compileMatcher)])
) as Record<FieldCategory, Matcher[]>;

function matcherHits(norm: string, tokens: string[], m: Matcher): boolean {
  switch (m.kind) {
    case "exact":
      return tokens.includes(m.value);
    case "substring":
      return tokens.some((t) => t.includes(m.value));
    case "phrase":
      return norm.includes(m.value);
    case "prefix":
      return tokens.some((t) => t.startsWith(m.value));
  }
}

/** Labels that describe an organisation or a date rather than a person. */
const ORG_LABEL_HINTS = [
  "office", "authority", "agency", "department", "abteilung", "amt", "behord",
  "bureau", "organi", "ministr", "institution", "issuer", "company", "firma",
  "employer", "insurer", "hospital", "clinic", "court", "gericht", "tribunal",
  "service", "dienst", "unit", "sender", "from",
].map(normalizeText);

const DATE_OR_AMOUNT_HINTS = [
  "date", "datum", "data", "fecha", "дата", "deadline", "due", "expir",
  "valid", "until", "bis", "termin", "amount", "betrag", "montant", "total",
  "fee", "cost", "sum",
].map(normalizeText);

const PLACE_HINTS = ["place", "lieu", "ort", "lugar", "miejsce", "місце", "luogo"].map(
  normalizeText
);

/**
 * Returns the categories a "Label:" could stand for, best match first.
 * An empty array means the label is not about personal data.
 */
export function labelCandidates(rawLabel: string): FieldCategory[] {
  const norm = normalizeText(rawLabel);
  const tokens = norm.match(/[\p{L}\p{N}]+/gu) ?? [];
  if (tokens.length === 0 || tokens.length > 6) return [];
  if (tokens.some((t) => ORG_LABEL_HINTS.some((h) => t.startsWith(h)))) return [];

  let hits = CATEGORY_ORDER.filter((cat) =>
    MATCHERS[cat].some((m) => matcherHits(norm, tokens, m))
  );

  if (
    hits.includes("DOB") &&
    tokens.some((t) => PLACE_HINTS.some((h) => t.startsWith(h)))
  ) {
    hits = hits.map((c) => (c === "DOB" ? "ADDRESS" : c));
  }
  if (
    hits.includes("ID") &&
    tokens.some((t) => DATE_OR_AMOUNT_HINTS.some((h) => t.startsWith(h)))
  ) {
    hits = hits.filter((c) => c !== "ID");
  }
  return hits;
}

/* ------------------------------------------------------------------ */
/* Names, titles, relations                                             */
/* ------------------------------------------------------------------ */

export const TITLE_WORDS = [
  "Mr", "Mrs", "Ms", "Miss", "Mx", "Dr", "Prof", "Herr", "Herrn", "Frau",
  "Fräulein", "Monsieur", "Madame", "Mme", "Señor", "Señora", "Sra", "Sr",
  "Signor", "Signora", "Sig", "Panie", "Pani", "Pan",
];

const TITLE_SET = new Set(TITLE_WORDS.map(normalizeText));

export function isTitle(token: string): boolean {
  return TITLE_SET.has(normalizeText(token.replace(/[^\p{L}]/gu, "")));
}

export const SALUTATION_WORDS = [
  "Dear", "Hello", "Hi", "Hallo", "Sehr geehrte", "Sehr geehrter", "Liebe",
  "Lieber", "Cher", "Chère", "Estimado", "Estimada", "Querido", "Querida",
  "Caro", "Cara", "Gentile", "Szanowny", "Szanowna", "Szanowni", "Шановний",
  "Шановна", "Вельмишановний",
];

/** Words that follow a salutation but are not a person's name. */
const SALUTATION_STOP = new Set(
  [
    "sir", "sirs", "madam", "madame", "monsieur", "mesdames", "messieurs",
    "team", "customer", "customers", "applicant", "all", "whom", "colleague",
    "colleagues", "friend", "friends", "resident", "residents", "tenant",
    "tenants", "client", "patient", "damen", "herren", "kunde", "kunden",
    "everyone", "user", "member",
  ].map(normalizeText)
);

export function isSalutationStop(token: string): boolean {
  return SALUTATION_STOP.has(normalizeText(token.replace(/[^\p{L}]/gu, "")));
}

export const NAME_PARTICLES = new Set(
  [
    "de", "del", "della", "di", "da", "van", "von", "der", "den", "ten", "ter",
    "al", "el", "bin", "ibn", "ben", "le", "la", "du", "des", "dos", "das",
  ].map(normalizeText)
);

/** Family-relation words that are usually followed by a first name. */
export const RELATION_WORDS = [
  "daughter", "son", "wife", "husband", "mother", "father", "brother",
  "sister", "spouse", "Tochter", "Sohn", "Ehefrau", "Ehemann", "Mutter",
  "Vater", "Bruder", "Schwester", "fille", "fils", "épouse", "mari", "mère",
  "père", "frère", "sœur", "hija", "hijo", "esposa", "esposo", "madre",
  "padre", "hermano", "hermana",
];

/** Lines containing these fragments are organisations, not recipient names. */
const ORG_LINE_HINTS = [
  "office", "center", "centre", "department", "amt", "ministr", "agency",
  "council", "court", "service", "unit", "division", "bureau", "authority",
  "jobcenter", "caisse", "assurance", "hospital", "clinic", "university",
  "ltd", "gmbh", "inc", "llc", "company", "immigration", "adjudication",
  "refugee", "social", "health", "housing", "municipal", "team",
].map(normalizeText);

export function isOrgLikeLine(line: string): boolean {
  const norm = normalizeText(line);
  return ORG_LINE_HINTS.some((h) => norm.includes(h));
}

/* ------------------------------------------------------------------ */
/* Street vocabulary                                                    */
/* ------------------------------------------------------------------ */

export const STREET_SUFFIX_EN = [
  "Street", "St", "Avenue", "Ave", "Road", "Rd", "Boulevard", "Blvd", "Lane",
  "Ln", "Drive", "Dr", "Way", "Court", "Ct", "Place", "Pl", "Square", "Sq",
  "Terrace", "Close", "Crescent", "Gardens", "Grove", "Walk", "Row",
];

export const UNIT_WORDS_EN = ["Flat", "Apartment", "Apt", "Unit", "Suite", "Room"];

/** Street-type words that come *before* the street name, number first (FR/ES/IT). */
export const STREET_PREFIX_NUMBER_FIRST = [
  "rue", "avenue", "av.", "boulevard", "bd", "chemin", "impasse", "allée",
  "place", "quai", "route", "cours", "passage", "square", "calle", "avenida",
  "via", "viale", "piazza", "corso", "plaza", "paseo",
];

/** Street-type words that come before the name, number *after* (ES/IT/PL/UA/DE). */
export const STREET_PREFIX_NUMBER_LAST = [
  "calle", "avenida", "paseo", "plaza", "via", "viale", "piazza", "corso",
  "ulica", "ul.", "aleja", "вулиця", "вул.", "straße", "strasse", "str.",
];

/** German compound street endings (Goethestraße, Hauptweg, ...). */
export const STREET_COMPOUND_DE = [
  "straße", "strasse", "str.", "weg", "platz", "allee", "gasse", "ring",
  "damm", "ufer", "chaussee", "steig", "pfad",
];

