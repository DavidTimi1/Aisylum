# Aisylum v2 — Private Hybrid-AI Official Letter Reader

> **Built for `#BuildHybridAI` 2026** · Powered by **Firebase AI Logic** (`@firebase/ai` & `@firebase/app-check`), **Gemini Nano** (On-Device), and **Gemini 2.5 Flash** (Masked Cloud Fallback).

**Aisylum does one high-stakes job:** when someone receives an official government, asylum, housing, or healthcare letter, Aisylum tells them what it says in their own language, extracts every deadline with a direct evidence link to the source sentence, exports a local `.ics` calendar reminder, and drafts a formal reply—**without their personal identity ever leaving their device.**

---

## Problem Statement & Honest Threat Model

Receiving an official notice in an unfamiliar language with a strict legal deadline is high-stakes. Pasting a name, case number, date of birth, and home address into a cloud chatbot exposes sensitive identity data to a third party—yet on-device AI alone is not yet available on every phone or for every language.

**Aisylum v2 solves this with a Mask-Then-Rehydrate Hybrid Pattern** and is explicit about what it can and cannot defend (note: the threat model below is an engineering assumption and has not yet been validated through formal user research with legal-aid practitioners):

| Risk | What Aisylum v2 Does | What Aisylum v2 Cannot Do |
| :--- | :--- | :--- |
| **Data exposure to an AI provider** | Masks identifying details locally first, enforces `ONLY_ON_DEVICE` for sensitive steps when Gemini Nano is ready, lets the user review and tap-to-mask before continuing, and logs every call in the Data-Flow Ledger. | Automated masking can miss unusual names if the user does not tap-to-mask them. In Masked Cloud fallback mode, redacted text still reaches Google via Firebase AI Logic (verify your Gemini API billing tier's data-use terms). |
| **Someone with access to the device (shared phone / family member)** | Ephemeral in-memory default (nothing written to disk unless saved), WebCrypto (`PBKDF2` + `AES-GCM` 256-bit) passcode vault, neutral PWA install name (`DocReader`), and one-tap Wipe. | Cannot hide OS-level traces such as browser history, DNS cache, or downloaded `.ics` calendar files. |
| **Camera roll / gallery copies** | Uses an in-app `getUserMedia` scanner (`InAppCameraModal`) that captures frames directly into browser memory so no photo is saved to the phone gallery. | If the user chooses an existing photo from the native file picker, the original image stays in their gallery until they delete it. |
| **Network observers (Wi-Fi / ISP)** | HTTPS protects cloud traffic in transit; On-Device Nano mode sends `0 bytes` over the network. | Does not hide the fact that someone visited this site. |
| **Forced device unlock or forensic examination** | Nothing reliable. | **Out of scope** — stated plainly inside the app's **Protection Limits** screen. |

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

2. **Mask-Then-Rehydrate Hybrid Pattern ([`src/lib/redact.ts`](src/lib/redact.ts)):**
   - Names, Case/Alien numbers, Dates of Birth (context-aware so procedural deadlines are never clobbered), street addresses, phones, and emails are replaced locally with placeholders (`[NAME_1]`, `[CASE_ID_1]`).
   - Users can also **tap any word** in the letter preview on Step 2 to mask it before consenting to analysis.
   - When the explanation or drafted reply returns, the browser re-inserts the real details locally.

3. **Real-Time Data-Flow Ledger ([`src/lib/ledger.ts`](src/lib/ledger.ts) & [`src/components/v2/LedgerDrawer.tsx`](src/components/v2/LedgerDrawer.tsx)):**
   - A slide-up drawer reachable from every screen lists every operation, inspects the real `result.response.inferenceSource` (`ON_DEVICE` vs. `IN_CLOUD`) reported by the Firebase AI Logic SDK, reports exact cloud byte egress (`0 B` on-device), and lets the user inspect the exact text payload sent.

4. **Evidence-Linked Deadlines & Local `.ics` Calendar Export ([`src/lib/ics.ts`](src/lib/ics.ts)):**
   - Letters are pre-indexed into numbered sentences (`[S1]..[Sn]`). Every extracted deadline links deterministically to the exact sentence in the original letter so users can verify dates against hallucinations.
   - One-tap local `.ics` calendar export with 72-hour and 24-hour `VALARM` reminders—no account or server required.

5. **Threat-Model Security & Paper-and-Ink Design ([`src/lib/vault.ts`](src/lib/vault.ts) & [`src/index.css`](src/index.css)):**
   - **WebCrypto Encrypted Vault:** Optional passcode-protected local storage using `PBKDF2` (120,000 iterations) + `AES-GCM` (256-bit).
   - **One-Tap Emergency Wipe:** Immediately purges active memory, the Data-Flow Ledger, localStorage, sessionStorage, and IndexedDB.
   - **Paper & Ink UI:** Warm paper background (`#FAF8F4`), high-contrast ink (`#1F2328`), semantic dual-coded badges (Icon + Label + Color: Teal `#0F766E` for On-Device, Amber `#B45309` for Masked Cloud, Red `#B91C1C` for Wipe), logical CSS properties for RTL (`العربية`), and a strict motion budget spent on the redaction/rehydration transition.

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

4. **Verify Linter, TypeScript & Production Build:**
   ```bash
   pnpm run check
   pnpm run build
   ```

---

## Honest Limits & Roadmap (Retired from v1 for Scope Discipline)

- **On-Device Language Coverage:** Chrome's built-in Gemini Nano currently supports English (`en`), Spanish (`es`), French (`fr`), German (`de`), and Japanese (`ja`). Aisylum displays this limit openly in the UI header and language picker; for languages like Arabic (`ar`) or Ukrainian (`uk`), Aisylum automatically routes only the **PII-masked** text through Firebase AI Logic after user consent.
- **Speech Recognition & Cloud Audio Transcription Dropped:** Browser speech recognition and 50MB audio uploads send raw voice data to remote servers, which violates our threat model for vulnerable users. Read-aloud in v2 only activates when the browser provides a voice with `localService === true`.
- **Future Roadmap:** Once on-device multimodal audio and broader language packs land in Gemini Nano, we plan to re-introduce offline voice note translation and interactive vocabulary flashcards from v1.

---

## License

MIT License — see [LICENSE](LICENSE).
