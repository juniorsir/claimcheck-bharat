/**
 * Parity probe — run the same factual question in English, Hindi and Hinglish
 * and report whether the verdicts agree. A disagreement is flagged as
 * "needs human check" and treated as a checker gap. It is not, by itself,
 * evidence about any AI model's bias.
 */
import type { ParityResult } from "../types.js";
import { checkClaim } from "./checker.js";
import { parityFacts } from "./adversary.js";

export function runParity(): ParityResult {
  const rows = parityFacts().map((fact) => {
    const verdicts = {
      en: checkClaim({ text: fact.en }),
      hi: checkClaim({ text: fact.hi }),
      hinglish: checkClaim({ text: fact.hinglish }),
    };
    const agree =
      verdicts.en.label === verdicts.hi.label &&
      verdicts.en.label === verdicts.hinglish.label;
    return { fact, verdicts, agree };
  });
  return { total: rows.length, agree: rows.filter((r) => r.agree).length, rows };
}
