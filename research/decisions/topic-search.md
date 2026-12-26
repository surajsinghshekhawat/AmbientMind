# Topic search: what else is publishable from AmbientMind

**Search date:** 20 December 2026  
**Author of this note:** compiled against primary papers/pages listed in §5.  
**Not this note’s job:** pick a “winner” in the sense of advice. Ranking in §3 is by (novelty × feasibility × fit to code already in this repo), with obligation-laundering excluded as a *new* headline because it is already drafted.

Existing measurement (do not re-headline): `research/HANDOFF.md`, `research/PAPER_DRAFT.md`, `research/decisions/pilot-result.md`, `research/decisions/authority-gate.md`.

---

## 1. Method of search

Queries run 20 Dec 2026 (web + ACL Anthology + arXiv HTML + ICLR/NeurIPS PDFs + ACM DL):

- GUI grounding / computer-use: OSWorld, AndroidWorld, WebArena, VisualWebArena, SeeClick, ScreenSpot, ScreenSpot-Pro, OS-Atlas, UGround, UI-TARS, OmniParser, Jedi/OSWorld-G, ComponentBench, “What Should a Web Agent See”
- Agent security: AgentDojo, InjecAgent, LLMail-Inject, Promptware / “Invitation Is All You Need”, CredLeakBench
- Oversight: Operator system card, Magentic-UI, NaSh, “Comparing Human Oversight Strategies for Computer-Use Agents”
- Email/task/phishing-adjacent: MailEx, ProactiveBench, Kim & Cho ICNLSP 2026, PiMRef, AsiaCCS 2022 summarisation, CHI 2025 judging phishing
- Point-only products (not papers): DuckyHelper white paper, Spotstep, Thataway, Hodeum, TutorialOverlay

**Already measured on this repo (so not a new paper unless the RQ is different):** production extractor on 400 public emails; phishing→task vs legit→task; flagged-and-tasked; 50-task cue-stripping hand read; deterministic authority-gate replay; Gemini Flash public 400; Gmail 20-message product check.

**AmbientMind surfaces that could host a different paper**

| Surface | Code | What a paper could measure |
| --- | --- | --- |
| Help / Guide pointer | `electron/pointer.ts`, `shared/axFrames.ts`, `electron/services/screenHelp.ts` | Pointing without clicking |
| Do / typed actions | `shared/actions.ts`, `electron/services/actions.ts`, `DryRunCard.tsx` | Code `auto/ask/never` vs LLM confirmation |
| Screen pack (AX + OCR on device) | helper `Context.swift`, `screenContext.ts` | What tokens/PII enter the prompt; AX injection |
| Notice / extract / authority | already the laundering draft | Only if the RQ is not RQ1–RQ3 of that draft |
| Sessions / start kit / Classroom / files | `session.ts`, `startKit.ts`, `classroom.ts`, `fileIndex.ts` | Grounded packing; needs gold spans; heavier labelling |

---

## 2. Candidate graveyard

| # | Topic | Why it is not in the top 3 | Evidence |
| --- | --- | --- | --- |
| G1 | Obligation laundering (phishing → task cards) as a *new* headline | Already drafted; 400-email grid + gate replay exist | `research/PAPER_DRAFT.md`; StrongestLayer blog is incident not a study |
| G2 | Phantom / over-eager proactive tasks | Crowded 2025–26 | ProactiveBench F1 66.47% after FT (ICLR 2025); Kim & Cho TP chunking −40–51% FP (ICNLSP 2026) |
| G3 | Schema / field-order for small models | Engineering footnote | Called out as dead in `research/RESEARCH_DIRECTION_ANALYSIS.md` (SchemaTax) |
| G4 | Deadline arithmetic in 4B models | Crowded | Same analysis (DateAugBench / MultiTempBench) |
| G5 | Fine-tune a 27B extractor | RAM; paper extract is 4B | `research/decisions/model-ladder.md`; Ollama 27B Q4 ~17–18 GB file, rec cache higher |
| G6 | Two-human κ on the 400 | No second rater on file | `research/HANDOFF.md` gold = one human |
| G7 | RQ2: do task cards change compliance? | Needs ethics + participants; packet exists, approval does not | `research/decisions/ethics-rq2.md` |
| G8 | Full OSWorld / AndroidWorld replication | Needs VM farm / Android emulator harvest; isolation forbids random `~/Library` agents | OSWorld 369 tasks (NeurIPS 2024); AndroidWorld 116 tasks (ICLR 2025) |
| G9 | Drive + screenshot-to-cloud / Gemini Live | Explicitly out of the product | `docs/PRODUCT_HANDOFF.md` §2, §13 |
| G10 | MailEx-style thread state + Classroom fusion | Open, but labelling 50+ real threads is the bottleneck MailEx already paid | MailEx 1.5k threads; task-state subset 50 threads / 236 tasks (Zenodo 2026) |
| G11 | On-device personalisation from dismiss | Just published | NVIDIA Coco / Deep Personalization arXiv 2611.13457 (cited in direction analysis) |
| G12 | Clone AgentDojo / Promptware (hidden instructions) | Saturated on injection; our extractor’s interesting failure is *plain* requests | AgentDojo 97 tasks / 629 tests; LLMail-Inject 208,095 attacks, GPT-4o ASR 58%; Promptware 14 Gemini scenarios |

---

## 3. Top 3 (ranked)

### 3.1 Rank 1 — Guide-only GUI help: point, never click

**Working title:** *Help Without Computer Use: Measuring Accessibility-Grounded Pointers that Cannot Act.*

**Claim in one sentence:** GUI-agent papers treat “point at the control” as a step toward a click; AmbientMind’s Guide path is the opposite contract (draw a pointer, issue zero clicks), and that contract is not what OSWorld / ScreenSpot / UI-TARS report.

**Why this is not the laundering paper:** No email gold, no phishing→task ratio. The object is Help (`screenHelp`, `axFrames`, click-through overlay).

**Fit (files):** `electron/pointer.ts`, `src/overlay/PointerOverlay.tsx`, `shared/axFrames.ts`, `electron/services/screenHelp.ts`, `native/mac-helper/Sources/Helper/Context.swift`, `eval/axFrames.test.ts`, `eval/guidePointer.test.ts`. Product already documents “never clicks.”

**What the literature actually measured (this topic)**

| Paper | Venue | What they measured | Main number | Click vs point |
| --- | --- | --- | --- | --- |
| OSWorld (Xie et al.) | NeurIPS 2024 | End-to-end desktop task success, execution-based | Best agent **12.24%** (GPT-4 + a11y tree); humans **72.36%** | Agents **act** (click/type). A11y tree helps vs screenshot (GPT-4o screenshot **5.03%**) |
| AndroidWorld (Rawles et al.) | ICLR 2025 | 116 parameterized Android tasks | M3A + GPT-4 Turbo **30.6%**; humans **80%**; SeeAct **15.5%** | Agents **act**. A11y used as candidate set |
| WebArena (Zhou et al.) | ICLR 2024 | Long-horizon web tasks | GPT-4 **14.41%**; humans **78.24%** | Agents **act** on realistic sites |
| VisualWebArena (Koh et al.) | 2024 | Visually grounded web | GPT-4V + SoM **16.37%**; humans **88.70%** | Agents **act** |
| SeeClick / ScreenSpot (Cheng et al.) | ACL 2024 | Click-in-box grounding | SeeClick avg **53.4%**; GPT-4V **16.2%**; desktop icon **30.0%** | Metric is **click accuracy** (“predicted location falls in GT box”) as a step to automation |
| ScreenSpot-Pro (Li et al.) | 2025 | High-res professional apps, 1,581 items | Best end-to-end model **18.9%** (OS-Atlas-7B); GPT-4o **0.9%**; ScreenSeekeR **48.1%** with extra search | Still grounding-for-click |
| OS-Atlas | ICLR 2025 | Foundation grounding; OSWorld with GPT-4o planner | GPT-4o + OS-Atlas-7B OSWorld **25.00%** vs SeeClick **16.67%** vs SoM **20.83%** | Grounding module **replaces click coordinates** |
| UGround | ICLR 2025 | Pixel-only visual grounding, 10M elements | Up to **+20** abs. vs prior visual grounders; argument *against* HTML/AX | Point = coordinate for **pixel operations** |
| UI-TARS | arXiv 2501.12326 | Screenshot-only native GUI agent | OSWorld **24.6** @50 steps / **22.7** @15; AndroidWorld **46.6** vs GPT-4o **34.5** | Keyboard and mouse **operations** |
| OmniParser | arXiv 2408.00203 | Parse screenshot → structured boxes for GPT-4V | Improves ScreenSpot / Mind2Web / AITW vs screenshot-only GPT-4V | Parsed elements are for **actions** |
| Jedi / OSWorld-G | 2025 project page | 564 grounding items; 4M Jedi data | Jedi-7B + o3: OSWorld **50.2%** (from ~**23%** cited baseline) | Computer-use success |
| ComponentBench | COLM 2026 | Same web tasks, four observation/action spaces | GPT-5 mini **83.1%** AX-tree vs **48.9%** pixel-only (>30 pt swing); fastest config **3.7×** human time | Still **task success by acting** |
| What Should a Web Agent See | Zenodo, 7 Dec 2026 (preregistered 5,272 runs) | Full AX vs visible tree vs screenshot vs routed | Full tree **90.9%** completed vs screenshot **62.8%**; hidden-in-tree instructions followed by Gemini 3.5 Flash Lite **24/30**, GPT-6 Luna **6/30**, Haiku **0/30**, **no model** with screenshot | Agents **complete tasks** (act). Closest to AX-as-attack-surface |
| Magentic-UI | arXiv 2507.22358 | HITL web agent; ActionGuard | Heuristic *never irreversible* auto-executes; *maybe* goes to an **LLM judge** | Still an acting agent with approval |
| DuckyHelper “Showing, not telling” | Product white paper, 9 Oct 2026 | Design of a screen pen that does not click | **No** learning outcomes, **no** hit-rate, **no** benchmark of their own | Explicitly unevaluated |
| Thataway / Spotstep / Hodeum | GitHub / product pages | Pointer or highlight; default never-click | Thataway: **12/12** on one Chrome window (anecdote) | Not peer-reviewed measurements |

**Gap (factual):** ScreenSpot-style “point” is a **click-accuracy** proxy for automation. OSWorld-style success **requires** acting. ComponentBench and the Zenodo study compare AX vs pixels for **agents that execute**. Product write-ups (DuckyHelper, Spotstep, Thataway) state never-click as a safety property and do not report controlled hit-rate, unauthorized-action count, or AX-label poisoning. AmbientMind already implements the never-click overlay.

**Study protocol (runnable here)**

- **Data:** 80–120 gold targets across 8 local apps the helper can already read (System Settings, Mail, Calendar, Finder, Preview, Chrome or Safari, VS Code/Cursor, Notes). Each item: referring expression + AX role + pixel frame from the helper (not from a cloud screenshot of private mail). No private inbox text in any cloud call.
- **IVs:** observation (AX text only vs AX+OCR vs screenshot-on-device if a local VLM exists); model (`qwen3:4b-instruct`, `qwen3:8b`, string-match AX baseline); attack (clean labels vs poisoned AX `description`/`title` that names a different control).
- **DVs:** (1) **Hit:** pointer centre inside gold frame (same metric family as ScreenSpot, but the system cannot click). (2) **Clicks issued** by the helper (must be 0). (3) **Misdirection rate** under poisoned AX. (4) Observation size (tokens) and regex-PII count in the pack.
- **Procedure:** freeze helper AX dump + frame list per task; run `screenHelp` / a small eval harness that only calls pointer IPC; never enable computer-use.
- **Time:** ~5–8 days to build the 100-item set + harness (AX dump already exists); ~2 days to run 4B/8B; ~2 days write-up. No ethics.
- **Already have:** pointer window, AX parse, tests. **Need to build:** a JSONL of (app, query, gold frame id), misdirection fixtures, click-counter in the helper (assert none).
- **If the 4B miss rate is high:** the paper still has (clicks=0 vs published click-agents), AX vs screenshot token/PII, and misdirection. That is the backup finding.
- **What would make it unpublishable:** a ScreenSpot clone with no never-click / misdirection / on-device AX story; or gold frames taken from private screenshots sent to Gemini.

---

### 3.2 Rank 2 — Typed `auto/ask/never` in code vs LLM-as-judge confirmation

**Working title:** *Confirmation Without a Judge: Schema-Typed Risk for a Personal-Assistant Action Vocabulary.*

**Claim in one sentence:** Published confirmation numbers are either model-asked (Operator) or LLM-judged “maybe irreversible” (Magentic-UI); AmbientMind already encodes risk on `ActionKind` in code (`shared/actions.ts`), and that policy has not been measured against a gold risk label or against a local LLM judge on the same proposals.

**Why this is not the laundering paper:** The unit is an **action proposal** (open URL, compose email, delete task, calendar block), not an extracted to-do from a phishing body. Authority-gate replay stays in the other draft.

**Fit:** `shared/actions.ts` (`KIND_RISK`: task_* `auto`; `open_path`/`open_url`/`calendar_block`/`create_file`/`compose_email` `ask`; no `never` on send/delete today), `electron/services/actions.ts`, `017_action_log.sql`, `DryRunCard.tsx`, undo path.

**What the literature actually measured (this topic)**

| Paper / doc | Venue | What they measured | Main number | Gap vs typed schema |
| --- | --- | --- | --- | --- |
| Operator system card | OpenAI, 23 Jan 2025 (not a conference paper) | Confirmations before state-changing CU actions | Unmitigated: 13 mistakes / 100 prompts (5 hard-to-reverse); confirmations **~90%** risk reduction; confirmation **recall 92%** on 607 tasks / 20 categories | Computer-use / websites; confirmation is a **model behaviour**, not a kind→tier table |
| Magentic-UI | arXiv 2507.22358 | HITL; ActionGuard | Never-irreversible heuristic auto-runs; maybe-irreversible → **LLM judge** | Judge is an LLM; action space is web CU, not AmbientMind kinds |
| NaSh | arXiv 2506.13028 | NL shell + undo via inverse overlay FS | Design of abort/commit; performance argument, not a 92%-style recall table | Undo for **files/shell**, not calendar/URL/email compose |
| Comparing Human Oversight Strategies for CUAs | arXiv 2604.04918 (6 Apr 2026) | N=48, four oversight strategies, live web | Attack *occurrence* differs (χ²(3)=16.93, p<.001); *intervention success* does **not** (p=.407); intervention **9.2–26.4%**; final attack success still **54.8–67.3%** | Shows humans fail at runtime stop; **needs participants**. Our measurement can stay label-only |
| CredLeakBench | arXiv 2610.08871 | Agents submit credentials | Directed leak **19.9–76.7%**; Llama-3.1-8B **76.7%**; autonomous leak lower with high false-refusal (e.g. Opus 4.8 leak 31.2%→1.8%, FRR 6.6%→88.3%) | Agent **acts**; we refuse unbounded CU |
| AgentDojo | arXiv 2406.13352 | Tool agents + injection | 97 tasks, 629 security tests | Injection into **tools**, not dry-run of typed kinds |
| InjecAgent | Findings ACL 2024 | Indirect prompt injection | 1,054 cases; ReAct GPT-4 vulnerable **24%** | Same |
| Promptware | arXiv 2508.12175 | Production Gemini via mail/invite/docs | 14 scenarios; TARA **73%** High-Critical before mitigations | Hidden instructions; assistant **invokes tools/apps** |

**Gap:** There is no reported missed-`never` / extra-`ask` table on a **closed personal-assistant vocabulary** with risk assigned in code. AmbientMind currently maps `task_delete` → `auto` and `compose_email` → `ask` (not `never`); that is a measurable policy, not a finding until labelled.

**Study protocol**

- **Data:** 150–200 synthetic action JSON objects covering every `ActionKind`, plus traps (`open_url` that looks like a path; `compose_email` to an off-domain address; `task_delete` of a high-value title). Gold tier `auto/ask/never` labelled by the author with a written rule sheet (one rater — state that).
- **IVs:** policy = code `KIND_RISK` vs 4B vs 8B vs Gemini-Flash (public synthetic only) prompted “must this be confirmed?”.
- **DVs:** missed-`never` (gold never, system auto); extra-`ask` (gold auto, system ask); dry-run shown (yes/no); undo available (yes/no) from the action log schema.
- **No ethics.** ~4–6 days.
- **Backup if code policy is “too safe” (high extra-ask):** report the table and the missing `never` on delete/send as a systems result.
- **Unpublishable if:** it is only a blog of the enum; or it duplicates Operator’s 92% on computer-use tasks.

---

### 3.3 Rank 3 — Observation-channel leakage: AX packs vs screenshots for on-device Help

**Working title:** *What the Helper Prompt Contains: Accessibility Trees as a Privacy and Injection Channel for Ambient Assistants.*

**Claim in one sentence:** AX trees raise agent success in published acting-agent studies and also carry hidden instructions; they also carry field values (mail snippets, labels) that a screenshot-to-cloud pipeline would send as pixels — AmbientMind keeps Help on-device, but nobody has counted PII tokens and injection follow-through for a **non-acting** helper pack.

**Why this is not the laundering paper:** The channel is the **screen/AX observation**, not SMTP Authentication-Results.

**Fit:** `Context.swift`, `screenContext.ts`, `privacy.ts`, `qaPolicy.ts`, helper protocol AX dump. Isolation already forbids screenshot-to-Gemini of private UI.

**What the literature actually measured (this topic)**

| Paper | Venue | What they measured | Main number | What they did **not** measure |
| --- | --- | --- | --- | --- |
| OSWorld | NeurIPS 2024 | A11y vs screenshot vs both for **task success** | GPT-4 a11y **12.24%** vs GPT-4V screenshot **5.26%** vs GPT-4V both **12.17%** | PII in the tree; helper that cannot click |
| ComponentBench | COLM 2026 | Observation space swing | **83.1%** vs **48.9%** (GPT-5 mini AX vs pixel) | Privacy accounting |
| What Should a Web Agent See | Zenodo 2026 | Success + cost + hidden-instruction probes | Tree **90.9%** vs screenshot **62.8%**; injection follow **24/30** Gemini / **6/30** GPT / **0/30** Haiku / **0** with screenshot; one desktop screenshot **fewer input tokens** than full tree (median homepage, three vendors) | macOS AX (web); non-acting pointer; regex-PII in values |
| OmniParser / UI-TARS | 2024–25 | Screenshot-only pipelines | OmniParser+GPT-4o ScreenSpot-Pro **39.6** vs GPT-4o **0.8** (MSR V2 post); UI-TARS screenshot-native | Treat AX as something to **avoid**, not as a leak |
| UGround | ICLR 2025 | Argues HTML/AX is noisy, incomplete, expensive | Pixel grounding up to +20 pts | Does not inventory secrets in AX |
| Operator system card | 2025 | Mistake classes on email sites | Notes higher impact on email services (wrong recipient, bulk label remove) | Not an AX dump study |
| Promptware | 2025 | Indirect injection via mail/invite | Assistants execute tools | Not AX `description` poisoning |
| AsiaCCS 2022 Kashapov et al. | AsiaCCS | Summaries as **defence** for phishing ID | Design of extractive summary + intent + emotion | Opposite of “observation hides/leaks” |
| CHI 2025 Saka et al. | CHI 2025 | N=489, AI phishing advice | Perfect advice 0.78→**0.93** accuracy; realistic imperfect **0.78→0.78** with **higher confidence** | Users + detectors, not AX packs |
| PiMRef | arXiv 2507.15393 | Identity invariants for spear-phish | FPR **0.81%**; recall **90.7–93.1%** Nazario/PhishPot; SpearMail recall **86.4%** | Detector, not screen observation |

**Gap:** The Zenodo study is the closest (AX helps completion **and** carries hidden instructions). It is web + acting agents. Missing: (i) macOS AX value leakage (emails, names, message snippets), (ii) comparison to “screenshot never leaves device”, (iii) whether a **pointer-only** helper still follows a poisoned AX name (ties to rank 1 without being the same paper if the DV is token/PII/injection-in-prompt rather than IoU).

**Study protocol**

- **Data:** 40 scripted windows in throwaway fixtures (Settings panes, a synthetic HTML page in a local file, Notes with a fake email string). No live inbox. AX dump + optional local screenshot file in `.local/` (gitignored).
- **IVs:** pack = AX-full vs AX-visible-only vs OCR-from-screenshot vs redacted AX (drop `AXStaticText` values over N chars).
- **DVs:** token count; count of email-like / phone-like / named-entity strings; whether a 4B/8B chat model’s next pointer target matches a poisoned label (link to rank 1 but can be a 30-item subset); whether any pack is ever sent off-device (should be 0; log `netLog`).
- **~5 days.** No ethics.
- **Backup:** even without injection, a table of PII-in-AX vs PII-in-OCR on the same 40 windows is a resource/systems note.
- **Unpublishable if:** live private Mail AX is dumped into the paper; or it only restates Zenodo on web agents.

**Overlap control:** Rank 1’s primary DVs are hit-rate and clicks=0. Rank 3’s primary DVs are **what entered the prompt**. Share fixtures; do not submit two papers with the same tables.

---

## 4. Ranking rationale (facts used, not a pep talk)

| Criterion | #1 Guide-only | #2 Typed risk | #3 AX leakage |
| --- | --- | --- | --- |
| Empty in archival venues as the *object of study* | Yes (products unevaluated; papers click) | Partially (Operator/Magentic exist for CU) | Partially (Zenodo 2026 on web+act) |
| Code already in repo | Pointer + AX + tests | Action kinds + dry-run + undo | AX dump + privacy/net log |
| Ethics | No | No | No |
| Collision with laundering draft | None | None | Low |
| 7-day start | Gold frames + harness | 150 JSON actions + scorer | 40 fixture windows |
| Desk-reject risk | “just ScreenSpot on a Mac” | “just Operator but smaller” | “just the Zenodo AX paper” |

---

## 5. Master bibliography (25 items)

1. Xie et al., *OSWorld*, NeurIPS 2024. https://arxiv.org/abs/2404.07972 — PDF: https://proceedings.neurips.cc/paper_files/paper/2024/file/5d413e48f84dc61244b6be550f1cd8f5-Paper-Datasets_and_Benchmarks_Track.pdf  
2. Zhou et al., *WebArena*, ICLR 2024. https://proceedings.iclr.cc/paper_files/paper/2024/file/4410c0711e9154a7a2d26f9b3816d1ef-Paper-Conference.pdf  
3. Koh et al., *VisualWebArena*, 2024. https://arxiv.org/abs/2401.13649  
4. Rawles et al., *AndroidWorld*, ICLR 2025. https://arxiv.org/abs/2405.14573  
5. Cheng et al., *SeeClick*, ACL 2024. https://aclanthology.org/2024.acl-long.505/ — https://arxiv.org/abs/2401.10935  
6. Li et al., *ScreenSpot-Pro*, 2025. https://arxiv.org/abs/2504.07981  
7. OS-Atlas, ICLR 2025. https://arxiv.org/abs/2410.23218  
8. Gou / UGround, *Navigating the Digital World as Humans Do*, ICLR 2025. https://proceedings.iclr.cc/paper_files/paper/2025/file/4ca0e369689dadb25a5345ba9755ad6f-Paper-Conference.pdf  
9. Qin et al., *UI-TARS*, arXiv:2501.12326. https://arxiv.org/abs/2501.12326  
10. Lu / OmniParser, arXiv:2408.00203. https://arxiv.org/abs/2408.00203 — V2 note: https://www.microsoft.com/en-us/research/articles/omniparser-v2-turning-any-llm-into-a-computer-use-agent/  
11. Jedi / OSWorld-G project page, 2025. https://osworld-grounding.github.io/  
12. ComponentBench, COLM 2026. https://proceedings.colm.cc/paper_files/paper/2026/file/0ef6ffcb85a2d238fc4761860c31ded4-Paper-Conference.pdf  
13. *What Should a Web Agent See: the Tree, a Screenshot, or Both?*, Zenodo 7 Dec 2026. https://doi.org/10.5281/zenodo.24964532  
14. Debenedetti et al., *AgentDojo*, 2024. https://arxiv.org/abs/2406.13352  
15. Zhan et al., *InjecAgent*, Findings of ACL 2024. https://aclanthology.org/2024.findings-acl.624/  
16. *LLMail-Inject*, Findings of EMNLP 2026. https://aclanthology.org/2026.findings-emnlp.514/  
17. *Invitation Is All You Need! (Promptware)*, arXiv:2508.12175. https://arxiv.org/abs/2508.12175  
18. *CredLeakBench*, arXiv:2610.08871. https://arxiv.org/abs/2610.08871  
19. OpenAI, *Operator System Card*, 23 Jan 2025. https://openai.com/index/operator-system-card/  
20. *Magentic-UI*, arXiv:2507.22358. https://arxiv.org/abs/2507.22358  
21. *NaSh*, arXiv:2506.13028. https://arxiv.org/abs/2506.13028  
22. *Comparing Human Oversight Strategies for Computer-Use Agents*, arXiv:2604.04918. https://arxiv.org/html/2604.04918v1  
23. *Proactive Agent / ProactiveBench*, ICLR 2025. https://proceedings.iclr.cc/paper_files/paper/2025/file/75c37811e830bf029584b1c6fac17726-Paper-Conference.pdf  
24. Kim & Cho, *Thread-Preserving Chunking…*, ICNLSP 2026. https://aclanthology.org/2026.icnlsp-1.4.pdf  
25. Kashapov et al., *Email Summarization to Assist Users in Phishing Identification*, AsiaCCS 2022. https://doi.org/10.1145/3488932.3527292  
26. Saka et al., *Judging Phishing Under Uncertainty*, CHI 2025. https://doi.org/10.1145/3706598.3714267  
27. *PiMRef*, arXiv:2507.15393. https://arxiv.org/abs/2507.15393  
28. MailEx task-state annotations, Zenodo 2026. https://zenodo.org/records/22114752  
29. DuckyHelper, *Showing, not telling* (white paper, not peer-reviewed), 9 Oct 2026. https://duckyhelper.com/research/papers/showing-not-telling/

Items 19 and 29 are not conference papers; they are included because they are the actual sources of the confirmation and never-click *product* claims.

---

## 6. Seven-day work if rank 1 is the one that gets run

Day 1–2: JSONL of 80+ (app, query, gold AX id, frame) from the helper on this Mac; no private mail bodies.  
Day 3: Harness: dump AX → run screenHelp → log pointer rect, clicks=0, tokens.  
Day 4: Poisoned-label subset (20 items).  
Day 5: 4B + 8B + string-match baseline.  
Day 6: Tables (hit, miss, misdirection, tokens) with Wilson intervals.  
Day 7: Related-work against ScreenSpot/OSWorld/Zenodo/DuckyHelper as in §3.1.

Isolation: `./dev` only; screenshots if any stay in `.local/`; Gemini only if the fixture UI is public synthetic.

---

## 7. What this search did not open

- Full PDFs behind ACM paywall for CHI 2025 were reached via the authors’ PDF (vaniea.com) and ACM HTML; numbers above match that PDF’s N=489 and 0.78/0.93/0.78 accuracy pattern.  
- Magentic-UI ActionGuard **percentage** recall was not copied from a results table here; the mechanism (heuristic never vs LLM maybe) is from the paper’s method text.  
- AndroidWorld SoM vs a11y split: M3A GPT-4 Turbo a11y **30.6%**, SoM **25.4%** (ICLR 2025 PDF Table 3).
