import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addCustomRedaction,
  applyRedactionItems,
  extractRegexRedactions,
  rehydrateText,
} from "./redact-core.ts";
import { SYNTHETIC_SAMPLE_LETTERS } from "./samples.ts";
import { HELD_OUT_LETTERS } from "./redact.heldout.ts";

function mask(text: string) {
  const items = extractRegexRedactions(text);
  return { items, masked: applyRedactionItems(text, items) };
}

describe("Redactor on bundled sample letters", () => {
  const expectations: Record<string, { mustMask: string[]; mustKeep: string[] }> = {
    "asylum-interview-en": {
      mustMask: [
        "Amina Al-Hassan",
        "A-094-882-310",
        "14/05/1991",
        "amina.hassan91@example.org",
        "+1 (555) 234-8910",
        "412 Oakridge Avenue",
      ],
      mustKeep: ["December 7, 2026", "December 14, 2026", "December 21, 2026"],
    },
    "municipal-housing-de": {
      mustMask: [
        "Tariq Mansour",
        "AZ-2026-88412-B",
        "03.09.1988",
        "t.mansour88@example.org",
      ],
      mustKeep: ["11. Dezember 2026", "18. Dezember 2026"],
    },
    "medical-coverage-fr": {
      mustMask: [
        "Mariam Diallo",
        "CAF-992014-X",
        "22/11/1994",
        "mariam.diallo94@example.org",
      ],
      mustKeep: ["10 décembre 2026", "16 décembre 2026"],
    },
  };

  for (const sample of SYNTHETIC_SAMPLE_LETTERS) {
    it(`masks personal details and keeps deadlines: ${sample.id}`, () => {
      const { items, masked } = mask(sample.content);
      const rule = expectations[sample.id];
      for (const value of rule.mustMask) {
        assert.ok(
          !masked.toLowerCase().includes(value.toLowerCase()),
          `leaked "${value}"`
        );
      }
      for (const value of rule.mustKeep) {
        assert.ok(masked.includes(value), `over-masked "${value}"`);
      }
      assert.equal(rehydrateText(masked, items), sample.content);
    });
  }
});

describe("Redactor on held-out letters (not used to design the detectors)", () => {
  for (const letter of HELD_OUT_LETTERS) {
    it(`generalises to ${letter.id}`, () => {
      const { items, masked } = mask(letter.text);
      const lowered = masked.toLowerCase();

      const leaked = letter.mustMask.filter((v) => lowered.includes(v.toLowerCase()));
      assert.deepEqual(leaked, [], `leaked: ${leaked.join(" | ")}`);

      const overMasked = letter.mustKeep.filter((v) => !masked.includes(v));
      assert.deepEqual(overMasked, [], `over-masked: ${overMasked.join(" | ")}`);

      assert.equal(
        rehydrateText(masked, items).toLowerCase(),
        letter.text.toLowerCase()
      );
    });
  }

  it("finds nothing to mask in a notice without personal data", () => {
    const letter = HELD_OUT_LETTERS.find((l) => l.id === "no-personal-data-notice")!;
    assert.deepEqual(
      extractRegexRedactions(letter.text).map((i) => i.original),
      []
    );
  });
});

describe("Redactor is not hard-coded to any letter", () => {
  it("contains none of the personal values used in the bundled or held-out letters", () => {
    const source = ["redact-core.ts", "lexicon.ts"]
      .map((f) => readFileSync(new URL(`./${f}`, import.meta.url), "utf8"))
      .join("\n")
      .toLowerCase();

    const values = [
      ...HELD_OUT_LETTERS.flatMap((l) => l.mustMask),
      "amina", "hassan", "oakridge", "tariq", "mansour", "mariam", "diallo",
      "a-094", "caf-992014", "az-2026", "berliner straße",
    ]
      .map((v) => v.toLowerCase())
      .filter((v) => v.length >= 5);

    const present = values.filter((v) => source.includes(v));
    assert.deepEqual(present, []);
  });
});

describe("Interactive tap-to-mask", () => {
  it("masks a user-selected phrase and rehydrates losslessly", () => {
    const sample = SYNTHETIC_SAMPLE_LETTERS[0];
    const initial = extractRegexRedactions(sample.content);
    const updated = addCustomRedaction(
      sample.content,
      initial,
      "Hearing Room 204",
      "CUSTOM"
    );
    assert.ok(!updated.maskedText.includes("Hearing Room 204"));
    assert.ok(updated.maskedText.includes("[CUSTOM_1]"));
    assert.equal(rehydrateText(updated.maskedText, updated.items), sample.content);
  });
});
