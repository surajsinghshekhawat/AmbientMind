# AmbientMind major project — execution plan (research + development)

> **11 December 2026, later the same day: the research direction changed.** The main paper is now *obligation laundering* (AI assistants turning phishing into tasks); see `RESEARCH_DIRECTION_ANALYSIS.md`. A one-week pilot comes first (`PILOT_PROTOCOL.md`). The research track in §3 and §5 (phantom tasks, PersonalTaskBench, donations, redaction) is on hold as the fallback until the pilot's go/no-go; the development track (§6) stands, with an authority gate added to D0.8. This plan's schedule gets rewritten after the pilot.

**Written:** Friday 11 December 2026.
**Covers:** 11 December 2026 → 28 February 2027 (the end of the timeline promised at the zeroth review).
**Keep in `.local/`.** Nothing in this file, and none of the research tooling it describes, goes to the public GitHub repo until Paper 1 is submitted and the patent question is settled (`WORK_COMPANION_PLAN.md` header, `RESEARCH_PLAN.md` §14a).

This file turns the existing plans into a schedule with concrete tasks, file locations, outputs and exit checks. It does not repeat their reasoning:

| File | Role |
| --- | --- |
| `.local/research/WORK_COMPANION_PLAN.md` | Master plan: product (Part A) and research (Part B). Wins any conflict. |
| `.local/research/RESEARCH_PLAN.md` (v2) | Detail for the benchmark, statistics, venues, patent assessment. |
| `.local/research/AmbientMind_Research_Architecture.md` | Pipeline modules F0–F5, verifier, deadline resolver, model zoo. |
| `.local/research/AmbientMind_Proposal.md` | The submitted proposal: objectives the faculty will grade against. |
| `.local/review0/Review0_Script.md` | The timeline promised to faculty (slide 10). |
| `docs/SYSTEM.md`, `docs/REBUILD_PLAN.md` | How v0.2 works; the Mac rebuild (Phases 0–8, all done). |

---

## 0. Where we actually are (measured today)

**Done and solid:** v0.2.0 is a finished Mac-first app: Gmail, Google and Apple Calendar, Reminders two-way, Quick Capture with live speech, screen reading through the Swift helper, chat with typed actions, gate-first extraction with evidence checking and code-computed deadlines, privacy screens, a signed DMG. 15 migrations, ~4,600 lines of tests, a gallery, smoke and packaged tests.

**Behind the promised timeline.** Slide 10 said November would be "literature survey and a small pilot study". Checked today:

| Promised for November–December | State on 11 December |
| --- | --- |
| Literature survey | `AmbientMind_Literature_Survey.docx` exists. The structured novelty table (Check A) does not. |
| Pilot study (Checks A, B, C) | Not started. No Enron data on disk, no `.local/research/data/`, only the 14-message `eval/corpus/seed.jsonl`. |
| Requirements and system design | Written (`WORK_COMPANION_PLAN.md` Part A, proposal). |
| Foundations: model routing, action layer, test harness | Router exists (Apple ⇄ Ollama). No per-job model split, no action layer, no experiment flags on the harness. |

**Repository state:** the working branch is `qa-fixes`, 71 commits ahead of `main`. No branch tracks a remote. The phase branches were never merged into `main`.

**Tooling gaps found while planning:**

- `eval/evaluate.ts` runs one production configuration. It has no `--schema`, `--decoding`, `--shots`, `--pos-ratio` or `--verifier` flags and writes one aggregate JSON, not per-message rows.
- `eval/prepare-enron.ts` is not a uniform sample. It stratifies 60/40, its "reservoir" replaces an item with 2% probability, and it stops after 50,000 rows, so it is biased towards the start of the dump. It also does not dedupe the copies of the same message that Enron stores in several folders (`sent`, `_sent_mail`, `all_documents`). The natural layer needs a new sampler, not a flag.
- `./dev` has no Python. Statistics and MLX fine-tuning need an in-repo Python environment.

**What this means for scope:** about 11.5 weeks remain. Everything in the master plan does not fit. Section 2 sets tiers; section 3 is the schedule that fits them.

---

## 1. Deliverables

| # | Deliverable | Graded or judged by | Due |
| --- | --- | --- | --- |
| 1 | Working AmbientMind with Classroom and work sessions, demo-able | Faculty reviews, viva | Review checkpoints; final demo end of February |
| 2 | PersonalTaskBench: human-labelled, natural + enriched layers, guideline, κ | Paper 1, thesis ch. 4 | Test set frozen by 24 January |
| 3 | Experiments RQ1–RQ3 (RQ4 if data allows) with statistics | Paper 1, thesis ch. 5–6 | Results by 14 February |
| 4 | Paper 1 (8-page ARR long paper) | ARR reviewers | Draft by 28 February; submit to the first ARR cycle after that, or SRW 2027 |
| 5 | Paper 2 (6-page system demo + 2.5-min screencast) | Demo-track reviewers | Draft by 28 February; submit to the 2027 demo call |
| 6 | Thesis (9 chapters, `WORK_COMPANION_PLAN.md` B13) | Faculty | End of February (confirm the college date) |
| 7 | User study: 10–15 students, 1–2 weeks, SUS + decisions logs | Paper 2, thesis ch. 7 | Runs 8–21 February |

**ARR 4 January 2027 is not realistic** and should be skipped on purpose: the benchmark doesn't exist yet and the pilot hasn't run. A rushed submission burns a review cycle. Target the next cycle that fits a late-February draft (check `aclrollingreview.org/dates`), or the ACL 2027 Student Research Workshop (2026 pattern: mentorship application early February, submission mid-March; mentorship is free and would review the draft).

---

## 2. Scope tiers

The master plan's own rule (B16): "Phases 0–2 plus the research are the core; Phases 3–5 are extras for the demo."

| Tier | Research | Development |
| --- | --- | --- |
| **Must** (project fails without it) | Pilot (A, B, C) and go/no-go; benchmark ≥ 1,500 human-labelled messages; RQ1, H2, H3, H4, H4b; cloud reference on public data; statistics; Paper 1 draft | Research tooling (D0); split extraction/chat models; action layer; Classroom sync; work sessions to step 4 of the DBMS walkthrough (pack, current truth, plan) |
| **Should** | Benchmark at 2,500; H5 fine-tuning on Qwen3-4B; auto-add risk–coverage; Paper 2 draft; user study | Study-mode start kit, compose-link email, close on `TURNED_IN`; file indexer with PDFKit; "why didn't you add this?" view; measured auto-add threshold in Settings |
| **Could** (only if ahead) | H5 repeated on 1.7B and data-size sweep; RQ4 transfer (H6) with Hinglish; pre-registration on OSF | Screen help with pointing; daily briefing; Google Tasks sync; Shortcuts runner; vision model |
| **Won't** (this project) | Paper 3 (thread tracking, injection) | Free-form clicking, auto-send email, broad Drive access, a server, Windows parity for new features |

---

## 3. Schedule

Weeks start on Monday. Two tracks run in parallel; the critical path is the research track, because labelling and model runs take calendar time that code can't shorten.

| Week | Dates | Research track | Development track | Gate at end of week |
| --- | --- | --- | --- | --- |
| W0 | 11–13 Dec | Lock decisions (§4). Recruit the labelling partner. Request Enron + MailEx downloads. | Baseline the repo (D0.1). Add Python to `./dev` (D0.2). | Decisions table filled in |
| W1 | 14–20 Dec | Check A novelty table. Write the one-page guideline v1. Draft consent form, send to guide. | Natural-rate Enron sampler (D0.3). Experiment flags + per-message JSONL (D0.4). Pull pilot models. | Sampler produces 400 messages; harness reproduces today's seed numbers |
| W2 | 21–27 Dec | Check B: two people label 150 each. Check C: 3 configs × 5 models × 400 messages (runs overnight). | Labelling mode v1 in the app (D0.5). Split extraction/chat model (D0.6). | κ computed; pilot numbers in |
| W3 | 28 Dec–3 Jan | Read 50 invented tasks; error types. **Go/no-go meeting with guide.** Guideline v2. | Redaction helper (D0.7). Action layer (D0.8). | **Go/no-go decided** |
| W4 | 4–10 Jan | Full labelling starts: Enron natural + enriched. Donations open (consent signed). MailEx relabel. | Classroom sync (D1.1–D1.4). | Classroom assignments appear as tasks |
| W5 | 11–17 Jan | Labelling continues; 25% double-labelled. Synthetic training data generated (cloud, public only). | Courses + linked folders + file indexer (D1.5–D1.7). Start sessions schema (D2.1). | ≥ 800 labelled |
| W6 | 18–24 Jan | Adjudicate. **Freeze test sets.** Run main grid (RQ1 + H3) overnight. | Work sessions: context pack + current truth (D2.2–D2.4). | **Test set frozen**; main grid running |
| W7 | 25–31 Jan | Main grid finishes. H2 runs. H4/H4b offline. Cloud reference. Start LoRA (H5). | Planner with calendar blocks (D2.5). Study-mode start kit (D3.1). | Walkthrough steps 1–4 work on a real course |
| W8 | 1–7 Feb | H5 runs. Statistics notebook. First figures. | Follow-ups: compose link, reminders, close on `TURNED_IN` (D3.2–D3.4). User-study build (D5.1). | Study build signed and installed on 2 test Macs |
| W9 | 8–14 Feb | Analysis + error analysis. Auto-add risk–coverage. Optional RQ4. Paper 1 writing starts. | User study runs (week 1). Bug fixes only on the study build. Polish items (D5). | All Must results in |
| W10 | 15–21 Feb | Paper 1 full draft. Thesis ch. 4–6. | User study week 2. Screen help if ahead (D4). | Paper 1 draft to guide |
| W11 | 22–28 Feb | Paper 2 draft + screencast. Thesis complete. Viva demo rehearsed. | Freeze code. Demo script and research toggle (§5.6). | Thesis submitted |

**Buffer:** none is built in, which is the honest consequence of the slip. If any gate slips a week, drop the next Could item, then the next Should item, in that order. Never shorten labelling quality or the freeze rule to recover time.

**Calendar risk:** W2–W3 is the holiday period. The pilot runs unattended overnight, but Check B needs the labelling partner during those weeks. Confirm their availability in W0.

---

## 4. Decisions to lock in W0

The documents disagree in places. Pick once, write the answer here, and don't revisit.

| Decision | Options in the documents | Recommendation |
| --- | --- | --- |
| Research framing | v2: "phantom tasks: causes and fixes". Master: "small vs cloud gap". | Master framing (RQ1–RQ4) with **invented-task rate as the headline metric**. It contains v2's hypotheses and gives faculty a clearer story. |
| Benchmark name | PhantomBench / PersonalTaskBench | PersonalTaskBench (master plan). |
| "Closing the gap" thresholds | F1 within 5 points and invented-task rate ≤ cloud | Accept as written; agree with guide; record before the main grid. |
| Cloud reference / teacher | "Gemini 2.5 Pro" (v2) vs "Gemini 3.1 Pro" (master) | One current frontier model for both roles; record exact version and date. Second teacher for the 10% audit from a different provider. |
| Model grid | 12 models across 4 families | Pilot with 5 (§6.4). Main grid: drop to ~8 if the pilot shows a 12B call is over 3 s. |
| Labelling partner | "one classmate" | Name them; they need ~25 hours across W2–W6. |
| Donor target | 15–25 | Ask 30 in W3 to get 15. |
| Venue for Paper 1 | ARR Jan 4 / later ARR / SRW | Skip 4 January (§1). |
| Public disclosure | Repo is public on GitHub | Research tooling lives on local branches only (§9). Product features can be pushed once Paper 1 is submitted. |
| Pre-registration | Optional | Do it if the go/no-go lands on time (W3); it costs half a day and reviewers credit it. |

---

## 5. Research plan in detail

Each work package lists tasks, outputs (with paths) and a done-when check. All data lives in `.local/research/data/`; all scripts run through `./dev`.

### R0 — Novelty check (Check A) · W1

1. Search Google Scholar, Semantic Scholar, ACL Anthology and arXiv with the queries in `WORK_COMPANION_PLAN.md` B14.
2. Start from PROEVENT, TinyAgent, ProAgentBench, ProVoice-Bench, Kim & Cho; follow citations both ways (who they cite, who cites them).
3. Read the top ~30; fill one row each: task, data source, real or synthetic, task rate in test data, model sizes, finding, what it leaves open.
4. Add anything from November–December 2026 arXiv; this check was last done on 5 November.

**Output:** `.local/research/lit/novelty_table.md` (or `.csv`), plus BibTeX in `.local/research/lit/refs.bib` so Paper 1 and the thesis share one source.
**Done when:** the table has ≥ 30 rows and a one-paragraph verdict: *proceed*, *narrow* or *stop* (stop = a paper already compares small and large models on natural-rate personal messages and tests fixes).
**Repeat:** a 30-minute arXiv check on the first Monday of each month until submission.

### R1 — Guideline, consent and ethics · W1, revised W3

1. **Annotation guideline v1** (one page, then grow it): recipient point of view (Lampert et al. 2007); what counts as a task vs commitment vs FYI; owner rules; how to pick the evidence span; deadline resolution against the sent date; the trap tags (FYI, already-done, request to others, newsletter imperatives, templated deadlines, "let me know" sign-offs); 10 worked examples including hard cases.
2. **Consent form** (one page): purpose; donors choose which messages; redaction on their Mac; no cloud processing; withdrawal any time; separate tick-box for public release; DPDP Act 2023 mention. Guide signs off.
3. **User-study consent** (separate form): what is logged (accept/dismiss/edit counts only, aggregated), SUS, one trust question, weekly Google reconnect.
4. Check the college IPR policy before anything is published (patent note in `RESEARCH_PLAN.md` §14a).

**Output:** `.local/research/guideline/v1.md`, `v2.md`; `.local/research/ethics/consent_donation.md`, `consent_study.md`, signed scans.
**Done when:** the guide has signed both forms (needed before W4 donations).

### R2 — Data acquisition · W0–W5

| Source | Steps | Target | Output |
| --- | --- | --- | --- |
| Enron, natural | Download the CMU release (May 2015 tarball) or the Kaggle CSV into `.local/research/data/raw/enron/`. New sampler (D0.3): dedupe by `Message-ID`, drop forwarded chains and auto-messages by the same rules as production triage, then uniform random sample. Record the seed and counts at each filter step (these become a table in the paper). | 600–800 | `data/enron/natural.jsonl` |
| Enron, enriched | Same sampler with the action-hint filter, disjoint from the natural sample. | 200–300 | `data/enron/enriched.jsonl` |
| MailEx | Download from Hugging Face; **read the licence first**. If redistribution is blocked, release labels + thread IDs only. Relabel from the recipient's view. | 150–300 | `data/mailex/` |
| Student donations | Donors run the study build's labelling mode on their own Mac (D0.5, D0.7); only redacted JSONL leaves their machine, by USB or a shared folder they control. | 600–1,000 from 15–25 donors | `data/donations/<donor-id>.jsonl` |
| Classroom announcements | From your own account and donors who connect Classroom (D1). | 200–400 | `data/classroom/` |
| Hinglish | Tag code-mixed messages wherever they occur; no separate collection. | Whatever occurs | a `lang` field on each message |
| Synthetic (training only) | Cloud teacher from slot templates (student life, clubs, internships, family, Classroom), ≥ 40% trap cases; labelled in the production schema; 10% relabelled by the second teacher. **Never in a test split.** | 5,000 | `data/synthetic/` |

**Minimum viable benchmark** if donations are slow: Enron natural 600 + enriched 200 + MailEx 150 + your own Classroom 200 + whatever donations arrive = ~1,150 plus donations. Report the scope honestly ("workplace and student email").

### R3 — Labelling · W2 (pilot), W4–W6 (full)

1. Label inside the app's labelling mode (D0.5), not a spreadsheet, so spans and deadlines are exact. For Check B a spreadsheet is acceptable if D0.5 isn't ready.
2. Model suggestions **off** for the pilot; for the full run they may be shown, but the human decides (rule 2 of B7). Record whether a suggestion was shown, so its influence can be checked.
3. Double-label ≥ 25%, sampled across sources and layers. Report Cohen's κ for `asksRecipient`, span-overlap F1 for evidence, exact-day agreement for deadlines.
4. Third person (guide) adjudicates disagreements; keep the disagreement categories, they go in the paper.
5. Split: dev (≈ 10%, for prompt work) and test. **Freeze test on 24 January** by writing a SHA-256 of each file to `data/FROZEN.txt` and committing that file to the local research branch. No prompt change after the freeze is evaluated on test.

**Throughput budget:** negatives take ~1 min, positives ~3 min. 2,500 messages with 25% double-labelling ≈ 70–90 person-hours. Split between two people over W4–W6, that is ~2 hours a day each. If you fall behind, cut the enriched Enron layer to 200 before cutting anything else.

### R4 — Pilot (Checks B and C) and go/no-go · W2–W3

**Check B:** 400 natural-rate Enron messages (≈ 300 natural + ≈ 100 request-like). Suraj and the partner each label 150, with 100 overlapping. κ on `asksRecipient`. If κ < 0.6, revise the guideline and relabel a fresh 100.

**Check C:**

| | |
| --- | --- |
| Models | `qwen3:1.7b`, `qwen3:4b-instruct-2507-q4_K_M` (installed), `qwen3:8b`, `gemma3:4b`, `llama3.2:3b`; plus Apple on-device through the helper |
| Configurations | production (F4, constrained); F0 plain; F4 + 5 all-task examples |
| Messages | the 400 from Check B |
| Calls | 3 × 6 × 400 ≈ 7,200; one or two nights |
| Cloud reference | same 400 messages (public data, allowed) |
| Then | read 50 invented tasks by hand; sort into the trap types |

**Go/no-go meeting (W3)** uses the table in `WORK_COMPANION_PLAN.md` B14. Write the outcome and the agreed thresholds into `.local/research/decisions/go-no-go.md`. If the result is "re-plan", the schedule's W4 onward still holds; only the hypotheses change.

### R5 — Main experiments · W6–W8

Run order matters: the cheap offline analyses reuse the main grid's outputs.

| Order | Experiment | Grid | Calls | Where |
| --- | --- | --- | --- | --- |
| 1 | RQ1 + H3 | F0–F5 × constrained/free × 8–12 models × test set | 150k–360k | Mac overnight, `./dev ollama` |
| 2 | H2 | 0/20/40/60/80/100% task examples × random/retrieved × 3 models (+ content-free calibration) | ~90k → cut to ~40k by using 1,000 messages | Mac |
| 3 | H4, H4b | none / exact / fuzzy / trained verifier; code vs model deadlines | offline on saved outputs | Mac |
| 4 | Cloud reference | best and production configs on public layers | ~1,500 per config | API |
| 5 | Auto-add | risk–coverage from saved confidences | offline | Mac |

**Compute check before W6:** time one call per model in the pilot. At 1 s per call the full 360k grid is ~100 hours, which is four nights only if Ollama runs requests in parallel (`OLLAMA_NUM_PARALLEL`) and the free-output arm is trimmed. Decide the grid size from pilot timings, not from the plan's estimate.

**Every run writes** one JSONL row per message per configuration: config id, model tag + quantisation, prompt hash, raw output, parsed tasks, verifier results, latency, peak memory sample. Results go to `.local/research/runs/<date>-<config>/`. The run manifest records the Ollama version and git commit.

### R6 — Fine-tuning (H5) · W7–W8 (Should)

1. Python + MLX-LM in the in-repo environment (D0.2).
2. Recipe from `SYSTEM.md` §12.5: LoRA rank 16, alpha 32, loss on the answer only, production prompt byte-identical, 2–3 epochs, batch 1. Stop other models while training (8–12 GB).
3. Grid on Qwen3-4B: negatives 0/20/40/60% × quote filter on/off × rationale on/off = 16 runs. If time is short, run negatives × filter (8 runs) and rationale only on the best cell.
4. Convert adapters to GGUF, load into the project Ollama, evaluate with the same harness on the frozen test set.
5. Could: repeat the best setting on 1.7B; data-size sweep 500/1k/2k/5k.

**Output:** `.local/research/train/<run-id>/` with config, loss curve, adapter, eval JSONL.

### R7 — Transfer (H6) · W9 (Could)

Train on Enron + synthetic only; test on student, Classroom and Hinglish layers. Compare against human labels everywhere and the cloud reference on public layers only.

### R8 — Statistics and analysis · W8–W9

Python notebook in `.local/research/analysis/`:

- paired bootstrap 95% CIs for every headline number;
- McNemar for paired message-level comparisons;
- mixed-effects logistic regression for H3: `invented ~ format × log(size) + decoding + (1|message) + (1|family)`;
- Kendall's τ between rankings on the natural and enriched layers (H1);
- Holm correction across H1–H6;
- figures: invented-task rate by format and size with CIs; risk–coverage; grounded-phantom share; confusion of error types.

**Error analysis:** 100 remaining errors from the best configuration, categorised with the trap taxonomy.

### R9 — Writing · W9–W11

| Document | Structure | Notes |
| --- | --- | --- |
| Paper 1 (8 pages + refs) | Intro, related work (R0 table), benchmark, setup, results per RQ, error analysis, limitations, ethics | ARR template; Responsible NLP checklist; anonymised. Start the related-work section in W1 from R0. |
| Paper 2 (6 pages) | System, privacy model, evaluation (Paper 1 numbers, latency/memory, user study), comparison table | Needs a screencast ≤ 2.5 min and an installable package; open-source licence already MIT. |
| Thesis | 9 chapters per B13 | Chapters 3 (system) and 4 (benchmark) can be written as soon as each is done; don't leave them for W11. |

---

## 6. Development plan in detail

Conventions carried over from the rebuild: one branch per phase, small commits, every fix has a test, migrations rehearsed with `./dev npm run check:migration`, exit check = typecheck + `./dev npm test` + smoke test + `./dev doctor`. New migrations start at **016**. Every new IPC channel goes in `shared/ipc.ts` and broadcasts to all windows. Platform differences stay in `electron/platform/`. Every helper call has a fallback.

### D0 — Groundwork and research tooling · W0–W3 · branch `research-tooling` (local only) and `phase-9-groundwork`

| # | Task | Where | Done when |
| --- | --- | --- | --- |
| D0.1 | **Baseline the repo.** Merge `qa-fixes` into `main` locally, tag `v0.2.0-baseline`. Decide whether and where to push (§9). | git | `main` contains all phase work; tag exists |
| D0.2 | **Python in `./dev`.** `./dev python setup` creates a venv in `.local/py` from a pinned interpreter (e.g. `uv` binary in `.local/bin`, caches in `.local/cache`); `./dev py <script>` runs inside it. Requirements file in `.local/research/requirements.txt`: pandas, scipy, statsmodels, scikit-learn, matplotlib, jupyter, mlx-lm, krippendorff. | `dev`, `.local/` | `./dev doctor` still clean after install |
| D0.3 | **Natural-rate sampler.** New `eval/sample-enron.ts`: streaming parse, `Message-ID` dedupe, production triage filter, true reservoir sampling (Algorithm R) with a seed, separate enriched sample disjoint from natural, per-filter counts printed and written to a manifest. | `eval/` | Same seed → same IDs; unit test on a small fixture CSV |
| D0.4 | **Experiment flags.** Extend `eval/evaluate.ts`: `--schema F0..F5`, `--decoding constrained|free`, `--shots k --pos-ratio r --shot-source random|retrieved`, `--verifier none|exact|fuzzy|trained`, `--deadlines code|model`, `--cloud <provider>` (public corpora only; refuse any corpus not on an allow-list), `--parallel n`, `--resume`. Per-message JSONL output, run manifest. Schema variants live in `eval/schemas/`, never imported by `electron/`. | `eval/`, `prompts/taskExtraction.ts` read-only | `--schema F4 --decoding constrained` reproduces today's seed numbers exactly; a test fails if `electron/` imports `eval/schemas` |
| D0.5 | **Labelling mode.** A Settings-hidden window (or a `--label` launch flag) that loads JSONL or a Gmail message, shows the recipient, lets you highlight the evidence span, set title, deadline (with the parser's suggestion), owner, trap tags and notes; keyboard-driven; exports JSONL; records labeller id and whether a model suggestion was visible. | `src/label/`, `electron/label.ts` | Two people can label the 400 pilot messages and the exports merge cleanly |
| D0.6 | **Split extraction and chat models** (BACKLOG P2-1). `config.extractionModel` and `config.chatModel`; router picks per job; Settings shows both; keep-alive so only one large model stays resident. | `electron/services/ai.ts`, `shared/config.ts`, Settings | `eval` and `eval:chat` both pass with different models configured |
| D0.7 | **On-device redaction.** Detect names (contacts + capitalised-token heuristics + the helper's NL tagger), emails, phone numbers, roll numbers, URLs with tokens; replace with stable placeholders per donor; the donor reviews each replacement before export. | `shared/redact.ts`, label window | Test fixtures with Indian names, +91 numbers and SRM roll-number formats all redacted |
| D0.8 | **Action layer.** Typed actions with a risk tier (auto / suggest / ask / never), a quoted reason for unprompted actions, `action_log` (migration 016) with undo data. Move existing task, calendar and Reminders writes behind it. Risky actions are absent from the model's action list. | `electron/services/actions.ts`, `db/migrations/016_action_log.sql` | All current writes go through it; undo works from the log; chat limits unchanged |

### D1 — Classroom and courses · W4–W5 · branch `phase-10-classroom`

| # | Task | Notes |
| --- | --- | --- |
| D1.1 | Enable Classroom API in the Cloud project; add the five read-only scopes (A7.1); reconnect flow explains why. | **Test with an SRM account in W0**; if the admin blocks it, plan for the Gmail-notification fallback. |
| D1.2 | `classroomSync.ts`: courses, coursework, announcements, materials, rubrics, submissions; paging; same error and status model as Gmail sync. | Plain `fetch`, as for Gmail. |
| D1.3 | Coursework with `dueDate` → task by code (no model). Announcements → extractor as suggestions with quotes. `TURNED_IN` → complete. Source `classroom` (migration 017). | Dedupe against Classroom notification emails in Gmail. |
| D1.4 | Fallback: parse Classroom notification emails when the API is blocked. | Same task shape. |
| D1.5 | `courses` table: id, name, teacher and TA emails, linked folder (migration 018). | Teacher emails link mail to courses without a model. |
| D1.6 | Linked folders: user picks a folder per course; only those are read. | Shown in Settings → Sources. |
| D1.7 | File indexer: text/Markdown/code directly; PDFs via a new helper method `pdf.text` (PDFKit, Vision for scanned pages); DOCX/PPTX via unzip + XML; chunks into `file_chunks` + `file_vectors`; reindex on mtime change. | Bump helper protocol version; fallback on Windows: skip PDFs. |

**Exit:** a real course's assignments appear as tasks without a model, rubrics are visible, and course files are searchable.

### D2 — Work sessions v1 · W5–W7 · branch `phase-11-sessions`

| # | Task | Notes |
| --- | --- | --- |
| D2.1 | `workspaces`, `workspace_items`, `plan_steps` (migration 019). | Schema from A6.2. |
| D2.2 | Start a session from a task, a coursework item, the hotkey, or chat ("help me with…"); ambiguous matches ask. | Intent matched against coursework titles and open tasks first. |
| D2.3 | Context pack: same-course and same-teacher rules first, then hybrid search (embeddings + keyword) over synced mail and indexed files; user can remove or add items. | Show the source of every item. |
| D2.4 | Current-truth summary: constrained output, every line has a quote that code verifies (reuse `shared/evidence.ts`); later sources override earlier ones and the override is shown. | This is the "grounded" rail applied to summaries. |
| D2.5 | Planner: model drafts subtasks (title, estimate, depends-on); code places blocks in free slots before the deadline, respecting work hours; nothing written until Accept; blocks go to the AmbientMind calendar through the action layer. | Re-plan when a block passes with its step open. |
| D2.6 | Session panel UI: gallery first, then wired; keyboard complete; follows `design-system.mdc`. | Resume ("continue X") restores pack, plan and notes. |

**Exit:** the DBMS walkthrough works through step 4 on a real course.

### D3 — Help and follow-ups · W7–W8 (Should) · same branch

- D3.1 Study-mode start kit: rubric checklist, report outline, code skeleton with TODOs (optional `qwen2.5-coder:7b`); files written only into the session folder, never overwriting. Full drafting behind a setting with an academic-integrity note.
- D3.2 Open the right files and links (`shell.openPath`, `openExternal`).
- D3.3 Email to professor/TA: a Gmail compose URL opens for the user to send. No `gmail.compose` scope.
- D3.4 Reminders before the deadline; session closes on `TURNED_IN`.

### D4 — Screen help · W10 (Could)

- New helper method `ax.frames` returning element positions; answers name an element; a click-through pointer overlay draws at it.
- Reads only while the hotkey is held; never during calls or full-screen; AmbientMind windows already hidden from capture.

### D5 — Polish and study build · W8–W11

- D5.1 Study build: release build signed with the local identity, installable on participants' Macs; Google test users added (≤ 100; tokens expire every 7 days, so a weekly reconnect prompt).
- D5.2 Measured auto-add: replace the fixed 0.9 with the threshold from the risk–coverage curve, worded in Settings as "about 1 wrong task per 100 messages".
- D5.3 "Why didn't you add this?" view of messages the gate rejected, with the reason.
- D5.4 Study telemetry stays local: an export button produces aggregate counts only, for the participant to send.
- D5.5 Could: daily briefing, Google Tasks sync, Shortcuts runner.
- D5.6 **Research toggle for the viva demo:** a dev-only switch that runs the plain schema with task-heavy examples, so the same newsletter visibly produces a fake task, then doesn't. Compiled out of release builds like the other developer overrides.

---

## 7. Dependencies (what blocks what)

```
D0.1 baseline ─┬─ D0.3 sampler ── R4 Check B/C ── go/no-go ── R3 full labelling ── freeze ── R5 main grid ── R8 stats ── R9 papers
               ├─ D0.4 flags ───┘                                                               │
               ├─ D0.2 python ──────────────────────────────────────────────── R6 LoRA ──────────┘
               ├─ D0.5 label mode ── D0.7 redaction ── donations (needs R1 consent signed)
               ├─ D0.6 model split ─ D0.8 action layer ── D2.5 planner writes ── D3
               └─ D1 Classroom ── D1.7 indexer ── D2 sessions ── D5 study build ── user study ── Paper 2
                      └── Classroom announcements become a benchmark source (R2)
```

The two links that most often break schedules here:

1. **Consent before donations.** If the guide hasn't signed by 3 January, donations slip and RQ4 drops. Send the form in W1.
2. **Pilot timings before grid size.** Don't launch the main grid with an estimate; launch it with measured seconds per call.

---

## 8. Quality gates and working rules

- **Isolation** (`.cursor/rules/isolation.mdc`): every command through `./dev`; models only through `./dev ollama`; Python only in `.local/py`; data, runs and drafts only in `.local/`. Run `./dev doctor` after each session that launched the app.
- **Privacy:** private data (your Gmail, Classroom, donations, `decisions`, study logs) never goes to a cloud model. `--cloud` refuses any corpus not on the public allow-list; add a test for that refusal.
- **Evaluation hygiene:** prompt work only on the dev split; the test split is read only by frozen configurations; every result row carries the prompt hash and model tag.
- **Code:** each phase exits with typecheck, `./dev npm test`, smoke test, `check:migration` for new migrations, and `./dev doctor`. A Bugbot review per phase branch; a security review on D0.8 (action layer) and D1 (new OAuth scopes).
- **Weekly:** a 30-minute review with the guide (Friday), using the gate column in §3. Update the "State" column in §10 the same day.

---

## 9. Disclosure and branches

The GitHub repo is public. The patent assessment says anything pushed counts as disclosure, and the research flags and labelling tool reveal the method.

| Work | Branch | Pushed? |
| --- | --- | --- |
| Research tooling (D0.3–D0.5, D0.7, eval schemas, run scripts) | `research-tooling` | No, until Paper 1 is submitted |
| Product features (D0.6, D0.8, D1–D5) | `phase-9-…` onward | Your call: pushing reveals nothing about the hypotheses, but decide in W0 |
| Data, runs, analysis, drafts | `.local/research/` | Never (git-ignored) |

If you decide against a provisional patent, this restriction relaxes to "don't publish before the arXiv preprint".

---

## 10. Progress tracker

Update weekly. State: not started / in progress / done / dropped.

| Item | Week | State | Note |
| --- | --- | --- | --- |
| §4 decisions locked | W0 | not started | |
| D0.1 baseline | W0 | not started | |
| D0.2 Python in `./dev` | W0 | not started | |
| R0 novelty table | W1 | not started | |
| R1 guideline v1, consent forms sent | W1 | not started | |
| D0.3 sampler | W1 | not started | |
| D0.4 experiment flags | W1 | not started | |
| R4 Check B (κ) | W2 | not started | |
| R4 Check C (pilot grid) | W2 | not started | |
| D0.5 labelling mode | W2 | not started | |
| D0.6 model split | W2 | not started | |
| Go/no-go | W3 | not started | |
| D0.7 redaction, D0.8 action layer | W3 | not started | |
| D1 Classroom | W4–W5 | not started | |
| Labelling ≥ 800 | W5 | not started | |
| Test set frozen | W6 | not started | |
| Main grid complete | W7 | not started | |
| D2 sessions to step 4 | W7 | not started | |
| H5 LoRA | W8 | not started | |
| Study build installed | W8 | not started | |
| User study | W9–W10 | not started | |
| Paper 1 draft | W10 | not started | |
| Paper 2 draft + screencast | W11 | not started | |
| Thesis | W11 | not started | |

---

## 11. This weekend and next week (W0–W1 checklist)

1. Fill in §4 with the guide, or alone and confirm on Monday.
2. Ask the labelling partner; confirm availability over 21 December–3 January.
3. Try connecting an SRM Google account to a Classroom test call; note whether the admin blocks third-party apps.
4. Download Enron (CMU tarball) and MailEx into `.local/research/data/raw/` (needs full network access); read MailEx's licence.
5. D0.1: merge `qa-fixes` into `main` locally and tag the baseline.
6. D0.2: add Python to `./dev`.
7. Start R0's novelty table and R1's guideline v1; send the consent draft to the guide by Friday 18 December.
8. D0.3 and D0.4, so the pilot can start on 21 December.
9. Pull the pilot models through `./dev ollama pull`: `qwen3:1.7b`, `qwen3:8b`, `gemma3:4b`, `llama3.2:3b`.
