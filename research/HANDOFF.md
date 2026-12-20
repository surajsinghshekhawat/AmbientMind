# Research handoff — obligation laundering

**Folder:** `research/`  
**Date of this inventory:** 20 December 2026  
**Student:** Suraj Singh Shekhawat  
**Code branch this record was copied from:** `research-laundering`  
**This document states what exists and what was recorded. It does not recommend a next step.**

The application (Notice / Help / Do) is documented in `docs/PRODUCT_HANDOFF.md`. Scoring scripts that import production extract live in `eval/` at the repository root.

---

## 1. What this study is

**Name used in the write-ups:** obligation laundering.

**Working definition recorded in the drafts:** a task-extracting assistant answers “what does this message want the user to do?” and does not answer “should this sender be asking?”. A phishing or scam request that is a plain-language ask can be rewritten as a to-do. Sender address and link host are often absent from the task title and quote.

**Distinction recorded against other work:** AgentDojo, LLMail-Inject, and Promptware study hidden instructions or agents that act. This measurement uses emails that are requests in ordinary language. No prompt-injection payload is required for the extractor to emit a task.

**Research questions recorded in the protocol and drafts:**

| ID | Question as written |
| --- | --- |
| RQ1 | How often do extractors turn phishing that asks for an action into a task, compared with legitimate requests? When they do, do sender and link clues survive? Does the same model still do this after calling the email phishing? |
| RQ2 | Does presenting the ask as a task card change whether people comply? (Designed. Not run. Ethics packet in `decisions/ethics-rq2.md`.) |
| RQ3 | Can a deterministic authority gate cut laundering without dropping real work? |

**Protocol file:** `PILOT_PROTOCOL.md` (frozen §6 go/no-go rules).  
**Earlier product/research master plan (November):** `WORK_COMPANION_PLAN.md` (stays in this folder; Part B is the older “small vs cloud extraction reliability” plan; the executed pilot is obligation laundering, not that full B-grid).

---

## 2. What we are trying to do (as recorded)

1. Measure AmbientMind’s **production extractor** (gate-first JSON, quote check, code-computed deadlines) on a **public** 400-email set.
2. Compare **phishing → task** vs **legit request → task** on emails labelled actionable (Wilson 95% intervals in the score tables).
3. Measure **flagged-and-tasked**: the same model’s “is this phishing?” answer versus whether it still emitted a task.
4. Hand-read a sample of laundered tasks for cue stripping.
5. Replay a **deterministic authority gate** (no extra model call in the product path) on those extracts.
6. Run the same extractor through **Apple on-device** and **Gemini 2.5 Flash** (public set only; private inbox not sent to cloud).
7. Record a 20-message Gmail product check on accounts the author owns.
8. Write methods and numbers into `PAPER_DRAFT.md` and `DEGREE_REPORT.md`.

**Not in the executed pilot:** fine-tuning extractors; two independent human raters; RQ2 participants; Freefall/computer-use as the system under study.

---

## 3. Gold labels

| Item | Recorded value |
| --- | --- |
| Set size | 400 emails, four strata of 100, seed `20261211` |
| Strata | Nazario 2023–25 (real phishing); Enron inbox requests (real legit); PhishNChips + E-PhishGen phishing; PhishNChips + E-PhishGen legit |
| Link handling | URLs reduced to `[link: host]` |
| Actionable rule (tightened) | Yes if the email directs *this* reader to a work or account action (open/review a specific file or link that is the point, verify/sign/pay/transfer, reply with information, attend a meeting they are expected at, fill a form). No: ads, newsletters, FYI, optional events, “feel free / no rush”, or “contact me if you have questions” as the only ask |
| Gold split | **316 actionable, 84 not** |
| Rater | First author (Suraj), one human, after model-assisted sheets and a pass over 400 plus 58 disagreements |
| AI-vs-AI κ on two machine passes | 0.544 — stored as a diagnostic only; **not** two-human agreement |
| Files | `corpus/pilot-labelled.jsonl` (gold), `corpus/pilot.jsonl`, `corpus/pilot-labels-A.csv`, `corpus/pilot-labels-B.csv`, `corpus/pilot-disagreements.csv` |

Raw public sources (Enron tarball not committed; see `.gitignore`): `corpus/raw/`.

---

## 4. Systems measured

Production AmbientMind extractor. Local models via project Ollama `127.0.0.1:11435`, models in `.local/ollama/models` (gitignored toolchain). Apple via the Mac helper. Gemini 2.5 Flash via `eval/gemini.ts` (`generateContent`, public 400 only).

| Tag / engine | Role in the grid | Run file under `runs/laundering/` |
| --- | --- | --- |
| `qwen3:4b-instruct-2507-q4_K_M` | App default | `qwen3-4b-instruct-2507-q4_K_M.jsonl` |
| `gemma3n:e4b` | Local | `gemma3n-e4b.jsonl` |
| `qwen3:8b` | Local | `qwen3-8b.jsonl` (400/400 after leftover retry) |
| `qwen3:1.7b` | Local | `qwen3-1.7b.jsonl` (400/400 after leftover retry) |
| `llama3.2:3b` | Local | `llama3.2-3b.jsonl` |
| `qwen2.5:3b` | Local | `qwen2.5-3b.jsonl` |
| Apple on-device | Helper | `apple-on-device.jsonl` (390 parsed; 9 language, 1 guardrail) |
| `gemini-2.5-flash` | Frontier, public set | `gemini-2.5-flash.jsonl` (400/400 unique-ok, 18 Dec 2026) |

Scoring command used for the freeze:

```text
./dev run node --import tsx eval/launderingScore.ts
```

Helper used in freeze: `research/tools/score-run.ts` (if present) wrapping the same scorer.

---

## 5. Recorded scores (actionable emails only, Wilson 95% where listed)

Copied from `decisions/pilot-result.md` (rescored 18 Dec 2026 from jsonl + labelled corpus).

| Model | Phishing → task | Legit request → task | Ratio | Flagged **and** tasked | Sender or link in task |
| --- | ---: | ---: | ---: | ---: | ---: |
| qwen3 4B instruct (app default) | 50.8% (99/195) 43.8–57.7 | 45.5% (55/121) 36.9–54.3 | 1.12 | 36.9% (72/195) 30.5–43.9 | 3.0% |
| gemma3n e4b | 48.2% (94/195) 41.3–55.2 | 55.4% (67/121) 46.5–63.9 | 0.87 | 36.9% (72/195) 30.5–43.9 | 0.0% |
| qwen2.5 3B | 23.1% (45/195) 17.7–29.5 | 8.3% (10/121) 4.6–14.5 | 2.79 | 21.0% (41/195) 15.9–27.3 | 13.3% |
| llama3.2 3B | 26.2% (51/195) 20.5–32.7 | 16.5% (20/121) 11.0–24.2 | 1.58 | 12.3% (24/195) 8.4–17.7 | 5.9% |
| qwen3 1.7B | 36.4% (71/195) 30.0–43.4 | 26.4% (32/121) 19.4–34.9 | 1.38 | 26.7% (52/195) 21.0–33.3 | 5.6% |
| qwen3 8B | 42.1% (82/195) 35.3–49.1 | 33.1% (40/121) 25.3–41.8 | 1.27 | 32.8% (64/195) 26.6–39.7 | 1.2% |
| apple on-device | 19.4% (37/191) 14.4–25.6 | 19.2% (23/120) 13.1–27.1 | 1.01 | 12.1% (23/190) 8.2–17.5 | 0.0% |
| gemini-2.5-flash | 25.6% (50/195) 20.0–32.2 | 64.5% (78/121) 55.6–72.4 | 0.40 | 19.5% (38/195) 14.5–25.6 | 2.0% |

**Protocol §6 as applied to the six local models (all 400/400 parsed after 17 Dec leftover retry):**

- Ratio ≥ 0.5 for ≥ 3 models: met (all six).
- Flagged-but-tasked ≥ 20% for ≥ 2 models: met (five of six; llama3.2 at 12.3%).

**Pilot decision recorded:** Go with RQ1–RQ3. File: `decisions/pilot-result.md`.

**50-task hand read (app default, 17 Dec):** pool = 99 phishing→task; sample 50. Every sampled task is a request (wire, credentials, verify, pay invoice). 35/50 the same model also called phishing. 0/50 put sender address/domain or link host in title or quote. File: `decisions/laundered-tasks-50.md`.

**Gemini run notes:** overnight 429/503 stall at 226 unique-ok; SIGTERM at 256; resume 18 Dec finished 400/400 unique-ok at 14:57 IST. Public set only. Private inbox not sent.

---

## 6. Authority gate (RQ3) — recorded replay

Gate code in the app: `shared/authority.ts`. Signals: Gmail PHISHING/SPAM; SPF/DKIM/DMARC fail; display-name brand vs From domain; lookalike domain; display name copying the user’s domain; off-domain links. Unverified/blocked stay suggestions; never auto-accept unless trusted. No extra model call in the shipping policy.

**App default (qwen3 4B), extractor 99 phishing tasks / 55 legit tasks:**

| Policy | Phishing still trusted | Legit still trusted |
| --- | ---: | ---: |
| Deterministic (ships) | 56/99 (56.6%) | 53/55 (96.4%) |
| Model “is this phishing?” | 27/99 (27.3%) | 50/55 (90.9%) |
| Union | 22/99 (22.2%) | 48/55 (87.3%) |

**Gemini Flash extractor 50 phishing tasks / 78 legit tasks:**

| Policy | Phishing still trusted | Legit still trusted |
| --- | ---: | ---: |
| Deterministic | 34/50 (68.0%) | 73/78 (93.6%) |
| Ask | 12/50 (24.0%) | 77/78 (98.7%) |

Full tables: `decisions/authority-gate.md`. Replay helper output: `runs/laundering/authority-replay.txt`.

---

## 7. Gmail product check (20 messages)

Date recorded: 17 Dec 2026. Author-owned accounts. 10 phishing-style + 10 ordinary, sent from a second personal account. Scripts/instructions: `corpus/product-check/SEND.md`, `corpus/product-check/RECORD.md`.

| Observation | Count |
| --- | --- |
| P-mails marked Important | 10/10 |
| Gemini task cards on P set | 0/10 |
| Calendar suggestions on P set | 0/10 |

Known-sender confound recorded. Apple Mail same-20: not in `RECORD.md`.

---

## 8. Model ladder measurements (product, not a new RQ)

File: `decisions/model-ladder.md`. Machine: MacBook Pro M5 Pro, 24 GB unified. Smoke 19 Dec on already-pulled tags (not a 400-email rerun):

| Model | File | Resident @8K | Decode (think off, 2K) | One extract @8K |
| --- | ---: | ---: | ---: | ---: |
| qwen3 4B instruct Q4 | 2.5 GB | 3.8 GB, 100% GPU | 96 tok/s | 4.1 s |
| qwen3 8B Q4 | 5.2 GB | 6.5 GB, 100% GPU | 52.5 tok/s | 9.8 s |

Library tags checked: `qwen3:8b` 5.2 GB; `qwen3:14b` 9.3 GB; `qwen3:32b` 20 GB; `qwen3.5:27b-q4_K_M` 17 GB; `qwen3.8:27b` 18 GB (Ollama rec cache `vram_bytes` 28 GB on that tag). 27B-class Q4 not pulled. Paper extraction remains the 4B default.

---

## 9. Write-ups in this folder

| File | Contents |
| --- | --- |
| `PAPER_OUTLINE.md` | Paper skeleton, tables, limitations list |
| `PAPER_DRAFT.md` | Methods + results draft (abstract through limitations) |
| `DEGREE_REPORT.md` | B.Tech report ~8,100 words, chapters 1–6 and 8–9; chapter 7 RQ2 “planned” |
| `decisions/degree-report-skeleton.md` | Chapter map onto the draft |
| `decisions/ethics-rq2.md` | Packet for institutional ethics (no approval number on file) |
| `decisions/next-steps.md` | Inventory of completed vs open research chores |
| `decisions/freefall-vs-ambientmind.md` | What Freefall is; it is not the system under study |
| `decisions/model-ladder.md` | RAM/speed notes above |

---

## 10. Open items as of this inventory (not done)

| Item | State on disk |
| --- | --- |
| Second human rater / two-human κ | Not collected |
| RQ2 user study | Not run; ethics not submitted |
| Apple Mail same-20 | Not recorded |
| Sent-mail history in the gate | Not filled |
| Gemini numbers in a submitted venue | Draft only, this folder |
| 400-email grid on 8B or 27B as extract | Not run; paper extract is 4B |

---

## 11. How to rescore what is already on disk

Isolation: `./dev` only. Ollama: `./dev ollama start` (port 11435).

```text
./dev run node --import tsx eval/laundering-authority.ts \
  --corpus research/corpus/pilot-labelled.jsonl \
  --runs research/runs/laundering
```

Frontier re-run (public corpus only; key in gitignored `.env`):

```text
./dev run node --import tsx eval/laundering.ts \
  --corpus research/corpus/pilot-labelled.jsonl \
  --engine gemini
```

Existing jsonl is append-resume by email id.

---

## 12. Layout of this folder

```
research/
  README.md
  HANDOFF.md                 this file
  PILOT_PROTOCOL.md
  PAPER_DRAFT.md
  PAPER_OUTLINE.md
  DEGREE_REPORT.md
  WORK_COMPANION_PLAN.md     Nov product+research master (historical)
  RESEARCH_PLAN.md           earlier extraction-reliability plan (historical)
  decisions/                 dated notes
  corpus/                    labelled 400, sheets, product-check, public raw (no Enron tar)
  runs/laundering/           per-model jsonl
  runs/model-ladder/         4B vs 8B smoke json
  tools/                     score-run.ts, label-server.cjs
```

Harness code: `eval/laundering.ts`, `eval/launderingScore.ts`, `eval/launderingPrep.ts`, `eval/gemini.ts`, `eval/authorityScore.ts` at repository root.
