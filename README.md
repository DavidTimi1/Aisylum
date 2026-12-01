![Aisylum v2 — Private Hybrid-AI Official Document Reader](./public/banner-v2.jpg)

# Aisylum v2 — Private Hybrid-AI Official Document Reader

> **Built for `#BuildHybridAI` 2026** · Powered by **Firebase AI Logic** (`@firebase/ai` & `@firebase/app-check`), **Gemini Nano** (On-Device), and **Gemini 3.8 Flash** (Masked Cloud Fallback).

**Aisylum is a private safe haven for high-stakes paperwork.** When anyone living, studying, or resettling abroad—international and scholarship students, expats, newcomers, or asylum seekers—receives an official university, immigration, housing, tax, or healthcare document in an unfamiliar language, Aisylum explains what it says in their own language, extracts key facts and deadlines with direct evidence links to the source sentence, exports local `.ics` calendar reminders, and drafts a formal reply—**without their personal identity ever leaving their device.**

---

## Problem Statement

Receiving official paperwork in a country whose language you don't yet speak fluently is high-stakes—whether it's a scholarship compliance notice, a residence permit letter, a tax or housing demand, or an immigration hearing. Host institutions rarely translate these notices, and they are packed with sensitive personal data (full name, passport/case/student IDs, date of birth, and home address). Pasting that document into a cloud chatbot hands sensitive identity data to a third party, while on-device AI alone is not yet available on every phone or for every language.

Aisylum uses a **Mask-Then-Rehydrate Hybrid Pattern**: personal details are replaced with placeholders on the device, only the placeholder version of the letter is ever sent to a model, and the real details are put back on the device when the answer returns.

| Concern | How Aisylum handles it |
| :--- | :--- |
| **Identity exposure to an AI provider** | Identifiers are masked locally before any model call. Sensitive steps run `ONLY_ON_DEVICE` when Gemini Nano is ready. The user reviews the masked letter, can tap any word to mask it, and every call is recorded in the **Privacy Log**. |
| **Shared or borrowed phone** | Documents stay in memory by default. An optional WebCrypto (`PBKDF2` + `AES-GCM` 256-bit) **Passcode Lock** protects saved items, the install name is neutral (`DocReader`), and one-tap Wipe clears everything. |
| **Photo copies in the gallery** | The in-app `getUserMedia` scanner (`InAppCameraModal`) captures straight into browser memory, so nothing is written to the camera roll. |
| **Network traffic** | Cloud calls use HTTPS and App Check. On-device mode sends `0 bytes`, shown live in the top bar. |

---

## Why Hybrid? (Why Neither Only-Local Nor Only-Cloud Works)

| Approach | What Breaks | How Aisylum Hybrid Solves It |
| :--- | :--- | :--- |
| **Only-Local (Nano only)** | Fails completely on older phones, non-Chrome browsers, or unsupported languages like Arabic (`ar`) and Ukrainian (`uk`), leaving users stranded with an unreadable official notice. | Routes unsupported languages/hardware through **Firebase AI Logic** (`PREFER_ON_DEVICE` / `ONLY_IN_CLOUD`) *only* after local PII masking and explicit user review. |
| **Only-Cloud (Chatbot)** | Pasting an official document into a cloud chatbot sends full name, ID numbers, DOB, phone, and address to remote servers—an unacceptable privacy risk for sensitive legal, academic, and personal records. | Runs OCR, regex + Nano NER masking, and final reply rehydration **100% locally** so raw personal identifiers never leave the browser. |

```mermaid
flowchart LR
  A["Letter (Camera / PDF / DOCX)"] --> B["Local OCR & Layout Restore"]
  B --> C["Local PII Masking ([NAME_1], [CASE_ID_1])"]
  C --> D["User Review & Tap-to-Mask"]
  D --> E{"Gemini Nano + Language Ready?"}
  E -- Yes --> F["ONLY_ON_DEVICE (0 B sent)"]
  E -- "No + Consent" --> G["Firebase AI Logic + App Check (Masked Only)"]
  F --> H["Local Rehydration + .ics Export + Privacy Log"]
  G --> H
```

---

## What Is New in v2 (Since v1)

In v1, Aisylum was a broad multi-page prototype (general chat, language lessons, flashcards, audio transcription, and an Express proxy backend). For v2, we radically focused the product around its strongest, highest-impact core workflow and rebuilt the architecture around **Firebase AI Logic** and a **Sensitivity-Driven Privacy Router**:

1. **Per-Step Hybrid Privacy Router ([`src/lib/router.ts`](src/lib/router.ts) & [`src/lib/firebase.ts`](src/lib/firebase.ts)):**
   - Replaced the v1 Express server with **Firebase AI Logic** (`getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode.ONLY_ON_DEVICE`, `InferenceMode.PREFER_ON_DEVICE`) and **Firebase App Check**.
   - Every pipeline step has its own explicit routing policy based on data sensitivity:

| Pipeline Step | Where It Runs | Inference Mode / Engine |
| :--- | :--- | :--- |
| **1. Extract text (PDF, DOCX, Photo)** | **Local Always** | `pdf.js`, `mammoth.js`, `tesseract.js` (0 bytes uploaded) |
| **2. Mask personal details (PII)** | **Local Always** | Context-aware Regex + optional Gemini Nano `ONLY_ON_DEVICE` NER |
| **3. User reviews what leaves** | **Local Always** | Interactive Tap-to-Mask & "Stays on Device vs. Processed by AI" split |
| **4. Explain letter & extract deadlines** | **On-Device if available, else Masked Cloud with consent** | `ONLY_ON_DEVICE` when Nano + language ready; else `PREFER_ON_DEVICE` on **masked text only** |
| **5. Draft formal official reply** | **Hybrid on Masked Text** | `PREFER_ON_DEVICE` using `[NAME_1]`, `[CASE_ID_1]` placeholders |
| **6. Re-insert real details (Rehydration)** | **Local Always** | Deterministic browser rehydration (`rehydrateText`) |

2. **Mask-Then-Rehydrate Hybrid Pattern ([`src/lib/redact-core.ts`](src/lib/redact-core.ts) & [`src/lib/lexicon.ts`](src/lib/lexicon.ts)):**
   - Detection is structural, not tied to any one letter: multilingual `Label: value` fields, identifier shapes, phone and birth-date formats, street and postcode patterns across several countries, unlabelled recipient blocks, names from salutations/titles/family context, and propagation of each found name to every other mention.
   - Procedural deadlines are never masked; only dates introduced by a birth keyword or in plausible birth years are treated as personal.
   - A held-out test set ([`src/lib/redact.heldout.ts`](src/lib/redact.heldout.ts)) of letters in other languages and layouts guards against over-fitting, and a test confirms the engine source contains none of the letters' personal values.
   - Users can also **tap any word** in the letter preview to mask it before consenting to analysis. When the explanation or drafted reply returns, the browser re-inserts the real details locally.

3. **Live Privacy Log & Zero-Egress Counter ([`src/lib/ledger.ts`](src/lib/ledger.ts) & [`src/pages/v2/LedgerPage.tsx`](src/pages/v2/LedgerPage.tsx)):**
   - A dedicated **Privacy Log** view (plus a live `Bytes sent off device` pill in the top bar) inspects the real `result.response.inferenceSource` (`ON_DEVICE` vs. `IN_CLOUD`) reported by the Firebase AI Logic SDK, reports exact cloud byte egress (`0 B` on-device), and lets the user inspect the exact masked payload sent.

4. **Evidence-Linked Key Details, Deadlines & Local `.ics` Export ([`src/lib/ics.ts`](src/lib/ics.ts)):**
   - Documents are pre-indexed into numbered sentences (`[S1]..[Sn]`). Every extracted key detail (amounts/fees, required paperwork, offices/portals, reference numbers, conditions) and deadline links deterministically to the exact sentence in the original document so users can verify facts against hallucinations.
   - One-tap local `.ics` calendar export with 72-hour and 24-hour `VALARM` reminders—no account or server required.

5. **Threat-Model Security & Archival Paper Design ([`src/lib/vault.ts`](src/lib/vault.ts) & [`src/index.css`](src/index.css)):**
   - **WebCrypto Passcode Lock:** Optional passcode-protected local storage using `PBKDF2` (120,000 iterations) + `AES-GCM` (256-bit).
   - **One-Tap Emergency Wipe:** Immediately purges active memory, the Privacy Log, `localStorage`, `sessionStorage`, and `IndexedDB`.
   - **Archival Paper & Slate UI:** Warm archival paper background (`#F6F3EC`), high-contrast ink (`#1F2328`), semantic dual-coded badges (Icon + Label + Color: Forest Pine `#166534` for On-Device, Warm Ochre `#9A3412` for Masked Cloud, Crimson `#B91C1C` for Wipe), logical CSS properties for RTL (`العربية`), and a floating pill mobile dock (`MobileBottomNav.tsx`).

---

## Running Locally

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables (optional for purely local/offline mode, required for Firebase AI Logic cloud fallback):**
   Copy `.env.example` to `.env` and fill in your Firebase project credentials:
   ```env
   VITE_FIREBASE_API_KEY=your_firebase_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_APP_ID=your_firebase_app_id
   VITE_FIREBASE_APPCHECK_SITE_KEY=your_recaptcha_enterprise_site_key
   VITE_FIREBASE_APPCHECK_DEBUG_TOKEN=true
   ```

3. **Start the development server:**
   ```bash
   pnpm run dev
   ```

4. **Verify Linter, TypeScript, Unit Tests & Production Build:**
   ```bash
   pnpm test
   pnpm run check
   pnpm run build
   ```

---

## Language Coverage & Roadmap

- **On-device languages:** Chrome's built-in Gemini Nano runs English (`en`), Spanish (`es`), French (`fr`), German (`de`), and Japanese (`ja`) fully on the device. For other languages such as Arabic (`ar`) and Ukrainian (`uk`), Aisylum routes only the masked text through Firebase AI Logic, after the user confirms.
- **Focused scope:** v2 concentrates on official documents. Speech recognition and audio transcription were removed so no raw voice data ever leaves the device, and read-aloud only uses voices with `localService === true`.
- **Roadmap:** offline voice-note translation and vocabulary flashcards return once on-device multimodal audio and broader language packs are available in Gemini Nano.

---

## License

MIT License — see [LICENSE](LICENSE).
