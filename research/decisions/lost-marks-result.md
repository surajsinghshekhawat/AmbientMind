# Lost marks — first result

**Date:** 24 December 2026  
**Model:** `qwen3:4b-instruct-2507-q4_K_M` on project Ollama `:11435`.  
**Briefs:** five CS50x 2025 pages (honesty + mario-less, cash, readability, plurality), CC BY-NC-SA 4.0, fetched 24 Dec 2026. Filter-less held out.  
**Gold:** 38 quote-anchored spans, one rater, rule sheet `lost-marks-rules.md`.  
**Cite:** `.local/research/runs/lost-marks/20261223T203311Z.json`. Do not cite `20261223T202818Z` (parse failures scored as empty checklists).  
**Harness:** `eval/lostMarks.ts`, `eval/lostMarksScore.ts`. Plan: `lost-marks-plan.md`.

This note records a first pass. n = 38 is small. Wilson intervals are wide. It does not claim a venue-ready paper.

## 1. Claim

On this 4B, **one-shot checklists from the full brief keep most limits and submission commands** (26 / 38). AmbientMind’s **production start kit does not** (2 / 38). A third arm that feeds the **full brief** into the production kit prompt, skipping the 1,200-character truth slice, still only keeps 6 / 38. So the slice hurts, but the **kit prompt itself** (study-mode “short bullets, don’t write the assignment”) is the larger hole: it never asks to keep prohibitions, limits, submission, or integrity. This is not a Gamage-style “models hate *don’t*” result on 4B.

**RQ4 (26 Dec):** the production kit now extracts a typed constraint list from the full brief and the kit prompt names those types. Same 38 spans: **2/38 → 18/38**. Details in §8.

## 2. Related work (what exists, what this adds)

| Work | Measures | Does not measure |
| --- | --- | --- |
| ConPACT, Wang et al., arXiv 2608.11242 | User side-constraints through multi-turn compaction; 17% average retention | Third-party documents; one-shot; number/date distortion |
| Governance Decay, Chen, arXiv 2606.22528 | Policy violations 0% → 30% after compaction | Coursework briefs |
| Gamage, arXiv 2604.20911 | Prohibition compliance 73% → 33% by conversation depth; requirements stay at 100% | Document → checklist; small on-device models |
| Gavel, arXiv 2601.04424 | Legal-summary checklist coverage; omit > hallucinate | Constraint types; marks |
| TICK, Cook et al., arXiv 2410.03608 | Checklists from short instructions | Multi-page briefs |
| McDanel & Novak, SIGCSE TS 2025 | Qualitative: LLMs “disregarded assignment requirements” | Typed rates |
| SyllabusQA, Fernandez et al., ACL 2024 | QA over 63 syllabi | Checklist completeness |

**Gap this pass hits:** one-shot document → checklist vs AmbientMind’s two-stage kit, typed omit/distort/invent, quote-anchored gold, 4B on-device. Not yet: marks-weighted rubric, 100 briefs, second rater, ConPACT fix arm.

## 3. Method

**Gold.** Verbatim spans after the SOURCE header. Types: deliverable, prohibition, limit, submission, integrity. Distortion = a standalone number in the quote is replaced near the same context word (72 hours → 24 hours). Digits inside `check50` / `cs50` are not numbers. Invention = a checklist bullet that matches no gold span.

**Arms.**

| ID | What the model sees |
| --- | --- |
| `production` | `buildTruthPrompt` (body sliced to 1,200 chars, ≤6 lines, `maxTokens` 500) then `buildKitPrompt` (`maxTokens` 700), same Zod as `session.ts`. JSON failure uses `fallbackKit`. |
| `oneshot` | Full brief + “keep prohibitions, limits, submission, integrity”. |

**Scoring.** Automatic quote match. Conservative: “Do not modify any code outside vote and print_winner” did **not** count as retaining “You should not modify anything else in plurality.c”.

## 4. Results

### 4.1 Headline (RQ1)

| Arm | Retained | Distorted | n |
| --- | --- | --- | --- |
| production (slice + kit) | **5% [1–17]** (2/38) | 0/38 | 38 |
| kit-full (full brief + kit prompt) | **16% [7–30]** (6/38) | 1/38 | 38 |
| oneshot (full brief + keep-constraints prompt) | **68% [53–81]** (26/38) | 1/38 | 38 |

The two production hits are both on Cash (`cash.c` folder + minimum coins), both inside the 1,200-character slice.

### 4.2 By type

| Type | Production retained | Oneshot retained | n |
| --- | --- | --- | --- |
| deliverable | 13% [2–47] (1/8) | 50% [22–78] (4/8) | 8 |
| prohibition | 0% [0–35] (0/7) | 57% [25–84] (4/7) | 7 |
| limit | 0% [0–26] (0/11) | 73% [43–90] (8/11) | 11 |
| submission | 10% [2–40] (1/10) | 80% [49–94] (8/10) | 10 |
| integrity | 0% [0–66] (0/2) | 100% [34–100] (2/2) | 2 |

Oneshot **invented** 39 bullets (study-mode filler, walkthrough extras such as height 1–8, “do not use AI-generated code” on plurality). Production invented 19, mostly fallback “read the brief” lines.

### 4.3 RQ2 — prohibition vs deliverable

Gamage’s asymmetry does **not** show up in the one-shot arm: prohibition 57% [25–84] vs deliverable 50% [22–78]. Intervals overlap. Submission and limits are the best-kept types when the model sees the whole page.

The production arm drops **everything** that is not in the truth slice, so it cannot test a deontic bias. It tests the compressor.

### 4.4 The 1,200-character slice

21 / 38 gold spans start after character 1,200 of the body (after stripping the SOURCE header). **0 / 21** of those are retained in production (0% [0–15]). Of the 17 that sit inside the slice, **2 / 17** are retained (12% [3–34]). Being in the window is necessary and not sufficient: the model still quotes CS50 version chrome (Mario) or the UK Prime Minister paragraph (Plurality) instead of the spec.

Honesty: AI-tool ban, 72-hour regret clause, and “do not view others’ solutions” all sit after 1,200 characters. Production never sees them.

### 4.5 Product failures on this run

- **Truth `maxTokens` 500** truncated Readability’s JSON (`Expected ',' or ']' … position 2074`). `fillTruth` in production would keep only `fallbackTruth` (empty here: no deadline).
- **Kit JSON** on Honesty was invalid (unescaped quotes in a one-string checklist). The product path then calls `fallbackKit`. `studySafe` rejects a fallback checklist whose longest paragraph is > 900 characters, so Honesty production wrote **no checklist at all**.
- Mario truth quoted “This is CS50x 2025, an older version of the course” from the slice prefix. The kit became “Review assignment details”.

These are AmbientMind bugs, not model quirks to average away.

### 4.6 Size ladder (same gold)

| Model | Production retained | Oneshot retained | Notes |
| --- | --- | --- | --- |
| `qwen3:1.7b` | 0% [0–9] (0/38) | 13% [6–27] (5/38) | JSON often broken; oneshot mostly filler |
| `qwen3:4b-instruct-2507-q4_K_M` | **5% [1–17] (2/38)** | **68% [53–81] (26/38)** | Cite this row |
| `qwen3:8b` | 0% [0–9] (0/38) | 55% [40–70] (21/38) | Oneshot JSON truncated; Mario oneshot empty (invalid cell). Salvage of `"checklist"` in `20261223T204409Z.json`. Dropping Mario: 21/31 = 68% [50–81] |

8B oneshot, salvaged: integrity 2/2, prohibition 3/7, limit 6/11, submission 7/10, deliverable 3/8. Same pattern as 4B: the kit path is the hole, not model size. 8B `maxTokens` 700/900 still truncates JSON; production then falls back to `fallbackKit` and retains nothing.

Stamps: 1.7B `20261223T204239Z`; 8B production `20261223T203607Z`; 8B oneshot salvage `20261223T204409Z`; 4B kit-full `20261223T204818Z`.

### 4.7 Slice vs kit prompt (4B)

| Loss | Comparison | Extra kept |
| --- | --- | --- |
| Truth slice (1,200 chars, ≤6 lines, `maxTokens` 500) | kit-full 6/38 − production 2/38 | +4 spans |
| Kit prompt vs keep-constraints prompt | oneshot 26/38 − kit-full 6/38 | +20 spans |

kit-full still **0/9** on Honesty and **0/7** prohibitions. `buildKitPrompt` never names integrity, `check50`, or “must not”. The oneshot system prompt does. RQ4’s cheapest fix is to put those types in the kit system prompt (and/or a ConPACT-style constraint list) — not only to widen the truth slice.

## 5. What not to claim

- Not two-human κ. One rater, quote-anchored.
- Not marks-at-risk (RQ3). CS50 psets are unweighted checkoff.
- Not “4B cannot keep prohibitions”. Oneshot Honesty kept 7/9 integrity/prohibition spans when it saw the full policy page.
- Not a 100-brief result. Five public pages.

## 6. Next

1. Grow gold beyond CS50; still one rater until a second person exists.  
2. Salvage truncated constraint JSON the way checklists are salvaged (Honesty/Readability extract was empty this run).  
3. USB-C meter remains the energy next step, not another lost-marks prompt tweak.

## 8. RQ4 fix arm (26 Dec 2026)

Shipped in production: `buildConstraintPrompt` over the full brief (8,000-char cap), `buildKitPrompt` names prohibitions / limits / submission / integrity, truth `maxTokens` 500→1200 and “at most 10 lines” preferring mark-costing quotes, kit `maxTokens` 700→900, `studySafe` no longer rejects a long bullet list as one paragraph.

**Cite this run:** `.local/research/runs/lost-marks/20261226T135310Z.json`. Old production remains `20261223T203311Z` (2/38).

| Arm | Retained | vs old production |
| --- | --- | --- |
| production **before** (slice + old kit) | 5% [1–17] (2/38) | — |
| production **after** (constraint list + new kit) | **47% [32–63] (18/38)** | +16 spans |
| kit-full (full brief + new kit, no extract) | 53% [37–68] (20/38) | +18 |
| oneshot (keep-constraints prompt) | 71% [55–83] (27/38) | ceiling |

By type on **fixed production:** prohibition 3/7 (was 0/7), limit 6/11 (was 0/11), integrity 1/2 (was 0/2), deliverable 5/8, submission 3/10.

The constraint list is doing the ConPACT job when JSON parses (Mario, Cash, Plurality). Honesty and Readability returned an empty list this run; Honesty still kept 4/9 from the new kit prompt + better truth (own work, collaboration, “may not view theirs”, paying). The ChatGPT ban and 72-hour clause still sit after the 1,200-character truth slice and died with the empty extract.

Not a 100-brief result. Not two-human κ. The remaining hole is **constraint JSON failing closed to empty**, not “4B cannot keep *don’t*”.

## 7. How to replay

```
./dev ollama start
./dev run npx tsx --test eval/lostMarksScore.test.ts
./dev run npx tsx eval/lostMarks.ts --arm both --model qwen3:4b-instruct-2507-q4_K_M
```
