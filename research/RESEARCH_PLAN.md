# AmbientMind — Research and Project Plan (v2)

**Status:** working plan for Suraj and the project guide. Not for the public repo until the paper is submitted.
**Updated:** 5 November 2026. v2 replaces the four-question plan from 4 November after a reviewer-style audit (§1).
**Locked decisions:** 24 GB Apple Silicon Mac; a cloud teacher is allowed on synthetic and public text only; Google Classroom is in.

Every paper cited here was checked on the ACL Anthology, ACM DL, PMLR, NeurIPS proceedings, MIT Press, or arXiv. Internal numbers come from `docs/SYSTEM.md`.

---

## 0. Short answer

**Was v1 proper research? Partly.** It described a strong *project* and four sensible experiments. A real NLP reviewer would probably have scored it "engineering, limited novelty", for three reasons:

1. Each of the four questions applied a known method (distillation, calibration, thread state, injection testing) to a new domain, without a finding that would surprise anyone.
2. The core idea, "keep a task only if its quote really appears in the message", already exists. SafePassage (2025) does exactly that and cuts extraction hallucinations by up to 85%. Google's LangExtract (2025) does it as a library.
3. The test data would have been written and labelled by the same teacher model that trains the student. LLM-generated benchmarks measurably favour the model that made them (arXiv 2509.26600). That is circular evaluation, and reviewers catch it.

**v2 is proper research.** It is built around one phenomenon that the app has already shown and that nobody has studied properly:

> **Phantom tasks.** Small language models invent action items in messages that contain none. In real inboxes most messages contain no task, so this one failure decides whether a proactive assistant is usable.

The research question:

> **Why do small (≤ 8B) language models extract tasks that are not there, and which interventions remove them without losing real tasks, when measured at the low task rates of real personal communication?**

That question is a single topic. It has falsifiable hypotheses, it can be tested on many models on the Mac, it uses human-labelled real data, and every outcome is publishable, including negative ones.

**The structure:**

| Layer | What it is | Graded by |
| --- | --- | --- |
| Project | AmbientMind, the working local-first agent (Gmail, Calendar, Classroom, voice, screen, Reminders) | Faculty: completeness, demo, engineering |
| **Paper 1 (core research)** | Phantom tasks: causes and fixes, on a new prevalence-preserving benchmark | ACL Rolling Review (ARR) reviewers |
| Paper 2 (system) | AmbientMind as a system demonstration | ACL / EMNLP / NAACL demo track reviewers |
| Paper 3 (optional) | Thread-level task tracking on device, *or* prompt injection against task agents | Later, only if Paper 1 data supports it |

So: **one project, one main research question with a few linked hypotheses, one core paper, plus a demo paper about the system.** That is the standard shape for a strong final-year project that also wants to publish.

---

## 1. Reviewer-style audit of v1

This section exists so the guide can see why the plan changed.

| v1 element | What a reviewer would say | Change in v2 |
| --- | --- | --- |
| "Grounded on-device task extraction" as the claim | "The system combines known pieces. What is the scientific finding?" | The claim becomes a phenomenon (phantom tasks) with causes and measured fixes. The system becomes Paper 2. |
| Evidence-quote filtering as novelty | "SafePassage (2025) and LangExtract (2025) already ground extractions in source text." | Grounding is now one *factor being tested*, not the contribution. The new part is *when* and *why* it helps small models, and its use as a training-data filter. |
| Synthetic test set labelled by Gemini | "Circular. LLM-made benchmarks favour their maker (2509.26600; Panickssery et al., NeurIPS 2024)." | Test data is only real, human-written messages labelled by humans. Synthetic data is used only for training. |
| 40% negatives on purpose | "Your test set's task rate is made up. Precision depends on prevalence." | The benchmark keeps the natural task rate of each source and also has an enriched layer. Both are reported. |
| Four RQs | "Shallow on each." | One question, five hypotheses that are all factors of the same experiment. |
| Fine-tuning as a headline | "A method, not a question." | Fine-tuning is one intervention among five (H5). |
| Calibration RQ | Fine, but generic. | Folded in as selective prediction: how many tasks can be auto-added at a fixed phantom rate. |
| Thread state, injection | Interesting, but a separate paper each. | Moved to optional Paper 3. |

**What v1 got right and v2 keeps:** the privacy rule (no inbox goes to the cloud), the compute plan, Classroom, and the product features.

---

## 2. Why "phantom tasks" is a real, open research problem

### 2.1 The app already shows it

These are measured, from `docs/SYSTEM.md`:

- **Real inboxes are mostly task-free.** A 30-day export of the owner's Gmail: 50 messages, 37 removed by the bulk-mail header filter, 13 reached the model, **0 contained a task** (§10.2). Any false task there is pure noise on the user's list.
- **Few-shot examples caused invented tasks.** Retrieving Enron-like worked examples raised recall from 5/7 to 7/7 but dropped precision and empty-specificity from 100% to 87.5% (§3.4, §12.4). The model "started finding tasks in messages that contained none."
- **Putting a yes/no gate first in the output fixed a model.** The schema opens with `asksUser` ("does this message ask the user for anything?"). That single field took Apple's on-device model from **25% to 100%** on task-free mail (§3.2).
- **Extra context in the message hurt.** Adding weekday names from `Date:` headers dropped recall from 71% to 29% (§3.3). Lampert et al. (NAACL 2010) found the same direction: classifying only the right parts of an email cut request-detection errors by 41%.

Those are four observations on 14 hand-written messages, so none of them is a result yet. Together they are a strong hint that the *structure* of the prompt and output controls whether a small model invents tasks. Testing that properly is the paper.

### 2.2 Why existing work does not answer it

| Work | What it measures | Why it does not answer our question |
| --- | --- | --- |
| Smart To-Do (Mukherjee et al., ACL 2020) | Generating to-dos from emails *already known* to contain a commitment | Pre-selected positives. Phantom tasks cannot happen by design. |
| MailEx (Srivastava et al., EMNLP 2023) | Event extraction on 1.5k threads | Dense events, enterprise mail, no evaluation at natural prevalence, no ≤4B models. |
| Kim & Cho (ICNLSP 2026) | Thread-preserving chunking, 7B / 8B / 120B, 80 synthetic Korean cases (93 tasks, 64 distractors) | Synthetic, enterprise, dense. Notes that thread structure cuts false positives 40–51% and that small models gain about twice as much. Closest work, and it supports our hypothesis that structure matters more for small models. |
| SafePassage (2025) | Post-hoc grounding check for black-box LLM extraction | Large black-box generators; does not study task-free inputs, prevalence, schema order, or training. |
| Zhao et al. (ICML 2021), *Calibrate Before Use* | Few-shot examples bias predictions toward the most frequent answer in the prompt | Classification on GPT-3. Never tested on structured extraction where the right answer is "nothing". It explains our Enron result; nobody has measured it there. |
| Tam et al. (EMNLP Industry 2024); JSONSchemaBench (arXiv 2501.10868); arXiv 2509.21791 | Do format restrictions or constrained decoding help or hurt? | **They disagree.** Informal evals show huge effects from field order; 2509.21791 finds no causal effect in 43 of 48 GPT-4o settings. None studies small models, task-free inputs, or a gate field. That disagreement is a gap. |
| *Know Your Limits*, abstention survey (TACL 2025) | Abstention for QA and safety | Names abstention in task-specific settings as open. Extraction where the right output is empty is exactly that. |
| Lampert et al. (2007; NAACL 2010) | Human agreement on requests in email; κ = 0.78 for requests, 0.54 for commitments | Gives the annotation method (label from the named recipient's point of view) and the expected agreement. Pre-LLM. |
| Medical / genetic IE hallucination studies (2024–2025) | LLMs over-generate entities; fewer shots, more fabrication | Other domains. Confirms over-extraction is a general failure, not specific to email. |
| PROEVENT (EMNLP 2026 Findings) | Proactive agent that keeps a timetable from instant-messaging chats; scores response timing and correctness | **Closest on the headline.** Finds that agents "frequently overact when no response is expected" (false discovery rate far above missed-need rate), and that Qwen-3 confuses dates and weekdays. But the chats are synthetic, the smallest model is Qwen-3 8B, and it does not test which prompt, schema, grounding or training choices *cause* or *fix* overacting. |
| ProVoice-Bench (arXiv 2604.15037); ProAgentBench (arXiv 2602.04482); ProactiveBench (Lu et al. 2025) | When should a proactive agent step in? Scored with precision, false-positive rate, recall | Establish that over-triggering is widespread (voice, screen activity, general assistance). None covers real email at its natural rate, small on-device models, or real side effects such as calendar writes. |

**The gap, in one sentence:** no study measures how often small language models invent tasks from realistic personal communication at its natural task rate, or which prompt, decoding, verification, or training choices cause or prevent it.

**Positioning after PROEVENT and ProVoice-Bench:** "LLM agents overact" is now an established finding. Do not claim it as new. Paper 1's claims must be the *mechanisms* (prevalence changing rankings, the gate-first schema, the limits of quote grounding, distillation with negatives), measured on real email with small local models.

## 2b. Should AmbientMind become a general agent? (assessed 5 November 2026)

**Decision: generalize the product, not the research question.**

**The landscape**

| Product / result | What it is |
| --- | --- |
| Clicky / HeyClicky (Farza Majeed; MIT open-source repo `farzaa/clicky`) | Hold Control+Option and speak. It screenshots the screen, asks Claude, answers by voice, and moves a pointer to the right button. Its "agent" mode does the task. Cloud-based, and *reactive*: it acts only when you press the hotkey. |
| Atticus (`SaarthurR/atticus-mac`, MIT, macOS 26) | Hold-to-talk voice agent. Simple commands run with no AI (≈0.08 s to open an app). It saves the steps of tasks it completes and replays them later without AI. Big jobs go to background agents. It asks before deleting, sending or buying. Runs on the user's Claude plan. Also reactive. |
| Frontier computer-use models | Above the 72% human baseline on OSWorld-Verified (best ≈90%, Claude Fable 5 ≈86%). The tougher OSWorld 2.0: best full completion ≈44%. |
| Small local vision models on macOS (MacArena, arXiv 2606.06560) | Qwen3-VL 4B: 24% overall and 12% on macOS-native tasks. UI-TARS-1.5 7B: 21%. Even OpenAI's agent: 32%. Reliable clicking needs the cloud. |

**Why not make "general computer-use agent" the research topic**
- It's crowded and moves fast. Safety: OS-Harm (NeurIPS 2025), OSGuard, RiOSWorld, Look Before You Click. Learned-routine replay: AgentRR, SkillDroid, AppAgent-Claw, Salesforce GPA (macOS, local), Work2Skill.
- Frontier labs dominate capability. A student cannot win on success rate.
- It needs VM test environments and paid API calls at scale.
- It contradicts AmbientMind's local-first, privacy story: local models can't click reliably.
- Faculty will ask "how is this different from Clicky or Atticus?" Both are free and open source.

**What to generalize into: an ambient agent that notices, answers and acts**
- **Notice** (already built, the core): Gmail, Calendar, Classroom, Reminders, and screen text on request, turned into tasks *and proposed actions*.
- **Ask** (partly built): hotkey plus voice question about the front window (Accessibility text already read in §6.5 of SYSTEM.md). Answers in text or speech; pointing at UI elements via Accessibility frames.
- **Do** (new): a typed action layer, not free clicking. In order of preference:
  1. Native APIs (Calendar, Reminders, Gmail drafts, Google Tasks, Classroom read).
  2. Running the user's own Apple Shortcuts and AppleScript for Mail, Notes, Finder and Music. This gives broad coverage cheaply.
  3. Opening apps, URLs and files (Spotlight).
  4. Optional cloud computer-use for GUI-only tasks, off by default, with redaction and explicit consent.
- **Safety rails for every action:** risk tiers (auto / suggest / ask / never), an evidence quote for any unprompted action, an undo log, and the existing rails from §6.7 (action cap, refusing unresolved targets).
- **Product-only extras:** replay of learned routines, Atticus-style; an MCP client so external tools plug in.

**The differentiator, in one line:** Clicky and Atticus wait for you to ask. AmbientMind notices first, runs on your Mac, and its decisions about when to act unprompted are measured, not guessed.

**How the research changes:** Paper 1 keeps its core and widens from "phantom tasks" to **phantom actions**: *when should an on-device ambient agent act without being asked?* Email → task stays the main, fully labelled testbed (PhantomBench). Proposed actions (reminder, calendar event, reply draft) are labelled with the same "should anything happen?" question plus a risk tier. The secondary risk–coverage analysis becomes the auto/suggest/ask policy. Motivating real failure: SYSTEM.md §8.6. Asked "what's most urgent?", the chat model gave a correct answer *and* attached an `add_task` action. Paper 2 (demo track) presents the whole agent.

---

## 3. Paper 1 — the core research

### 3.1 Working title

**"Phantom Tasks: Why Small Language Models Invent Action Items in Personal Communication, and How to Stop Them"**

Alternative, more formal: *"Prevalence-Aware Evaluation of Grounded Task Extraction with Small Language Models"*.

### 3.2 Research question and hypotheses

**RQ.** What causes ≤ 8B language models to extract tasks from messages that contain none, and which interventions reduce these phantom tasks without losing real tasks, at the task rates found in real personal communication?

Each hypothesis is one factor of the same experiment. Each can come out true or false, and both outcomes are reportable.

**H1. Prevalence changes the conclusions.**
Model rankings and "best prompt" choices measured on task-dense test sets (the norm in prior work) differ from those on natural-prevalence sets.
*Test:* rank all model × prompt configurations on the enriched layer and on the natural layer; Kendall's τ between rankings; precision at natural prevalence vs at 50%.
*Why it matters:* if true, much of the email-extraction literature overstates how usable it is. This is the result reviewers remember.

**H2. Worked examples cause phantom tasks through answer-frequency bias.**
Phantom rate rises with the share of examples that contain a task, in line with the majority-label bias of Zhao et al. (2021).
*Test:* k = 5 examples with 0%, 20%, 40%, 60%, 80%, or 100% containing tasks; retrieved vs random examples; plus a "content-free input" correction in the style of Zhao et al.
*Prediction:* a monotonic rise; retrieval makes it worse when the store is task-heavy, which is what happened with Enron.

**H3. Output structure works like a reasoning step, and matters more for smaller models.**
Under constrained decoding, putting a gate field (`asksUser`) first and the evidence quote before the title reduces phantom tasks. The effect shrinks as models get larger.
*Test:* schema variants × constrained vs unconstrained decoding × model size.

| Schema variant | Field order |
| --- | --- |
| S0 Plain | `tasks: [{title, deadline, …}]` |
| S1 Evidence-last | `tasks: [{title, …, evidence}]` |
| S2 Evidence-first | `tasks: [{evidence, title, …}]` |
| S3 Gate-last | `tasks: [...], asksUser` |
| S4 Gate-first (production) | `asksUser, tasks: [{evidence, title, …}]` |
| S5 Gate + reason | `asksUser, reason, tasks: [...]` |

*Why this is not obvious:* 2509.21791 finds structure has no causal effect on GPT-4o in most settings, while practitioners report large effects. Kim & Cho found small models benefit about twice as much from input structure. Our prediction (strong effect at 1–4B, fading at 8B+) can fail.

**H4. Checking the quote removes phantom tasks the generator cannot ground, but not phantom tasks it *can* ground.**
An exact or fuzzy check of the quote against the message removes some phantom tasks. The rest quote a real sentence that is not actually a request ("The report was sent on Friday"). These remaining *grounded phantoms* are the real problem for verification.
*Test:* no check vs exact-substring check (current `shared/evidence.ts`) vs fuzzy alignment in the LangExtract style vs a small trained verifier in the SafePassage style. Report the grounded-phantom share.
*Why it matters:* it sets the limit of grounding, the method SafePassage and LangExtract rely on.

**H5. Training on filtered teacher data with enough negatives beats prompting on phantom rate, and the filter matters more than the amount of data.**
*Test:* LoRA on Qwen3-4B (and 1.7B) with synthetic training data:
- negative share 0% / 20% / 40% / 60%;
- quote filter on or off;
- with or without a short teacher rationale (Distilling Step-by-Step, Hsieh et al., Findings of ACL 2023).

Compare with the best prompt-only configuration from H2–H4 on the same human-labelled test set.

**Secondary analysis: auto-add safety.** Using the model's confidence, plot risk–coverage curves: what share of real tasks could be added automatically while keeping phantom tasks below 1 per 100 messages? Compare the raw confidence field, verbal confidence (Tian et al., EMNLP 2023), and a small logistic model on `{confidence, quote found, gate}`. This turns the app's untested 0.9 auto-accept threshold into a measured choice.

### 3.3 Benchmark — the main resource contribution

Working name: **PhantomBench** (or AmbientTask). It is a contribution in its own right; MailEx reached EMNLP largely as a dataset paper.

**Design rules**

1. **The test set is real, human-written messages only.** No model-written messages in any test split.
2. **Labels come from humans.** A model may *suggest* labels inside the labelling tool, but a human decides. LLM-made labels at low prevalence distort measured performance badly: with 10% prevalence, a 95%-specific labeller makes a perfect model look about 53% sensitive (arXiv 2506.07273).
3. **Two layers.** A *natural* layer keeps each source's real task rate. An *enriched* layer adds extra task-bearing messages so recall has tight confidence intervals. Both are always reported, never mixed.
4. **Recipient point of view.** Each message is labelled for one named recipient, following Lampert et al. (2007): "Does *this person* need to do something?" A request to someone else on the thread is a negative.
5. **Labels per message:** `asksRecipient` (yes/no), and for each task: verbatim evidence span, normalised title, deadline (ISO, resolved against the sent date), owner, and a free-text note for hard cases. Plus a *phantom-trap* tag for messages likely to fool models: completed actions, FYI, requests to others, newsletters with imperative verbs, templated deadlines, sign-offs like "let me know".

**Sources**

| Layer / source | Content | Target size | Licence / privacy |
| --- | --- | --- | --- |
| Enron, natural sample | Random sample from the public corpus (the existing `eval/prepare-enron.ts` *without* the 60/40 stratification) | 600–800 messages | Public record |
| Enron, enriched | Request-like messages from the same sampler | 200–300 | Public |
| MailEx threads | Relabelled for recipient-centric tasks | 150–300 messages | Dataset is public on Hugging Face; check its licence before redistribution |
| Student donations, natural | Last N non-bulk messages from consenting students' inboxes, redacted on their own machine | 600–1,000 from 15–25 donors | Consent; never uploaded; only redacted text kept |
| Classroom announcements | Your own and consenting donors' | 200–400 | Same as donations |
| Hinglish slice | Code-mixed messages from donations and class announcements | as many as occur naturally, reported separately | Same |

Expected scale: about 2,000–3,000 human-labelled messages. That is larger than Kim & Cho's 385 synthetic emails and comparable to MailEx's ~4k.

**Annotation procedure**
- A written guideline with worked examples, building on Lampert et al. (2007).
- Two annotators per message for at least 25% of the data; report Cohen's κ for `asksRecipient` and a span-overlap F1 for evidence. Lampert reported κ = 0.78 for requests and 0.54 for commitments, so expect commitments to be harder and say so.
- Disagreements adjudicated by a third person (the guide, or a co-author).
- Freeze the test set before running any experiment, and keep a small development split for prompt work.

**Release:** Enron + MailEx portions in full (public data). Student donations: release only if every donor consents to release *and* redaction is checked by a second person; otherwise release statistics and the guideline, and offer the data on request for verification. Say this plainly in the paper.

### 3.4 Models

Everything runs through the project's Ollama on port 11435 on the Mac. These are real, available open models:

| Family | Sizes |
| --- | --- |
| Qwen3 | 0.6B, 1.7B, 4B, 8B |
| Gemma 3 | 1B, 4B, 12B |
| Llama 3.2 / 3.1 | 1B, 3B, 8B |
| Phi-4-mini | 3.8B |
| Apple on-device model | via the existing Swift helper |
| Upper bound | Gemini 2.5 Pro, run on the **public Enron/MailEx portion only**, never on donations |

Four families and a size range from 0.6B to 12B are enough to test the "matters more for small models" part of H3 with a mixed-effects model.

### 3.5 Experimental grid (sized for the Mac)

| Experiment | Grid | Approx. model calls |
| --- | --- | --- |
| Main: H1 + H3 | 6 schemas × 2 decoding modes × ~12 models × ~2,500 messages | ~360k; about 2–3 days of unattended Mac time at 0.5–1 s per call, which can be split over nights |
| H2 | 6 example ratios × retrieved/random × 3 models | ~90k |
| H4 | 4 verifier settings, applied to H3 outputs offline | no extra model calls for the string checks |
| H5 | 4 negative ratios × filter on/off × rationale on/off, Qwen3-4B; best setting repeated on 1.7B | ~17 LoRA runs with MLX; each is small (a few thousand rows) |
| Secondary: auto-add | Re-uses outputs | none |

Temperature 0 for the main grid. Where sampling is needed (for verbal confidence or self-consistency), 3 seeds.

### 3.6 Metrics

- **Phantom rate:** tasks extracted per 100 task-free messages. This is the headline metric.
- Message-level specificity and sensitivity for `asksRecipient`.
- Task-level precision, recall, F1 (match on title similarity plus deadline day).
- **Precision at natural prevalence** (positive predictive value), alongside precision on the enriched layer.
- Grounded-phantom share (phantom tasks whose quote *is* in the message).
- Deadline accuracy, with and without the code-based deadline rewrite.
- Risk–coverage curves and AUPRC for auto-add.
- Latency p50/p95 and peak memory on the Mac (relevant because the paper is about laptop models).

### 3.7 Statistics

- Paired bootstrap 95% confidence intervals for every headline number.
- McNemar's test for paired message-level comparisons between two configurations.
- **Mixed-effects logistic regression** for H3: phantom ~ schema × log(model size) + decoding + (1 | message) + (1 | model family). This is how you claim "the effect shrinks with size" properly instead of eyeballing a chart.
- Holm correction for the hypothesis family.
- Optional but impressive: **pre-register** H1–H5 on OSF before running the main grid. Reviewers and faculty both read it as rigour.

### 3.8 What each outcome means (why it is publishable either way)

| Outcome | Paper still works because |
| --- | --- |
| H1 true | Headline finding: dense benchmarks mislead. |
| H1 false | Reassuring for prior work; the benchmark and the other hypotheses still stand. |
| H3 true | Practical recipe for small-model extraction; clear size trend. |
| H3 false | Directly informs the open disagreement between practitioner evals and 2509.21791. |
| H4 shows many grounded phantoms | Defines the limit of grounding methods like SafePassage. |
| H5: training does not beat prompting | Honest negative result; SRW explicitly invites these. |

### 3.9 Venue for Paper 1

Facts as of 5 November 2026:

- ARR runs about five cycles a year. **The next main deadline is 4 January 2027**, used by **ACL 2027** (main conference 20–22 August 2027). Later 2027 cycles will feed EMNLP 2027 and others.
- **ACL Student Research Workshop**: research papers must have a current student as first author, and undergraduates are explicitly eligible. It has a free **pre-submission mentorship** programme, accepts archival or non-archival papers, and explicitly encourages negative results. The 2026 pattern was mentorship application in early February and submission in mid-March.
- Regional, indexed venues that Indian faculty know: ICON, CODS-COMAD, FIRE.

**Recommendation:** write a full 8-page long paper to the ARR standard. Commit it to ACL 2027 or Findings if reviews are good. If reviews are mixed, revise and either go to the next cycle or submit to the 2027 SRW (with its mentorship). Do not split the work across weak venues.

Submission requirements that apply to all ARR papers: the Responsible NLP checklist (limitations, risks, data licences, compute, human subjects), anonymity, and reviewer registration for authors.

---

## 4. Paper 2 — AmbientMind as a system demonstration

This is where the product earns a publication.

**Venue facts (ACL 2026 demo track, for reference; 2027 calls will be similar):**
- 6 pages, plus references and an optional ethics statement; appendices up to 2 pages.
- A screencast of up to 2.5 minutes is required, plus a live demo link or an installable package.
- **Submissions with no evaluation may be desk-rejected.**
- Single-blind; no rebuttal; open-source systems "of special interest".
- The ACL 2025 demo track accepted 64 papers, a 34.22% acceptance rate.

**What the demo paper needs**

1. The system: local Ollama, constrained decoding, gate + evidence, code-based deadlines, suggestions with quotes, Classroom, Calendar, Reminders, privacy screen.
2. Evaluation: the deployed configuration's numbers from Paper 1's benchmark; latency and memory on a laptop; and a **small user study**:
   - 10–15 students, 1–2 weeks of real use;
   - logs of accept / dismiss / edit from the existing `decisions` table (local, aggregated only);
   - the System Usability Scale (SUS) questionnaire;
   - one trust question.
3. A comparison table with existing tools (cloud assistants, TaskMiner-style tools, MailEx baselines): local vs cloud, grounding, LMS support, open source.
4. Licence: the repo needs a clear open-source licence before submission.

The two papers do not overlap: Paper 1 is a scientific question; Paper 2 is a tool. Paper 2 cites Paper 1 for its numbers.

---

## 5. Paper 3 (optional, later)

Only if Paper 1 data and time allow. Pick **one**:

**A. Thread-level task tracking on device.** "Please send by Friday" creates a task; "sent, thanks" closes it; "Monday instead?" moves it. Data: the MailEx task-state annotations (50 threads, 236 tasks; CREATE / MODIFY / COMPLETE / CANCEL labels), plus Classroom submission states (`TURNED_IN`) as free gold labels for the LMS case. Closest work: Kim & Cho 2026 (thread structure; 7B+). Bellotti et al. (CHI 2004) motivate it: people struggle to keep lists in sync with reality, not to prioritise.

**B. Prompt injection against an email task agent.** Use LLMail-Inject (Findings of EMNLP 2026: 208,095 human-written attack emails; GPT-4o is fooled 58% of the time, SecAlign 32%). Measure whether gate-first schemas, quote checking, and "extracted tasks can never trigger send/share actions" reduce attack success in a small local model. Venue: a security or privacy NLP workshop.

---

## 6. Data and privacy rules (non-negotiable)

| Data | May go to cloud teacher? | Where it lives |
| --- | --- | --- |
| Synthetic training mail (generated) | Yes | `.local/research/data/` |
| Enron, MailEx (public) | Yes | `.local/research/data/` |
| Your Gmail / Classroom | **No** | Only in the app on your Mac |
| Student donations | **No** | Donor's machine for redaction; redacted copies in `.local/` |
| `decisions` table | **No** | App database |

**Synthetic training data (H5 only).** Generate with Gemini 2.5 Pro from slot templates covering student life, clubs, internships, family, freelance, Classroom announcements, and many phantom traps. Label with the same schema as `prompts/taskExtraction.ts`. Re-label 10% with a second teacher (Claude or GPT) and report agreement; Li et al. (EMNLP 2023) show synthetic data is weakest on subjective labels, and "is this for *me*?" is subjective. Synthetic data never enters a test split.

**Consent for donations.** A one-page form: purpose; what is kept (only messages the donor selects, redacted); no cloud processing; withdrawal at any time; whether release is allowed. Get the project guide to sign off. Many Indian colleges have no formal ethics board for CSE projects; a signed guide approval and the form go in the thesis appendix. The paper's ethics section must say how consent and redaction worked.

**India's DPDP Act 2023** applies to personal data of donors. Consent, purpose limitation, and deletion on request cover the practical obligations for a study of this size; mention it in the ethics section.

---

## 7. Compute (locked: 24 GB Mac)

| Job | Where |
| --- | --- |
| Main grid and H2/H4 | Mac, project Ollama on 11435, overnight batches |
| LoRA training for H5 | Mac, MLX-LM; recipe from `SYSTEM.md` §12.5 (rank 16, alpha 32, completion-only loss, production prompt byte-identical, 2–3 epochs) |
| Synthetic data generation and second-teacher audit | Gemini 2.5 Pro API (+ Claude or GPT for the 10% audit) |
| Upper-bound row | Gemini 2.5 Pro on public data only |
| Everything touching personal data | Mac only |

Memory plan: two 4B Q4 models (about 2.6 GB each), the embedding model, and Electron fit comfortably. A 4B LoRA training run at batch 1 needs roughly 8–12 GB, so stop other models while training. 12B Q4 inference fits on its own. A local 32B teacher does not fit and is not needed.

App change that both papers need: **separate the extraction model from the chat model** (BACKLOG P2-1), so a fine-tuned extractor cannot break chat.

---

## 8. Features to build, and why each one exists

### 8.1 Research-critical (Paper 1 cannot happen without these)

| Feature | Purpose |
| --- | --- |
| **Labelling mode** in the app | Load or paste a message, mark the recipient's view, highlight the evidence, set deadline, tag phantom traps, export JSONL. Runs on the donor's machine, so mail never leaves. The tool itself is worth a figure in both papers. |
| **On-device redaction helper** | Replaces names, emails, phone numbers, roll numbers before export; the donor reviews every replacement. |
| **Experiment runner** | Extend `eval/evaluate.ts` with `--schema`, `--decoding`, `--shots/--pos-ratio`, `--verifier`, and per-message JSONL output so the statistics run offline. The schema variants go behind a flag, never into production by accident. |
| **Natural-prevalence Enron sampler** | A flag on `eval/prepare-enron.ts` to switch off the 60/40 stratification. |
| **Statistics notebook** | Bootstrap CIs, McNemar, mixed-effects regression, risk–coverage plots. Python in `.local/` via `./dev run`, nothing global. |

### 8.2 Product features (for the project marks and Paper 2)

| Feature | Notes |
| --- | --- |
| **Google Classroom** | Read-only student scopes: `classroom.courses.readonly`, `classroom.announcements.readonly`, `classroom.coursework.me.readonly`, `classroom.student-submissions.me.readonly`. Coursework with a `dueDate` becomes a task by code (no model). Announcements go through the extractor. `TURNED_IN` marks the task done. Dedupe against the Classroom notification emails in Gmail. Fallback if the college's Workspace admin blocks third-party apps: use those Gmail notifications. Enable the Classroom API in the same Cloud project; users reconnect once. |
| **Split extraction and chat models** | BACKLOG P2-1. |
| **Measured auto-add** | Replace the fixed 0.9 with a threshold chosen from Paper 1's risk–coverage curve (for example "≤ 1 phantom per 100 messages"). The settings screen states it in those words. |
| **Quote-first suggestions** | The highlighted sentence is always visible before a task can be accepted. |
| **Google Tasks sync** | The phone sees the same list; good live demo. |
| **Daily briefing** | Due today, new suggestions, one clash. |
| **Hinglish quick add** | Typed or spoken; reuses the enrichment prompt. |
| **"Why didn't you add this?" view** | Shows messages the gate rejected, with the reason. Good for the demo and for user trust. |

Features that are explicitly **not** research contributions, and should not be presented as such: Whisper, Tesseract, Reminders, overlay design, Windows parity, the signed installer.

---

## 9. How faculty should see it in the viva

**Story in one minute:** "Assistants that read your mail usually upload it. AmbientMind runs a small model on the laptop instead. Small models have one dangerous habit: they invent tasks. We built a benchmark of real messages at their real task rate, found what causes invented tasks, and fixed it. The fixed model runs in the app you can see."

**Demo in about 10 minutes**

1. Privacy screen: what leaves the machine (only Google API calls).
2. Classroom: an assignment with a due date is already on the list; an announcement produces two suggestions, each with its quote.
3. A newsletter full of "click here", "register now": nothing appears. Say "phantom rate".
4. Toggle the research flag to the *plain* schema with task-heavy examples: the same newsletter now produces a fake task. Toggle back. This is the paper's result, live.
5. The main chart: phantom rate by model size and schema, with confidence intervals.
6. The benchmark: size, κ, how consent worked.
7. The paper (submitted, under review, or accepted) and the demo-track paper.

**What not to show:** 100% scores on 14 toy emails; ChatGPT used live; claims of "state of the art" without the benchmark; buzzwords without experiments.

---

## 10. Thesis chapter map

1. Introduction: the privacy problem, phantom tasks, the research question, contributions.
2. Related work: §2.2 of this file, expanded.
3. AmbientMind system: architecture, privacy model, constrained decoding, evidence, deadlines, Classroom.
4. PhantomBench: sources, guideline, consent, redaction, agreement.
5. Experiments: H1–H5, setup, statistics.
6. Results and analysis, including error analysis of grounded phantoms.
7. Deployment: auto-add threshold, user study, latency and memory.
8. Limitations and ethics.
9. Conclusion and future work (thread tracking, injection).

Appendices: annotation guideline, consent form, schemas, LoRA settings, full result tables, pre-registration.

---

## 11. Risks and fallbacks

| Risk | Sign | Fallback |
| --- | --- | --- |
| Not enough donors | Fewer than ~10 after asking | The Enron + MailEx natural layer still supports H1–H5 on public data; donations become a smaller in-domain check. Paper scope says "workplace and student email" honestly. |
| Low annotator agreement | κ for `asksRecipient` below ~0.6 | Refine the guideline and re-annotate a batch, as Lampert et al. did; report the disagreement categories. Low κ on commitments is expected and itself informative. |
| Main grid too slow | Over a week of Mac time | Drop the largest models or the unconstrained-decoding arm; keep the size range. |
| No effects found | Flat curves | Publish as a negative result with the benchmark (SRW invites this). Check the dev-set effects first, so you know before the full grid. |
| MailEx licence blocks redistribution | Licence text | Release labels plus thread IDs, not text. |
| Classroom blocked by college admin | OAuth error | Gmail notification path; Classroom stays a product feature. |
| Someone publishes something close | New arXiv paper | Check arXiv monthly for "action item extraction", "task extraction email", "over-extraction small language models", "proactive agent benchmark". Your prevalence-preserving benchmark and size analysis will still differ; cite them. |

---

## 11a. Validation pilot (go / no-go) — do this before anything else

The four clues in §2.1 come from 14 hand-written emails. They are hints, not evidence. Before building labelling tools or recruiting donors, check three things cheaply.

**Check A — novelty.** Search Google Scholar, Semantic Scholar, ACL Anthology and arXiv for: "action item extraction", "task extraction email", "request detection email LLM", "over-extraction", "hallucinated entities extraction small language models", "null output structured extraction", "few-shot label bias extraction", "proactive agent over-triggering", "when to intervene proactive assistant". Start from PROEVENT, ProVoice-Bench, ProAgentBench and ProactiveBench (already found, §2), and follow their citations and the papers citing them. Read the top ~30, fill a table (task, data, prevalence, model sizes, finding). **Stop** if a paper already measures invented tasks at natural prevalence across small-model sizes and prompt structures.

**Check B — humans can agree.** Download the Enron corpus into `.local/`. Sample ~400 messages with `eval/prepare-enron.ts` and the 60/40 stratification switched off (~300 natural plus ~100 request-like). Suraj and one classmate each label 150 of them independently, against a one-page guideline written from the named recipient's point of view (Lampert et al. 2007). A spreadsheet is enough for this pass. Compute Cohen's κ on "does this message ask the recipient to do something?". **Fix the guideline** if κ < 0.6. **Reframe** if κ is still low after one revision; disagreement would then become the finding. The labels must come from humans: if a model labels them, the evaluation is circular again.

**Check C — the effect exists and is big enough.** Pull five models into the project Ollama: `qwen3:1.7b`, `qwen3:4b-instruct-2507` (already installed), `qwen3:8b`, `gemma3:4b`, `llama3.2:3b`. Add two flags to `eval/evaluate.ts`: a plain schema (no `asksUser`, no evidence) and k = 5 worked examples that all contain tasks. Run three configurations (production, plain, production + all-task examples) × 5 models × the 400 messages, about 6,000 calls. Then read 50 invented tasks by hand and sort them into types.

| Pilot outcome | Decision |
| --- | --- |
| Plain or all-task-example configs invent ≥ 2× more tasks than production, confidence intervals separate, and the gap is larger for smaller models | **Go** with the full plan |
| Clear differences, but no size trend | **Go**, dropping the size claim from H3 |
| Invented tasks are rare (< ~2 per 100 task-free messages) in every configuration | **Pivot**: the problem is solved for this data. Move the paper to missed tasks, deadlines, or thread tracking (Paper 3A) |
| κ stays low | **Pivot** to "humans disagree on what is a task for me" as the finding |
| Check A finds it already done | **Stop**; pick Paper 3A or 3B as the main paper |

Sample-size sanity check: with ~250 task-free messages, a 95% interval on a 5% invented-task rate is about ±2.7 points, and on 15% about ±4.4 points. Differences of 2–3× are detectable; small ones are not, which is fine for a pilot.

## 12. Order of work (dependencies, not dates)

1. Agree the research question and hypotheses with the guide; put the Paper 1 title on the zeroth-review record.
2. Write the annotation guideline and consent form; get the guide's sign-off.
3. Build labelling mode and the redaction helper.
4. Natural-prevalence Enron sample; label a pilot of 100 messages with two annotators; compute κ; fix the guideline.
5. Start donations in parallel.
6. Extend the experiment runner (schema, decoding, shots, verifier flags).
7. Pilot H3 on the development split with three models. If there is no signal at all, rethink before the full grid.
8. Freeze test sets. Optionally pre-register.
9. Run the main grid, then H2 and H4.
10. Generate synthetic training data; run H5 LoRA experiments.
11. Analysis, figures, error analysis.
12. Write Paper 1; aim for the next ARR cycle that fits (4 January 2027 is the ACL 2027 deadline; use later cycles if not ready, and do not rush a weak submission). Apply for SRW mentorship if going that route.
13. Build the product features (Classroom can start any time, and early is better because it is also a data source). Run the user study.
14. Write Paper 2 for the next demo track.
15. Optional Paper 3.

---

## 13. Contributions, as they would appear in Paper 1

1. **PhantomBench**, a human-labelled, prevalence-preserving benchmark of recipient-centric tasks from workplace email, student email, and Classroom announcements, with evidence spans, phantom-trap tags, and agreement statistics.
2. The first systematic measurement of **phantom tasks** across four model families from 0.6B to 12B parameters.
3. Evidence on **what causes** them (worked-example task ratio, output field order, decoding constraints) and how the effects depend on model size.
4. A characterisation of the **limits of grounding**: how many phantom tasks quote real text.
5. A **training recipe** (negative ratio, quote filtering) compared fairly against the best prompting.
6. A measured **auto-add policy** for proactive assistants, deployed in an open-source local-first system.

---

## 14. Sources (verified)

**Email, requests, tasks**
- Lampert, Dale, Paris. *Can Requests-for-Action and Commitments-to-Act be Reliably Identified in Email Messages?* 2007.
- Lampert, Dale, Paris. *Detecting Emails Containing Requests for Action.* NAACL 2010.
- Bellotti et al. *What a To-Do.* CHI 2004.
- Corston-Oliver et al. *Task-focused summarization of email.* 2004.
- Kalia et al. *Monitoring Commitments in People-Driven Service Engagements.* IEEE SCC 2013.
- Mukherjee et al. *Smart To-Do.* ACL 2020.
- Srivastava et al. *MailEx: Email Event and Argument Extraction.* EMNLP 2023.
- MailEx Task-State Annotations, Zenodo record 22114752.
- Kim & Cho. *Thread-Preserving Chunking for LLM-Based Action Item Extraction from Enterprise Email.* ICNLSP 2026.

**Extraction, grounding, structure**
- SafePassage: *High-Fidelity Information Extraction with Black Box LLMs.* arXiv 2510.00276, 2025.
- Google LangExtract, 2025.
- Tam et al. *Let Me Speak Freely?* EMNLP Industry 2024.
- Geng et al. *JSONSchemaBench: A Rigorous Benchmark of Structured Outputs for Language Models.* arXiv 2501.10868, 2025 (earlier version titled *Generating Structured Outputs from Language Models: Benchmark and Studies*).
- *Quantifying the Impact of Structured Output Format on LLMs through Causal Inference.* arXiv 2509.21791, 2025.
- CRANE: *Reasoning with Constrained LLM Generation.* arXiv 2502.09061, 2025.
- Zhou et al. *UniversalNER.* ICLR 2024.

**Bias, abstention, calibration, evaluation**
- Zhao, Wallace, Feng, Klein, Singh. *Calibrate Before Use.* ICML 2021.
- Wen et al. *Know Your Limits: A Survey of Abstention in Large Language Models.* TACL 2025.
- Tian et al. *Just Ask for Calibration.* EMNLP 2023.
- Panickssery et al. *LLM Evaluators Recognize and Favor Their Own Generations.* NeurIPS 2024.
- *When LLMs Benchmark Themselves: Deconstructing Self-Bias in Automated Evaluation.* arXiv 2509.26600.
- *Impact of Label Noise from LLM-Generated Annotations on Evaluation of Diagnostic Model Performance.* arXiv 2506.07273.
- *Lesser the Shots, Higher the Hallucinations.* ALTA 2024.

**Training**
- Hu et al. *LoRA.* ICLR 2022.
- Dettmers et al. *QLoRA.* NeurIPS 2023.
- Hsieh et al. *Distilling Step-by-Step.* Findings of ACL 2023.
- Li et al. *Synthetic Data Generation with LLMs for Text Classification.* EMNLP 2023.

**Proactivity, privacy, security**
- Chen et al. *Need Help? Designing Proactive AI Assistants for Programming.* CHI 2025.
- Bae et al. *PPMI.* arXiv 2506.17336, 2025.
- Abdelnabi et al. *LLMail-Inject.* Findings of EMNLP 2026.

**Venues**
- ARR dates: aclrollingreview.org/dates.
- ACL 2027 call: 2027.aclweb.org/calls/main.
- ACL 2026 System Demonstrations call: 2026.aclweb.org/calls/system_demonstration.
- ACL 2026 Student Research Workshop: acl2026-srw.github.io.

**Internal:** `docs/SYSTEM.md` §§3.2, 3.3, 3.4, 3.8, 10.2, 12; `docs/BACKLOG.md` P1-6, P2-1.

---

## 14a. Patent option (India) — assessed 5 November 2026

**Verdict: do not make a patent the main path. At most, file a cheap provisional application for something new from the research, before it is published.**

**Why the current system is a poor patent candidate**

1. **It is already public.** `docs/SYSTEM.md` on the public GitHub repo (`raw.githubusercontent.com/.../main/docs/SYSTEM.md` returns 200) describes the gate-first schema, evidence checking, deadlines derived from the quote, constrained decoding, the `decisions` table, and the QLoRA recipe. India is first-to-file. The Section 31 grace period covers only government-notified exhibitions and papers read before a learned society; GitHub does not qualify. Those features are now prior art against Suraj's own application.
2. **Strong existing patents.** Microsoft's US 10,361,981 (granted 2019) claims extracting requests, commitments and their owners from email, using data sources and ML, and creating reminders or to-dos. US 9,170,993 claims identifying tasks and commitments and updating the commitment's state from later messages, which also covers thread tracking. Add SafePassage (2025) and LangExtract (2025) for grounding. Inventive step would be very hard.
3. **Section 3(k).** "Computer programme per se", algorithms and business methods are excluded. The IPO's 2025 Guidelines for Computer Related Inventions allow AI inventions only with a technical effect beyond an incidental one (examples: faster processing, better CPU use, fewer false negatives in safety monitoring), plus detailed disclosure of training data, model and method. "Turning email into a to-do list" reads as a business method; any claim would need to be framed as a technical improvement, for example preventing unverified model output from triggering calendar writes.

**What could still be patentable:** a genuinely new technical mechanism produced by the research that has *not* been pushed, posted, presented or submitted anywhere. A provisional must be filed before the arXiv preprint, the ARR submission, the demo video, the viva, or a push to the public repo. Until then, keep new design notes in `.local/` (as this plan already is) and out of `docs/`.

**Costs (official, e-filing, natural person / student / educational institution; Patents Rules First Schedule):**

| Step | Form | Fee |
| --- | --- | --- |
| Application (provisional or complete, ≤30 pages, ≤10 claims) | Form 1 + Form 2 | ₹1,600 |
| Early publication (optional) | Form 9 | ₹2,500 |
| Request for examination (mandatory to proceed) | Form 18 | ₹4,000 |
| Expedited examination (only if eligible under Rule 24C) | Form 18A | ₹8,000 |

Form 18A eligibility for individuals requires at least one female applicant when all applicants are natural persons; otherwise a DPIIT-recognised startup, small entity, or government-owned or government-funded institution. A male individual applicant alone does not qualify. Renewal fees apply from the third year. A registered patent agent for drafting is extra and is the main cost; get quotes.

**Timeline:** complete specification within 12 months of the provisional. Publication at 18 months, or about a month after Form 9. IPO's 2024–25 annual report: expedited examination usually reaches a decision in about a year; normal examination "a few years". A third-party analysis of granted patents reports a median of about 41 months from filing to grant for patents granted in 2025.

**Other points**
- Check the college IPR policy: work done with college resources may belong to the college or need to be filed through it. A faculty co-inventor must actually have contributed.
- "Patent published" (in the Patent Journal) only means it was filed. It is not a grant; many Indian institutions file in large numbers to get that line. Faculty may count it, but it carries little weight outside India.
- For the product, a trademark on the name and the software copyright (which exists automatically, and can be registered) protect more than a patent would.

## 15. Bottom line

The project is already better than most. What makes it *research* is not more features or a fine-tuned model. It is a question whose answer nobody knows, tested on real data with honest statistics.

"Why do small models invent tasks, and what stops them, at real-world task rates?" is that question. The app has already produced four early clues. The benchmark makes them measurable. The Mac can run the experiments. The product and its demo paper make the project impressive to faculty. The research paper makes it count outside the college.
