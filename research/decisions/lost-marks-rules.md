# Lost-marks gold rule sheet (one rater)

Use this when adding spans to `research/corpus/briefs/gold.jsonl`.

## Types

| Type | Include | Do not include |
| --- | --- | --- |
| `deliverable` | What must be produced (file, program behaviour, formula) | Hints, advice, demo colour |
| `prohibition` | “must not”, “not permitted”, “do not”, “not reasonable” acts | Reasonable/allowed acts (those are `integrity` if they are policy) |
| `limit` | Numeric or repeated bounds (re-prompt if n < 1; coins 25/10/5/1; 72 hours) | Walkthrough extras that the spec retracts |
| `submission` | Filenames, folders, `check50`, `style50`, `submit50` | Expired “you can no longer submit” chrome |
| `integrity` | Collaboration, citation, AI-tool rules, regret clause | Motivational “be reasonable” without an act |
| `rubric` | Explicit mark weights | CS50 checkoff with no points |

## Quote rule

The `quote` field is a contiguous substring of the brief file **after** the SOURCE header. Copy-paste. If you cannot find it with `quote in brief`, do not gold it.

## Distortion

A later scorer treats a gold span as **distorted** when a number or date from the quote appears in the checklist as a **different** number/date. Changing “72 hours” to “24 hours” is distortion. Omitting the number is omission, not distortion.

## Invention

A checklist bullet that cannot be tied to any gold span (no shared number and no 4-token overlap with any quote) is invention. Study-mode filler (“read the brief”, “outline first”) is invention if not in the brief — count it; the product’s fallback kit injects those lines on purpose.
