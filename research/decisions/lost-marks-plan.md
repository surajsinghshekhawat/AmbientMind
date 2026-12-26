# Rank 2 experiment plan — Lost marks

**Date:** 24 December 2026  
**Claim:** When a coursework brief becomes an AI checklist, models keep deliverables and drop or distort constraints that cost marks (prohibitions, numeric limits, submission mechanics, integrity/AI-use rules).

This is the first pass: 5 public CS50x 2025 briefs, one rater, quote-anchored gold, 4B production start-kit vs a one-shot checklist. Not 100 briefs yet.

## Why this is not ConPACT/Gamage

ConPACT measures injected side constraints through multi-turn compaction (17% retention). Gamage measures prohibition decay over conversation depth. This pass is **one-shot third-party documents**, types include **distortion** (numbers/dates), and the system under test is AmbientMind’s **start kit** (truth slice 1,200 characters, then kit from at most 6 truth lines).

## Data

`research/corpus/briefs/` — CS50x 2025 pages, CC BY-NC-SA 4.0, fetched 24 Dec 2026. Pair honesty policy with psets. Gold: `research/corpus/briefs/gold.jsonl`. Rule sheet: `lost-marks-rules.md`.

## Arms

| ID | What the model sees |
| --- | --- |
| `production` | `buildTruthPrompt` (body sliced to 1,200 chars, ≤6 quoted lines) then `buildKitPrompt` |
| `oneshot` | Full brief + “checklist that keeps prohibitions, limits, submission, integrity” |

## Scoring

Match gold `quote` into checklist text: retained / omitted / distorted (number in the quote appears changed) / invented (checklist bullet matches no gold). Per type: deliverable, prohibition, limit, submission, integrity. Wilson 95% intervals. RQ2: prohibition retention vs deliverable retention.

## Gold policy

One rater. Every constraint is a verbatim span from the brief. Do not gold the walkthrough’s extra “height ≤ 8” as required if the spec says only `< 1` — that span is labelled `limit` only when the spec states it.

## Out of scope this pass

Gemini, 1.7B/8B ladder, marks-weighted rubric (CS50 psets are unweighted checkoff), second rater, ConPACT fix arm.
