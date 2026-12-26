# Fresh research topics for AmbientMind (not phishing)

**Date:** 20 December 2026
**Scope:** Any part of AmbientMind except mail security. Earlier topic notes (obligation laundering, pointer, action risk, AX leakage) are ignored here.
**Rule for "novel":** the core result must not already appear in a paper we could find. A topic dies if its main experiment is a weaker copy of published work.
**Rule for "doable":** one student, one MacBook Pro (M5 Pro, 24 GB), public data, no ethics approval, a B.Tech timeline.

Sources were read on 20 Dec 2026 through web search, arXiv, ACL Anthology, ACM DL, IEEE and Zenodo pages. Numbers marked *(unverified)* were seen only in a search excerpt or secondary summary.

---

## 1. Candidates considered and why most died

| # | Candidate | Verdict | Evidence that killed it (or saved it) |
| --- | --- | --- | --- |
| 1 | **Energy, freshness and memory cost of an always-on local LLM assistant** | **Shortlisted (rank 1)** | Nothing measures daily energy against event-to-card delay for background LLM work driven by real arrival traces. Neighbours each cover one side: CoolFill (delay and heat), Agent.xpu (synthetic arrivals, J/token), EdgePace (freshness, robotics). See §2. |
| 2 | **Constraint loss when an assignment brief becomes an AI checklist** | **Shortlisted (rank 2)** | The mechanism is known (summaries drop "do not" rules: ConPACT, Governance Decay, Gamage 2026). Nobody measures it on real coursework briefs by constraint type, with number/date distortion and marks at risk. See §3. |
| 3 | When should an ambient assistant interrupt? | Dead: crowded | ProactiveBench (ICLR 2025, F1 66.47% after fine-tuning); PRISM (2026, −22.78% false alarms); graph trigger controller (arXiv 2605.30152, 13.99 ms/event on a laptop); LLM interruptibility user study (AHs 2026, N=21). |
| 4 | Generic "summaries drop prohibitions" | Dead as a headline | ConPACT: 17% retention of side constraints; Governance Decay: violations 0%→30% after compaction; Gamage: prohibition compliance 73%→33% while requirements stay at 100%. Survives only as the mechanism behind candidate 2. |
| 5 | Vague deadlines ("EOD", "early next week") | Dead: old and needs human raters | Microsoft "Managing Uncertainty in Time Expressions" already measured it: 36.2% of email time expressions are imprecise, with crowd interpretations per weekday (308 workers). Redoing it needs crowdworkers. |
| 6 | Hinglish / code-mixed task extraction from group chats | Dead for now: no public gold data | Only a 1,190-message binary task dataset (Propulsion Tech Journal 2026, ~35% Hinglish) and hobby repos (TL-DR: 7 gold items; TaskMind: 131 training messages). Building a dataset from private WhatsApp groups raises privacy and consent problems. |
| 7 | Cross-source task deduplication (Classroom + mail + calendar) | Dead: no shareable multi-source data | MailEx task-state set has 50 threads / 236 tasks, mail only. Real multi-source personal data cannot be published. |
| 8 | Per-token energy of 1.7B/4B/8B on Apple silicon | Dead: done | MELTing point (MobiCom 2024), GreenBench (arXiv 2608.28667), Jareño et al. (FGCS 2026). Used only as calibration inside candidate 1. |
| 9 | On-device personalisation from dismissals | Dead: just published | NVIDIA Coco / Deep Personalization (arXiv 2611.13457): F1 0.199→0.515 in a week-long study. |
| 10 | Calendar scheduling / date arithmetic in small models | Dead: crowded | NATURAL PLAN, DateAugBench, MultiTempBench and several 2026 temporal benchmarks. |

---

## 2. Rank 1: The cost of being ambient

**Working title:** *The Cost of Being Ambient: Energy, Freshness and Memory Trade-offs of Background LLM Assistants on a Laptop.*

### 2.1 Claim

An always-on assistant does not run one prompt. It wakes on every new email, calendar change or screen event, all day. Design choices decide how much battery it eats and how stale its task cards are:

- run each event immediately, batch every N minutes, or wait for AC power;
- keep the model loaded (Ollama `keep_alive`) or unload and cold-load;
- 1.7B vs 4B vs 8B;
- 4B extractor and 8B chat model co-resident, or one model.

The study measures the energy-versus-freshness trade-off of these policies on a real laptop, replaying real mailbox arrival times, with memory pressure from normal apps open.

### 2.2 Why it is novel (what exists, what does not)

| Source | Status | What it measured | Main numbers | What it does not do |
| --- | --- | --- | --- | --- |
| CoolFill, Wan, Tan, Wang, Zhou, "Harvest Early, Cool Late" | Preprint, arXiv 2612.28004, 17 Dec 2026 | Foreground time-to-first-token vs background delivery under thermal throttling, M4 MacBook Air 24 GB, Qwen2.5-7B 4-bit | Continuous background work inflates foreground TTFT 41.5%, 72% of it from throttling *(subagent read)*; CoolFill cuts median post-tool TTFT 19.2%, reclaims 66.1% of slowdown, keeps 91.5% of background latency gain | No daily energy, one model, zero swap by design, coding-agent workload instead of email/calendar arrivals |
| Agent.xpu, Wei et al. | Preprint, arXiv 2506.24045 | Proactive + reactive LLM flows on Intel Core Ultra (iGPU+NPU) | 1.2–4.9× proactive throughput; ≥91% lower reactive latency; 26.8% less energy than OpenVINO | Synthetic Poisson arrivals (1–30 req/min, 15-min traces); J/token not J/day; no batching interval or keep-alive knobs; not unified memory |
| EdgePace | Preprint, arXiv 2610.37307 | Deadline misses vs LLM output freshness on unified-memory devices (OnePlus 13, Jetson) | 24.1–96.1% fewer misses; keeps 64.9–98.5% of throughput | Robotics sensor loops; no energy |
| EnerInfer | Preprint, arXiv 2606.23001 | NPU/DDR frequency choice for background inference under a quality floor | 10–15% efficiency gain on a laptop; 4.2–11% end-to-end once the display is counted | Frequency knob only; per request; custom power hardware |
| "Do Proactive Agents Need an LLM to Decide When to Act?", Liu et al. | Preprint, arXiv 2605.30152 | Cost per event of the trigger model | On an M3 Pro laptop: graph model 13.99 ms/event vs Qwen3-0.6B 162.3 ms vs Qwen3-8B 1,156.8 ms; ~220 MiB resident | Argues silent assistants still pay inference cost but reports no joules |
| Jagarin | Preprint, arXiv 2603.05069 | Architecture for hibernating phone duty agents | Exact alarm 35 ms late; inexact ~4 min or deferred ~23 h | States "we report no battery measurements" |
| MELTing point, Laskaridis et al. | MobiCom 2024 | On-device LLM energy on phones | iPhone 14 Pro 13.8 W sustained, >18 W peak; 0.16–0.21 mWh/token; ~490–591 prompts per battery; says continuous execution "remains elusive" | One-shot prompts; no laptop; no arrivals |
| GreenBench | Preprint, arXiv 2608.28667 | Per-token energy, M4 Pro 48 GB, Ollama | Reports 0.41–0.47 W package power during inference, 4.4–11.6 mJ/token | Single request; system power assumed (10 W). Its package figure conflicts with independent powermetrics readings of ~13–16 W on an M4 during decode (blog), so treat as unreliable |
| Ul Haq, "Measuring the Energy of On-Device LLM Inference" | Preprint (review), Zenodo 24482746 | How 33 studies measure energy | Only 33% say how they handle idle power; idle was 11.23 W of 14.00 W gross on one laptop (~80%); a result moved from 65.5% to 80.4% depending on idle subtraction | Method guidance; gives the reporting checklist to follow |
| ServerlessLLM, Fu et al. | OSDI 2024 | Cold-start model loading on GPU servers | 10–200× lower startup latency; with a 5-min keep-alive >40% of Azure functions have >25% cold-start rate | Latency only; servers |
| mzCache, Yu et al. | Preprint, arXiv 2609.01338 | Evicting/restoring LLM memory while a phone multitasks | Full eviction inflates TTFT 18–20× (swap to flash) | Android, one model, no background event workload |
| TailEnder, Balasubramanian et al. | IMC 2009 | Batching delay-tolerant transfers (including email, real user logs) for radio energy | ~60% of 3G energy is tail energy; online scheduler within 2× of optimal | Radios, not inference. The idea this study tests on LLMs |
| Zeus (You, Chung, Chowdhury) / ML.ENERGY (Chung et al.) | NSDI 2023 / NeurIPS 2025 D&B | Energy–time trade-off; time–energy Pareto for inference | 15.3–75.8% efficiency gain (training); >40% savings from configuration (serving) | Servers; supply the Pareto framing and cost metric |
| Power Hungry Processing, Luccioni et al. | FAccT 2024 | kWh per 1,000 inferences, 88 models | Text generation 0.047 kWh/1k vs classification 0.002 | Cloud; supports "task-specific small model vs general chat model" |
| Rewind teardown (K. Chen); Recall coverage (Ars Technica) | Blogs | Always-on screen-memory assistants | Rewind ~20% CPU continuously on M1 Pro, 20–40% less battery life | No peer-reviewed energy measurement of an always-on assistant exists |
| WattMate blog; Ollama PR #19788 | Blog / GitHub | Power of an idle loaded model | M1/M1 Pro: resident idle llama3.1:8b within 0.02 W of control; NVIDIA A10: 58.1 W loaded vs 16 W unloaded | Keep-alive idle cost differs by platform; memory-pressure case explicitly not measured |

**Gap in one line:** nobody has measured J/day against event-to-card freshness for an event-driven background LLM on a laptop, under real arrival traces, with memory pressure and co-resident models.

**Already dead inside this topic:** per-token energy by model size. The idle cost of keeping a model loaded on Apple silicon looks close to 0 W (one blog). Confirming that on an M5 Pro is a small result, not the headline.

### 2.3 Research questions

- **RQ1:** For a real day of email/calendar arrivals, how do immediate, batch-every-N-minutes, AC-only and deadline-aware (TailEnder-style) policies trade daily energy against freshness (seconds from arrival to task card)?
- **RQ2:** On unified memory, what does keeping a model resident cost: idle watts, cold-load energy and seconds, and swap/memory pressure when normal apps are open? Does a co-resident 4B + 8B pair push a 24 GB machine into swap?
- **RQ3:** Where does a batch actually save energy: fewer wake-ups, shared prefill (prompt cache across a batch), or nothing? This sets up the alternative hypothesis that on a resident model the fixed cost per event is tiny, so batching costs freshness and buys little energy.

### 2.4 Protocol

- **Workload:** arrival timestamps replayed from public mailboxes (Enron timestamps; real per-user daily patterns), with email bodies from the public corpus. Calendar events synthesised from the same days. No private mail.
- **System under test:** AmbientMind's real extractor (`electron/services/extract.ts`) through project Ollama on :11435, models already pulled (qwen3 1.7B / 4B instruct / 8B).
- **Knobs:** policy (immediate, N = 5/15/30/60 min, AC-only, deadline-aware); `keep_alive` (0, 5 min, forever); model (1.7B/4B/8B); co-residency (4B alone vs 4B + 8B); background apps (idle desktop vs a fixed "student load": browser with tabs, IDE, video call). 
- **Measurements:**
  - Energy: IOReport energy counters per rail (CPU, GPU, ANE, DRAM) plus SMC system power (`PSTR`), sudo-free (macmon / zeus-apple-silicon style), one Swift helper or a pinned open-source tool in `.local/`. Cross-check once against a USB-C inline power meter.
  - Freshness: arrival→card seconds, split into Ollama `load_duration`, `prompt_eval_duration` and `eval_duration`.
  - Memory: macOS memory pressure, swap used, compressed memory.
  - Thermals: throttling via a fixed prefill probe (CoolFill's method).
- **Reporting:** gross and idle-subtracted energy, warm-up by convergence, display pinned or off, on battery — following the Ul Haq checklist.
- **Output:** Pareto curve of J/day vs median and p95 freshness per policy; battery-hours lost per day; one recommended policy.
- **Data volume:** about 6 policies × 3 keep-alive × 3 models × 2 load conditions = 108 cells. Replay a compressed day (e.g. 2–3 h wall-clock per cell with time-scaling only where valid) or pick the 30 most informative cells.

### 2.5 Resources and risks

| Item | Status |
| --- | --- |
| Ethics | None needed |
| Labels | None needed (all measured) |
| Hardware | This Mac; optional USB-C power meter for one validation run |
| Code already present | Extractor, Ollama runner, `./dev ollama`, helper process, Enron prep script (`eval/prepare-enron.ts`) |
| To build | Replay harness with policies, power logger, memory logger, analysis |
| Time | ~2 weeks build + ~2 weeks runs + write-up |
| Risk: M5 counters | macmon reports that on M5 the CPU power estimate can be up to ~1.5 W high at light load, and macOS 27 limits counter access. Pin the OS version (currently Darwin 25), report component and system power, validate with an external meter |
| Risk: null result | If batching saves little energy, that is still the finding: on unified memory with a resident model, freshness is nearly free |
| Risk: CoolFill overlap | Position explicitly: CoolFill = foreground latency and thermals; this = daily energy, freshness, memory, real arrivals |
| Unpublishable if | It only reports J/token per model; or uses synthetic Poisson arrivals with no real trace; or ignores idle-baseline handling |

**Venues that take this shape of paper:** ACM HotMobile, e-Energy, EuroMLSys, MobiSys/SenSys workshops, IEEE IISWC.

---

## 3. Rank 2: Lost marks

**Working title:** *Lost Marks: Which Constraints Do LLM Assistants Drop When Turning Assignment Briefs into Checklists?*

### 3.1 Claim

Students increasingly read an AI checklist instead of the brief (survey of 1,265 Guelph students: 86.4% use AI, "clarifying assignment expectations" is a main use; 36.2% of 335 CS students use marking criteria with ChatGPT to understand requirements). AmbientMind's start kit makes such a checklist from Classroom coursework and PDFs. Hypothesis: models keep the positive deliverables ("write a 1,500-word report") but drop or distort the constraints that cost marks: prohibitions, limits, submission mechanics, collaboration/AI-use rules and rubric weights.

### 3.2 Why it is novel (what exists, what does not)

| Source | Status | What it measured | Main numbers | What it does not do |
| --- | --- | --- | --- | --- |
| ConPACT, "Lost in Context Compaction", Wang et al. | Preprint, arXiv 2608.11242 | Survival of user side constraints through context compaction | 17% average retention; inbox agent deleted mail in 30/100 sessions after compaction vs 0 before; keeping constraints separately: >90% retention | User-issued, mostly injected constraints; multi-turn compaction; no documents, no number/date distortion, no 1.7B model |
| Governance Decay, Chen | Preprint, arXiv 2606.22528 | Agent policy violations after compaction, 1,323 episodes | Violations 0%→30% (up to 59%); 38% when the rule is dropped from the summary, 0% when it survives | Safety policies, not documents. Shows the summary decides behaviour |
| Gamage, "Omission Constraints Decay While Commission Constraints Persist" | Preprint, arXiv 2604.20911 | Prohibitions vs requirements by conversation depth; 4,416 trials, 12 models | Prohibition compliance 73%→33% (turn 5→16); requirements 100% | Conversation depth, not compressing a document. Predicts the asymmetry this study tests |
| Gavel, Dou, Mamut, Xu | arXiv 2601.04424; EMNLP 2026 per Semantic Scholar | Checklist-based coverage of 12 frontier LLMs on long legal summaries | Models omit more than they hallucinate; simple items (filing dates) kept, rare/complex items missed | Legal domain, frontier models only, no constraint/deontic types, no marks |
| TICK, Cook et al. | arXiv 2410.03608 (ICLR 2025 per an author listing) | LLMs generating yes/no checklists from instructions | Agreement with humans 46.4%→52.2%; +7.8 LiveBench reasoning | Short prompts, not multi-page briefs; its prompt asks for implicit criteria, which this study counts as invention |
| InFoBench, Qin et al. | Findings of ACL 2024 | Decomposing 500 instructions into 2,250 yes/no checks (DRFR) | gpt-4-1106 89.4, Vicuna-13B 78.4 | Gold decompositions written to grade outputs, not extracted from third-party documents |
| IFEval, Zhou et al. | arXiv 2311.07911 | Following 25 machine-checkable instruction types | GPT-4 76.89% prompt / 83.57% instruction strict | Following constraints, not carrying them over from a document |
| FollowBench (ACL 2024); ComplexBench (NeurIPS 2024 D&B) | Peer-reviewed | Constraint-type taxonomies for instruction following | Taxonomies of 5 and 4×19 constraint types | Synthetic constraints; useful to borrow taxonomy |
| This is not a Dataset, García-Ferrero et al. | EMNLP 2023 | Negation understanding, ~400k sentences | Flan-T5-xxl antonymy 96.36 affirmative vs 25.62 negated | Classifying sentences, not keeping negation in summaries |
| NevIR, Weller et al. | EACL 2024 | Retrieval with negation | Most models at or below random | Retrieval; relevant if PDF chunks are retrieved before checklisting |
| Jang, Ye, Seo, negated prompts | Preprint, arXiv 2209.12711 | Negated instructions across model sizes | Larger models do worse on negated prompts | Older models |
| OLDS, Zou et al. | ACL 2023 | Omission in dialogue summarisation | Omission labels help a lot; detecting omissions is hard | No type taxonomy, older models |
| FRANK (NAACL 2021); SummaC (TACL 2022) | Peer-reviewed | Factual-error typology; NLI inconsistency detection | SummaCConv 74.4% balanced accuracy | News; tools for scoring distortion |
| "What Prompts Don't Say", Yang et al. | Preprint, arXiv 2505.13360 | Unstated requirements in developer prompts | LLMs guess 41.1% of unstated requirements; 22.6% lower accuracy when unstated | The mirror case: requirement missing from the prompt vs removed by the checklist |
| Kassab & AbdElhameed | ASE 2025 | Detecting planted omissions in software requirement docs with LLM ensembles | Single models 0–52% recall; ensemble >75% | Planted omissions; precedent for a verifier pass |
| Fain, Vukašinović, Čok | Proc. Design Society 2026 | Human vs LLM vs LLM+QFD requirement extraction, 36 students | LLM M=4.33, LLM-QFD M=4.45, both above manual | Output quality, no per-requirement omission |
| McDanel & Novak | SIGCSE TS 2025 | LLMs on multi-part Nifty Assignments | Qualitative: "LLMs often disregarded assignment requirements" | Not measured by type |
| Chiang et al., LLM as assignment evaluator | EMNLP 2024 | GPT-4 grading 1,028 students | 51.3% of students saw it ignore output-format instructions | Grading side |
| SyllabusQA, Fernandez, Scarlatos, Lan | ACL 2024 | QA over 63 real syllabi from 12 universities | Introduces Fact-QA | QA, not checklist completeness; no constraint taxonomy. Closest dataset |
| Nakayama | IV 2026 (IEEE), pp. 237–242 | Instructor-side case study: LLM extracts syllabus data, generates learning checklists and assignments | Abstract only | Case study; no constraint-type omission rates, no small models, no marks |
| Carita Choquecahua | Noesis 2026 | Student errors on 144 submissions | Omitting explicit requirements 37.2% of errors; full compliance 79.2%→47.9% as tasks get harder | Gives the human baseline to compare against |
| Roy, Beer, Lawson | J. Further & Higher Education 2020 | Readability of assessment instructions, 37 units | 20 of 37 poorly readable | Human motivation |
| Mohammad et al. (Pedagogical Research 2025); Bikanga Ada (Education Sciences 2024) | Peer-reviewed surveys | Student AI use | 86.4% of 1,265 use AI; 36.2% of 335 use criteria with ChatGPT | Supports "students read the AI version" |

**Gap in one line:** no paper measures, per constraint type, what LLMs drop, distort (changed number/date) and invent when turning real coursework briefs into checklists, or weights the loss by marks, or tests small on-device models.

**What a reviewer will say:** "Known phenomenon (ConPACT/Gamage), new domain." The answer has to be the parts they lack: natural third-party documents; one-shot document→checklist; distortion; marks at risk; 1.7B–8B on-device; a direct test of the prohibition-vs-deliverable asymmetry on documents.

### 3.3 Research questions

- **RQ1:** Per constraint type (deliverable, prohibition, limit, submission mechanics, integrity/AI-use rule, rubric weight), what fraction does each model omit, distort or invent?
- **RQ2:** Are prohibitions dropped more often than deliverables in one-shot compression (Gamage's asymmetry on documents)?
- **RQ3:** How many marks are at risk per checklist when losses are weighted by the brief's rubric?
- **RQ4:** Does a cheap fix recover losses on a 4B model: separate constraint extraction (ConPACT-style), a quote-required schema, or a second verifier pass?

### 3.4 Protocol

- **Data:** 100–150 public briefs, each paired with its syllabus (integrity and AI-use rules usually live there). Sources: MIT OpenCourseWare (CC BY-NC-SA 4.0), CS50 (CC BY-NC-SA 4.0), OpenLearn (CC, non-commercial), SyllabusQA syllabi (licence to check). Spot-check ~20 first for rubrics with point values.
- **Gold:** every requirement as a verbatim quoted span with a type label and, where present, mark weight. Quote-anchored gold keeps disagreements narrow. One rater with a written rule sheet; double-label a 20% subset if a second person becomes available.
- **Systems:** AmbientMind's start-kit path (`shared/startKit.ts`, `electron/services/session.ts`) on qwen3 1.7B / 4B / 8B locally; Gemini 2.5 Flash on the public briefs only; one plain "make a checklist" prompt as baseline.
- **Scoring:** match checklist items to gold spans (string anchor + manual adjudication); omission, distortion (number/date/format changed) and invention rates per type with Wilson 95% intervals; marks at risk per brief.
- **Fix arm:** ConPACT-style separate constraint list; quote-required JSON (drop items whose quote is not in the source); verifier pass.

### 3.5 Resources and risks

| Item | Status |
| --- | --- |
| Ethics | None needed (public documents, no participants) |
| Labels | Required. Main cost: ~100–150 briefs × 15–40 spans |
| Code already present | Start-kit/session pipeline, PDF text via `Pdf.swift`, office XML parsing, Wilson-interval scorer pattern from earlier eval code |
| Time | ~2–3 weeks annotation, ~1 week runs, ~1 week write-up |
| Risk: one rater | Quote-anchored spans and a published rule sheet; second-rater subset if possible |
| Risk: OCW pages missing logistics | OCW archives may strip LMS links and late-penalty text; pair with syllabi, add CS50 problem sets, which are detailed |
| Risk: licence | Release derived gold as CC BY-NC-SA with attribution |
| Unpublishable if | It only reports "LLMs miss things" without types, distortion or marks; or gold is model-generated |

**Venues that take this shape of paper:** SIGCSE TS, ITiCSE, ACM L@S, AIED, EDM, BEA workshop at ACL.

---

## 4. How the two compare

| | Rank 1: Cost of being ambient | Rank 2: Lost marks |
| --- | --- | --- |
| Core unpublished | Yes | Yes |
| Closest prior work | CoolFill (3 days old), Agent.xpu | ConPACT, Gavel, Nakayama |
| Human labels | None | ~100–150 briefs |
| Ethics | None | None |
| Unique to AmbientMind | A real always-on assistant on a 24 GB laptop | The start kit / Classroom checklist path |
| Main risk | M5 power counters; possible null result | One rater; reviewers saying "known phenomenon" |
| If the main hypothesis fails | Still publishable: "freshness is nearly free on unified memory" | Still publishable: per-type loss table and fix comparison |

Rank 1 is first because every outcome is measured by instruments, nothing depends on one person's labels, and the closest papers each own only one axis of it.

---

## 5. First 7 days

**Rank 1**

1. Pick and pin a sudo-free power reader; confirm IOReport and `PSTR` update on this Mac; log a 30-minute idle baseline.
2. Build a replay harness that feeds Enron arrival timestamps into the extractor under a policy flag.
3. Log Ollama per-request timings and memory pressure alongside power.
4. Run immediate vs 15-minute batch on 4B for one replayed day.
5. Run `keep_alive` 0 / 5 min / forever on the same day.
6. Repeat 4–5 with the student-load apps open.
7. Plot J/day vs freshness; decide which cells the full grid needs.

**Rank 2**

1. Collect 20 OCW + CS50 briefs with syllabi; check which have rubric marks.
2. Write the constraint-type rule sheet with examples.
3. Annotate the 20 as quoted spans.
4. Run 1.7B / 4B / 8B start-kit and the plain baseline.
5. Build the span matcher and per-type scorer.
6. Read the full Nakayama paper (IEEE) and Gavel; adjust positioning.
7. Decide final dataset size from day-5 variance.

---

## 6. Bibliography (analysed sources)

Peer-reviewed or archival preprints analysed: 47. Blogs and docs are listed separately.

**Energy, background workloads, residency**

1. Laskaridis et al., MELTing point, MobiCom 2024. https://arxiv.org/abs/2403.12844
2. GreenBench, arXiv 2608.28667 (2026). https://arxiv.org/abs/2608.28667
3. Ul Haq, Measuring the Energy of On-Device LLM Inference, Zenodo 2026. https://zenodo.org/records/24482746
4. Samsi et al., From Words to Watts, IEEE HPEC 2023. https://arxiv.org/abs/2310.03003
5. Luccioni, Jernite, Strubell, Power Hungry Processing, FAccT 2024. https://arxiv.org/abs/2311.16863
6. You, Chung, Chowdhury, Zeus, NSDI 2023. https://www.usenix.org/conference/nsdi23/presentation/you
7. Chung et al., The ML.ENERGY Benchmark, NeurIPS 2025 D&B. https://proceedings.neurips.cc/paper_files/paper/2025/hash/9dc510e3d7b0b3b2a58ffed7a3ad6b0f-Abstract-Datasets_and_Benchmarks_Track.html
8. Jareño et al., Energy-efficient large language models, Future Generation Computer Systems 2026. https://doi.org/10.1016/j.future.2026.108483
9. LLM Inference at the Edge under Sustained Load, arXiv 2603.23640. https://arxiv.org/abs/2603.23640
10. Wan, Tan, Wang, Zhou, Harvest Early, Cool Late (CoolFill), arXiv 2612.28004. https://arxiv.org/abs/2612.28004
11. Wei et al., Agent.xpu, arXiv 2506.24045. https://arxiv.org/abs/2506.24045
12. EnerInfer, arXiv 2606.23001. https://arxiv.org/abs/2606.23001
13. EdgePace, arXiv 2610.37307. https://arxiv.org/abs/2610.37307
14. Liu et al., Do Proactive Agents Need an LLM to Decide When to Act?, arXiv 2605.30152. https://arxiv.org/abs/2605.30152
15. AgentStop, ACM Conference on AI and Agentic Systems 2026. https://dl.acm.org/doi/10.1145/3786335.3813163
16. Jagarin, arXiv 2603.05069. https://arxiv.org/abs/2603.05069
17. Fu et al., ServerlessLLM, OSDI 2024. https://arxiv.org/abs/2401.14351
18. Yu et al., mzCache, arXiv 2609.01338. https://arxiv.org/abs/2609.01338
19. Yin et al., LLM as a System Service on Mobile Devices, arXiv 2403.11805. https://arxiv.org/abs/2403.11805
20. Balasubramanian et al., TailEnder, IMC 2009. https://dl.acm.org/doi/10.1145/1644893.1644927
21. Park et al., Alarm-induced wake-ups on Android, 2015. https://doi.org/10.1145/2699343.2699346
22. Almeida et al., Android Alarm Usage, PAM 2016. https://www.marioalmeida.com/assets/PAM16_50-almeida.pdf

**Constraint loss, checklists, education**

23. Wang et al., Lost in Context Compaction (ConPACT), arXiv 2608.11242. https://arxiv.org/abs/2608.11242
24. Chen, Governance Decay, arXiv 2606.22528. https://arxiv.org/abs/2606.22528
25. Gamage, Omission Constraints Decay While Commission Constraints Persist, arXiv 2604.20911. https://arxiv.org/abs/2604.20911
26. García-Ferrero et al., This is not a Dataset, EMNLP 2023. https://arxiv.org/abs/2310.15941
27. Weller, Lawrie, Van Durme, NevIR, EACL 2024. https://arxiv.org/abs/2305.07614
28. Jang, Ye, Seo, Negated Prompts, arXiv 2209.12711. https://arxiv.org/abs/2209.12711
29. Zhou et al., IFEval, arXiv 2311.07911. https://arxiv.org/abs/2311.07911
30. Jiang et al., FollowBench, ACL 2024. https://arxiv.org/abs/2310.20410
31. Qin et al., InFoBench, Findings of ACL 2024. https://aclanthology.org/2024.findings-acl.772/
32. Wen et al., ComplexBench, NeurIPS 2024 D&B. https://arxiv.org/abs/2407.03978
33. Cook et al., TICKing All the Boxes, arXiv 2410.03608. https://arxiv.org/abs/2410.03608
34. Yang et al., What Prompts Don't Say, arXiv 2505.13360. https://arxiv.org/abs/2505.13360
35. Pagnoni, Balachandran, Tsvetkov, FRANK, NAACL 2021. https://aclanthology.org/2021.naacl-main.383/
36. Laban et al., SummaC, TACL 2022. https://doi.org/10.1162/tacl_a_00453
37. Zou et al., Omission in Dialogue Summarization, ACL 2023. https://aclanthology.org/2023.acl-long.798/
38. Dou, Mamut, Xu, Gavel, arXiv 2601.04424. https://arxiv.org/abs/2601.04424
39. Kassab, AbdElhameed, Incomplete Requirements with Multi-LLM Ensembles, ASE 2025. https://doi.org/10.1109/ase63991.2025.00328
40. Fain, Vukašinović, Čok, Human vs LLM vs LLM-QFD requirement extraction, Proc. Design Society 2026. https://doi.org/10.1017/pds.2026.10412
41. McDanel, Novak, Designing LLM-Resistant Programming Assignments, SIGCSE TS 2025. https://doi.org/10.1145/3641554.3701872
42. Chiang et al., LLM as an Assignment Evaluator, EMNLP 2024. https://aclanthology.org/2024.emnlp-main.146/
43. Fernandez, Scarlatos, Lan, SyllabusQA, ACL 2024. https://aclanthology.org/2024.acl-long.557/
44. Nakayama, AI-Generated Learning Content and Assignments Derived from Course Syllabuses, IV 2026. https://doi.org/10.23919/ivcps00113.2026.00049
45. Carita Choquecahua, ¿Realmente leen las instrucciones?, Noesis 2026. https://doi.org/10.47460/noesis.v3i7.71
46. Roy, Beer, Lawson, Clarity in written assessment instructions, J. Further & Higher Education 2020. https://doi.org/10.1080/0309877X.2018.1526259
47. Mohammad et al., How college students use ChatGPT, Pedagogical Research 2025. https://doi.org/10.29333/pr/17428
48. Bikanga Ada, It Helps with Crap Lecturers, Education Sciences 2024. https://www.mdpi.com/2227-7102/14/10/1106

**Used to kill candidates**

49. Lu et al., Proactive Agent / ProactiveBench, ICLR 2025. https://proceedings.iclr.cc/paper_files/paper/2025/file/75c37811e830bf029584b1c6fac17726-Paper-Conference.pdf
50. PRISM, arXiv 2602.01532. https://arxiv.org/abs/2602.01532
51. Using LLMs to Model Notification Timing, AHs 2026. https://doi.org/10.1145/3795011.3795067
52. Rong et al., Managing Uncertainty in Time Expressions for Virtual Assistants, CHI 2017. https://www.microsoft.com/en-us/research/wp-content/uploads/2017/01/softtime-2.pdf
53. Upadhyay & Kuliha, Task Identification in Unstructured Chat, Propulsion Tech Journal 2026. https://propulsiontechjournal.com/index.php/journal/article/view/10727
54. MailEx task-state annotations, Zenodo 2026. https://zenodo.org/records/22114752

**Blogs, docs, tools (not counted as papers)**

- Ollama keep_alive FAQ and PR #19788: https://docs.ollama.com/faq · https://github.com/ollama/ollama/pull/19788
- WattMate, Does AI drain a Mac battery?: https://wattmateapp.com/ai-battery-usage-mac
- Local LLM cold starts: https://jangwook.net/en/blog/en/local-llm-cold-start-load-duration-experiment/
- K. Chen, Rewind teardown: https://kevinchen.co/blog/rewind-ai-app-teardown/
- macmon / wattson / zeus-apple-silicon: https://github.com/vladkens/macmon · https://github.com/fourlexboehm/wattson · https://github.com/ml-energy/zeus-apple-silicon/
- MIT OCW terms: https://ocw.mit.edu/pages/privacy-and-terms-of-use/ · CS50 licence: https://cs50.harvard.edu/x/license/

**Not verified in primary text:** Samsi headline watts; Agent.xpu absolute J/token; CoolFill's 41.5%/72% split (abstract confirms 19.2%, 66.1%, 91.5%); TICK's ICLR venue; Gavel's EMNLP venue; full Nakayama text.
