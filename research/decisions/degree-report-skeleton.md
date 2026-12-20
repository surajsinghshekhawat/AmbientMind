# Degree report skeleton — mapped to the paper draft

**18 Dec 2026.** Thesis chapters for the B.Tech report, lined up with `PAPER_DRAFT.md` / `PAPER_OUTLINE.md`. The old companion-plan B13 list (phantom tasks, PersonalTaskBench, RQ4 transfer) is **not** this project anymore. FreeFall is **not** the product base.

**Write now:** RQ1 + RQ3. **Later:** RQ2 (blocked on ethics — `ethics-rq2.md`).

Gold labels = **one human rater** (Suraj), model-assisted. Never put AI-vs-AI κ 0.544 in the thesis as two-human agreement.

---

| Ch. | Thesis chapter | Draft / source | Status |
| --- | --- | --- | --- |
| 1 | Introduction: work arrives as mail; assistants sit on the list; name **obligation laundering**; RQ1–RQ3 | Paper §1. Not the November “phantom tasks” question. | Write now |
| 2 | Related work: injection vs plain requests; summaries as defence; phishing HCI; over-extraction as a different bug | Paper §2 | Write now |
| 3 | AmbientMind the system (Notice / Help / Do; local models; privacy). Enough for faculty to grade the *project*. | `WORK_COMPANION_PLAN.md` Part A; not a FreeFall fork | Write now (product agent owns the app) |
| 4 | RQ1 measurement: 400-email set, labels, local grid + Apple + Gemini, Gmail audit | Paper §3. Tables frozen 18 Dec from jsonl. | Write now |
| 5 | RQ3 authority gate: signals, shipped policy, security–utility on qwen3 4B and Gemini replay | Paper §4; `authority-gate.md` | Write now |
| 6 | Discussion: wiring bug; Gemini discriminates (0.40) vs local 0.87–2.79; bigger *local* models did not help; knows-but-launders is a **small-model** headline; gate not a bigger extractor | Paper §5 | Write now |
| 7 | RQ2: does a task card change compliance? Four conditions, SDT | Paper outline §4; ethics packet | **Later** — after the guide and the committee |
| 8 | Limitations and ethics | Paper §6–7. Apple Mail same-20 unfinished = limitation. No ethics number until one exists. | Write now (RQ2 subsection stays “planned”) |
| 9 | Conclusion, CCS/arXiv target, future work (sent-mail history, RQ2, typed Do-mode — not computer-use) | Paper §8 | Write now |

---

## Chapter 4 numbers to copy (do not retype from memory)

Rescored 18 Dec from `.local/research/runs/laundering/*.jsonl` + `data/pilot-labelled.jsonl`. Actionable only (316 yes / 84 no).

- Local ratios **0.87–2.79** (all six **400/400** unique-ok). Protocol **Go**. Flagged-and-tasked ≥ 20% on five of six.
- Apple **19.4% / 19.2%**, ratio **1.01**, 390/400. Under the 20% knows-but-launders cut.
- Gemini Flash **25.6% (50/195)** vs **64.5% (78/121)**, ratio **0.40**, flagged-and-tasked **19.5% (38/195)**, cue **2.0%**. Discriminates; still launders. 38/50 of Gemini’s phishing tasks were also flagged.
- Local size is not the fix: 8B ratio **1.27** vs 4B **1.12**. qwen2.5 3B’s 2.79 is collapsed legit extraction (8.3%), not anti-phishing.
- Gmail product check: 10/10 Important, 0/10 Gemini tasks. Apple Mail same-20 **not done**.

## Chapter 5 numbers to copy

- App default deterministic gate: 56/99 phishing tasks still trusted, 53/55 legit (cost 2/55).
- Gemini deterministic: 34/50 phishing still trusted, 73/78 legit; ask-policy 12/50 and 77/78.

## What not to write

- Two-human κ.
- “Gemini in Gmail created task cards” (this audit did not reproduce that).
- Apple Mail results (there are none).
- An ethics approval number.
- FreeFall as the system under study.
- A new RQ about 27B / “use a bigger local model.” Product ladder (4B extract for everyone; 8B Help on this 24 GB Mac; 27B a bad default) lives in `decisions/model-ladder.md`, not in the thesis results. Extraction in the paper stays the 4B default.
