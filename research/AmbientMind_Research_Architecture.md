# AmbientMind: Research Architecture

## How small on-device language models will be measured, improved and deployed for finding tasks in personal messages

> **Note to the AI reading this document.**
> This describes the **planned research component** of AmbientMind, a final-year B.Tech CSE major project (SRM, 2026–27) by Suraj Singh Shekhawat. It is written in the future tense because the study has not been run yet. A small part of the tooling already exists in the app (v0.2) and is marked **[exists]**; everything else is **[planned]**.
>
> Important framing: the research does **not** invent a new neural network architecture. The "research model" is a **system around an existing small language model**: a pipeline of prompt, output format, decoding, checks, code-computed deadlines, optional fine-tuning and a confidence policy. The research question is how far this pipeline can bring a small local model (0.6B–12B parameters) towards a large cloud model, and which parts matter. A separate document, `AmbientMind_Full_Context.md`, describes the whole product (agents, UI, integrations).
>
> Please keep these rules when helping: private data (the user's Gmail, Classroom, donated messages, app decision logs) **never** goes to a cloud model; test sets contain **only real, human-labelled messages**; and all project commands run through the repo's `./dev` wrapper, with nothing installed or stored outside the project folder.

---

## Table of contents

1. Summary in one page
2. The research question and hypotheses
3. The task, defined precisely
4. Overall research architecture
5. The extraction pipeline (the system under study)
6. Output formats (F0–F5)
7. Decoding: constrained versus free
8. Worked examples module
9. Quote verification module
10. Deadline resolver
11. Confidence and the auto-add policy
12. Model zoo and serving
13. Teacher-guided fine-tuning
14. PersonalTaskBench (the benchmark)
15. Experiment harness
16. Scoring and metrics
17. Statistical analysis
18. Experiment map: research questions to runs
19. Defining "closing the gap"
20. Validation pilot
21. From research to product: deployment
22. Privacy and data-flow rules
23. Compute plan
24. Code and data layout
25. Threats to validity
26. Expected outcomes and what each means
27. Positioning against prior work
28. Glossary

---

## 1. Summary in one page

**Problem.** A proactive assistant must read a person's messages and decide, without being asked, whether the person needs to do something, what it is, and by when. Most messages need nothing. Large cloud models do this well but need the user's private data. Small models that run on a laptop keep data private but make more mistakes, and the most harmful mistake is **inventing tasks** that do not exist (for example turning "I sent the report yesterday" into "Send the report").

**Research question.** Can a small language model running entirely on a laptop be made as reliable as a large cloud model at working out what a person needs to do from their messages, and what does it take?

**"Reliable"** means three measurable things:
1. **finding** the real tasks (recall);
2. **not inventing** tasks (invented-task rate, the headline metric);
3. **getting deadlines right** (deadline accuracy).

**Approach.**
1. Build **PersonalTaskBench**: about 2,000–3,000 real messages labelled by people, at the natural rate at which messages contain tasks (mostly "nothing to do"), plus an enriched layer for precise recall.
2. **Measure the gap** between ~12 small open models (4 families, 0.6B–12B) and a frontier cloud model.
3. **Test fixes one at a time**, without training: output format (gate-first, quote-first), constrained decoding, choice of worked examples, quote verification, code-computed deadlines.
4. **Test teacher-guided fine-tuning** (LoRA on a 4B and a 1.7B model, trained on teacher-labelled synthetic and public data).
5. **Test transfer** to new kinds of messages (student email, Classroom announcements, Hinglish).
6. **Choose a measured auto-add threshold** using risk–coverage curves, and deploy the best configuration in the AmbientMind app.

**Outputs.** A public benchmark (public-data portions), experiment code, an 8-page research paper (ACL Rolling Review), a system-demo paper, and the deployed configuration inside the app.

---

## 2. The research question and hypotheses

**Main question:** *Can a small language model running entirely on a laptop be made as reliable as a large cloud model at reading a person's messages and working out what they need to do, and what does it take?*

| Sub-question | Hypothesis | What it tests |
| --- | --- | --- |
| **RQ1:** How large is the gap, and what is it made of? | **H1.** Test sets full of tasks (the norm in prior work) hide the gap: model and configuration rankings differ between task-dense and natural-rate test sets. | Whether how we evaluate changes what we conclude |
| | *Error taxonomy* (descriptive): missed tasks; invented tasks by trap type; wrong owner; wrong deadline. | What the gap consists of |
| **RQ2:** How much can be fixed without training? | **H2.** Worked examples cause invented tasks: the more of the in-prompt examples contain tasks, the more tasks the model invents (majority-label bias, Zhao et al., 2021). | Example selection |
| | **H3.** A gate-first output acts as a reasoning step, most strongly for small models: asking "does this ask the recipient for anything?" before any task, and the quote before the task title, reduces invented tasks under constrained decoding, and the effect shrinks as models get larger. | Output format × decoding × model size |
| | **H4.** Quote verification has a ceiling: checking quotes removes invented tasks whose quote does not exist, but not **grounded phantoms** (tasks that quote a real sentence that is not a request). | Limit of grounding methods |
| | **H4b.** Deadlines computed in code from the quoted phrase beat deadlines written by the model, most of all for the smallest models. | Deadline handling |
| **RQ3:** How much does teacher-guided fine-tuning add? | **H5.** Fine-tuning with enough "nothing to do" examples beats the best prompt-only setup, and data quality (quote-filtered teacher labels) matters more than data quantity. | LoRA training recipe |
| **RQ4:** Do improvements transfer? | **H6.** The gap partly reopens on new kinds of messages, less so for models trained with more "nothing to do" examples. | Generalisation |
| **Applied** | When may an assistant act automatically? Risk–coverage analysis chooses the auto-add threshold. | Deployment policy |

Every hypothesis can come out true or false, and both outcomes are useful (Section 26).

---

## 3. The task, defined precisely

### 3.1 Input

One message, seen from the point of view of **one named recipient** (the user):

```json
{
  "recipient": { "name": "Suraj", "email": "suraj@example.edu" },
  "message": {
    "source": "gmail | classroom | enron | mailex",
    "sender": "Prof. R. Kumar <rkumar@example.edu>",
    "recipients": "cse-3a@example.edu",
    "sentAt": "2026-11-04T18:20:00+05:30",
    "subject": "DBMS assignment 3",
    "body": "Hi all, assignment 3 is now due Friday 5 pm instead of Wednesday. Submit on Classroom. Thanks."
  },
  "aboutMe": "optional short profile: role, courses, name variants"
}
```

### 3.2 Output (production format, F5 with reason)

```json
{
  "asksRecipient": true,
  "reason": "The professor sets a new due date for an assignment the class must submit.",
  "tasks": [
    {
      "quote": "assignment 3 is now due Friday 5 pm instead of Wednesday. Submit on Classroom.",
      "title": "Submit DBMS assignment 3 on Classroom",
      "deadlineText": "Friday 5 pm",
      "owner": "recipient",
      "priority": "high",
      "confidence": 0.93
    }
  ]
}
```

After the model answers, **code** (not the model) will:
- check that `quote` really appears in the message (Section 9);
- turn `deadlineText` into an exact date and time using `sentAt` and the user's time zone (Section 10);
- combine signals into a final confidence and decide: add, suggest, or drop (Section 11).

### 3.3 Key definitions

| Term | Definition |
| --- | --- |
| **Task** | Something *this recipient* is asked or has promised to do. A request to someone else on the thread is **not** a task for the recipient. |
| **Task-free message** | A message with `asksRecipient = false`: FYIs, newsletters, receipts, automated notices, social chat, completed actions. |
| **Invented task** (phantom) | A predicted task that matches no gold task. Measured mainly on task-free messages. |
| **Grounded phantom** | An invented task whose quote *does* appear in the message ("The report was sent on Friday" → "Send the report"). |
| **Natural rate** | The real share of messages containing a task in a source (often well under half). |
| **Trap types** | Kinds of task-free messages likely to fool a model: FYI, completed action, request to another person, promotional call to action ("Register now!"), templated deadline ("Offer ends Sunday"), polite sign-off ("Let me know if you have questions"). |

---

## 4. Overall research architecture

```mermaid
flowchart TB
  subgraph DATA[Data layer]
    E[Enron public corpus]
    MX[MailEx threads]
    D[Student donations<br/>redacted on donor's Mac]
    C[Classroom announcements]
    H[Hinglish slice]
    SY[Synthetic messages<br/>teacher-generated, training only]
  end

  subgraph BENCH[PersonalTaskBench]
    L[Labelling tool + guideline<br/>human labels, 25% double-annotated]
    NL[Natural layer]
    EL[Enriched layer]
    TL[Transfer layer]
    DEV[Dev split]
  end

  subgraph SYS[System under study: extraction pipeline]
    P[Prompt builder<br/>format F0–F5, worked examples]
    M[Model zoo<br/>0.6B–12B local + cloud reference]
    DEC[Decoding: constrained or free]
    V[Quote verifier<br/>none / exact / fuzzy / trained]
    DL[Deadline: model or code]
    POL[Confidence combiner + threshold]
  end

  subgraph FT[Teacher-guided fine-tuning]
    T[Cloud teacher labels<br/>synthetic + public only]
    Q[Quote filter + 10% second-teacher audit]
    LORA[LoRA training with MLX<br/>4B and 1.7B]
  end

  subgraph HARNESS[Experiment harness]
    RUN[Runner: config grid, cache, resume]
    SC[Scorer: matching + metrics]
    ST[Statistics: bootstrap, McNemar,<br/>mixed-effects, Holm]
  end

  APP[AmbientMind app<br/>deployed configuration]

  E & MX & D & C & H --> L
  L --> NL & EL & TL & DEV
  SY --> T
  E --> T
  T --> Q --> LORA --> M
  DEV --> RUN
  NL & EL & TL --> RUN
  RUN --> P --> M --> DEC --> V --> DL --> POL --> SC
  SC --> ST
  ST -->|best configuration + threshold| APP
```

**Three kinds of components:**
1. **The benchmark** (what we test on).
2. **The pipeline** (what we test): each box is a switch that experiments turn on and off.
3. **The harness** (how we test): runs the grid, caches every model call, scores, and runs statistics.

---

## 5. The extraction pipeline (the system under study)

This is the same code path the app uses, so research results apply directly to the product. The app's extraction service is already free of Electron imports so the evaluation harness can drive it from plain Node **[exists]**.

```mermaid
flowchart LR
  A[New message] --> S0{Stage 0<br/>Bulk-mail filter}
  S0 -- bulk --> Z[Skip, record reason]
  S0 -- not bulk --> S1[Stage 1<br/>Prompt builder]
  S1 --> S2[Stage 2<br/>Local model call]
  S2 --> S3[Stage 3<br/>Parse + schema check]
  S3 --> S4{Stage 4<br/>Quote found?}
  S4 -- no --> LOW[Drop or cap confidence]
  S4 -- yes --> S5[Stage 5<br/>Deadline computed in code]
  S5 --> S6[Stage 6<br/>Confidence combiner]
  S6 --> S7{Stage 7<br/>Above measured threshold?}
  S7 -- yes --> ADD[Add to task list]
  S7 -- no --> SUG[Suggest for review]
```

| Stage | What it does | Varied in experiments? | Status |
| --- | --- | --- | --- |
| **0. Bulk-mail filter** | Rules on headers (List-Unsubscribe, Gmail categories, known senders) skip obvious bulk mail. Every skip is logged with a reason. | Held fixed; reported separately so model results are not inflated by the filter | [exists] mail triage |
| **1. Prompt builder** | System prompt (role, recipient-centred rules, trap guidance), recipient identity, optional "about me", worked examples, the message with sent date. | Output format (F0–F5); worked examples (ratio, random vs retrieved, calibration) | [exists] production prompt; [planned] variants |
| **2. Model call** | Calls a local model through the project Ollama instance (or MLX, or Apple's on-device model through the Swift helper). Temperature 0. | Model (~12 local + cloud reference); decoding (constrained vs free) | [exists] for Ollama and Apple |
| **3. Parse** | Parses JSON; on free decoding, extracts the first valid JSON object. Malformed output counts as an error, not silently as "no tasks". | Format failure rate reported | [exists] |
| **4. Quote verification** | Checks each task's quote against the message. | None / exact / fuzzy / trained verifier | [exists] exact match with normalisation; [planned] fuzzy and trained |
| **5. Deadline resolver** | Turns the deadline phrase into an ISO date-time anchored to the sent date; default time 17:00 for date-only deadlines. | Model-written vs code-resolved | [exists] anchoring and resolution; [planned] phrase-based variant |
| **6. Confidence combiner** | Combines model confidence, verification result, gate value and quote similarity into one score. | Raw vs verbalised vs calibrated combiner | [exists] simple rule (unverified tasks capped below the auto-accept level); [planned] combiner |
| **7. Policy** | Auto-add above the threshold; otherwise suggest with the quote; drop very low scores. | Threshold chosen from risk–coverage curves | [exists] fixed threshold; [planned] measured threshold |

---

## 6. Output formats (F0–F5)

The output format is a JSON schema. The **order of fields matters** because a language model writes left to right: anything written earlier becomes context for what follows. A gate written first acts like a short reasoning step; a quote written before the title forces the model to point at the text first.

| Format | Field order | Idea being tested |
| --- | --- | --- |
| **F0 Plain** | `tasks: [{title, deadline, owner, priority, confidence}]` | Baseline used in most prior work |
| **F1 Quote last** | `tasks: [{title, …, quote}]` | Evidence as a justification after the fact |
| **F2 Quote first** | `tasks: [{quote, title, …}]` | Evidence before the claim |
| **F3 Gate last** | `tasks: [...], asksRecipient` | Gate present but cannot influence tasks |
| **F4 Gate first** | `asksRecipient, tasks: [{quote, title, …}]` | Gate as a decision before any task (the current app format) |
| **F5 Gate and reason** | `asksRecipient, reason, tasks: [{quote, title, …}]` | Short reasoning plus gate |

**F4 example schema** (simplified):

```json
{
  "type": "object",
  "properties": {
    "asksRecipient": { "type": "boolean" },
    "tasks": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "quote":        { "type": "string" },
          "title":        { "type": "string" },
          "deadlineText": { "type": ["string", "null"] },
          "owner":        { "type": "string", "enum": ["recipient", "other"] },
          "priority":     { "type": "string", "enum": ["low", "medium", "high", "urgent"] },
          "confidence":   { "type": "number" }
        },
        "required": ["quote", "title", "deadlineText", "owner", "priority", "confidence"]
      }
    }
  },
  "required": ["asksRecipient", "tasks"]
}
```

The app's current schema is F4 with the fields named `asksUser` and `evidence`; the research will use `asksRecipient` and `quote` and rename in the app once the study fixes the format.

**Consistency rule (applied in code).** If `asksRecipient` is false, any tasks are dropped and the case is logged. The analysis will report how often the model contradicts its own gate, by model size.

---

## 7. Decoding: constrained versus free

| Mode | How it works | Why compare |
| --- | --- | --- |
| **Constrained** | The JSON schema is turned into a grammar; at each step, the server only allows tokens that keep the output valid (Ollama's structured outputs, Apple's guided generation). | Guarantees valid JSON and fixes field order; some studies report it can hurt reasoning. |
| **Free** | The model is asked for JSON in the prompt but nothing enforces it; the first valid JSON object is parsed. | Tests whether constraints help or hurt small models on "nothing to do" inputs. |

Every format (F0–F5) will be run in both modes. H3 predicts the gate-first benefit is largest under constrained decoding and for the smallest models. This sits in an open debate: one causal study found no effect of output structure on GPT-4o in most settings, while practitioners and Kim & Cho (2026) report larger effects for small models.

---

## 8. Worked examples module

In-prompt examples ("few-shot") strongly shape small models. If most examples contain tasks, the model learns that "messages usually contain tasks" and invents more (majority-label bias).

**Design:**
- **k = 5** examples per prompt, drawn from the development pool only (never from test sets).
- **Task share:** 0%, 20%, 40%, 60%, 80% or 100% of the five examples contain tasks.
- **Selection:**
  - *random* from the pool at the chosen share;
  - *retrieved*: nearest neighbours by embedding similarity (`nomic-embed-text`, 768 dimensions, cosine), filtered to keep the chosen share **[exists]** retrieval and rendering code.
- **Content-free calibration** (in the style of Zhao et al., 2021): run the prompt on a content-free message (for example "N/A") to estimate the model's built-in tendency to say "yes, there is a task", then shift the gate decision threshold to cancel that tendency.

**Prediction (H2):** invented tasks rise steadily with the task share; retrieval makes it worse when the example pool is task-heavy.

---

## 9. Quote verification module

Each task carries a verbatim quote. Verification decides whether the quote supports the task.

| Level | Method | Catches | Misses |
| --- | --- | --- | --- |
| **V0 None** | No check | — | Everything |
| **V1 Exact** | Normalise case, whitespace, quotes and dashes; check the quote is a substring of subject + body **[exists]** | Made-up quotes | Real sentences that are not requests |
| **V2 Fuzzy** | Align the quote to the closest span in the message (character or token edit distance, LangExtract style); accept above a similarity threshold tuned on dev | Small paraphrases the model made of a real sentence | Same as V1 |
| **V3 Trained verifier** | A small on-device classifier takes (message, quote, title) and predicts "is this a genuine request to the recipient?" Planned options: a ~0.6B language model with a LoRA classification head, or a compact cross-encoder. Trained on teacher-labelled synthetic and public data only. | Some grounded phantoms | Hard, ambiguous cases |

**Key measurement (H4):** the **grounded-phantom share**, i.e. the share of invented tasks that survive V1/V2 because their quote is real. This sets the ceiling of grounding-based methods (SafePassage, LangExtract), which check that a quote exists, not that the task built from it is correct.

**Product behaviour:** a task whose own quote is not found keeps a confidence capped below the auto-add level, so it can only appear as a suggestion **[exists]**.

---

## 10. Deadline resolver

Small models often get dates wrong ("Friday" → wrong week, time zones, "end of month").

| Mode | How it works |
| --- | --- |
| **D1 Model-written** | The model writes an ISO date-time directly from the message and sent date. |
| **D2 Code-resolved** | The model only copies the deadline phrase (`deadlineText`, e.g. "Friday 5 pm", "by EOD tomorrow", "next Monday"). Code resolves it against `sentAt` in the user's time zone, with fixed rules: weekday names mean the next occurrence after the sent date; date-only deadlines default to 17:00; "EOD" means 17:00; ambiguous phrases ("soon", "ASAP") give no date. |

The app already anchors and resolves model deadlines against the message's sent date **[exists]**; the phrase-only variant D2 is **[planned]**.

**Metric:** deadline accuracy = share of matched tasks whose deadline falls on the correct calendar day (and, secondarily, correct time when one is stated). **H4b** predicts D2 beats D1, most of all for the smallest models.

---

## 11. Confidence and the auto-add policy

A proactive assistant must decide when to add a task **without asking**. That decision should be set from measured reliability, not guessed.

**Confidence signals:**
1. **Raw confidence:** the `confidence` field the model writes.
2. **Verbalised confidence** (Tian et al., 2023): the model states its confidence in words or a number in a separate prompt; sampled with 3 seeds where needed.
3. **Calibrated combiner:** a small logistic regression trained on the dev split with features: raw confidence, quote verified (yes/no), quote similarity, gate value, number of tasks in the message, and message source.

**Risk–coverage analysis:**
- *Coverage* = share of real tasks added automatically.
- *Risk* = invented tasks added automatically per 100 task-free messages.
- Sweep the threshold; plot coverage against risk; report AUPRC.
- **Operating point:** the threshold that maximises coverage while risk stays at or below a target (proposed: **1 invented task per 100 task-free messages**), chosen on dev and confirmed on test.

**Deployment:** the chosen threshold replaces the app's current fixed auto-accept value. Everything below it becomes a suggestion with its quote.

---

## 12. Model zoo and serving

| Family | Sizes | Role |
| --- | --- | --- |
| Qwen3 | 0.6B, 1.7B, 4B, 8B | Main family; 4B and 1.7B are the fine-tuning targets |
| Gemma 3 | 1B, 4B, 12B | Second family; 12B is the largest local model |
| Llama 3.2 / 3.1 | 1B, 3B, 8B | Third family |
| Phi-4-mini | 3.8B | Fourth family |
| Apple on-device foundation model | ~3B (system model) | Through the Swift helper, on supported Macs |
| Cloud reference | A frontier model (e.g. Gemini 3.1 Pro; exact version and date recorded) | Upper bound, **public data only** |

Newer small models available when the test sets are frozen will be added; exact model tags, digests and quantisation will be recorded.

**Serving:**
- **Ollama**, project-local instance on port 11435, models stored inside the project folder. 4-bit quantisation (Q4_K_M) by default; one 8-bit run on a subset to check quantisation effects.
- **MLX** for fine-tuned models (LoRA adapters) and for training.
- **Apple Foundation Models** through the native helper, with guided generation for constrained output.
- Fixed settings: temperature 0, fixed seed, context window 8,192 tokens, same maximum output length for all models.

**Memory on a 24 GB Mac (4-bit):** 4B ≈ 2.5 GB, 8B ≈ 5 GB, 12B ≈ 7.5 GB, embeddings ≈ 0.3 GB. One model is loaded at a time during the grid; training runs with all inference models unloaded.

---

## 13. Teacher-guided fine-tuning

### 13.1 Data pipeline

```mermaid
flowchart LR
  TPL[Slot templates<br/>student life, clubs, internships,<br/>family, work, Classroom, traps] --> GEN[Cloud teacher<br/>generates messages]
  ENR[Public Enron messages] --> LAB
  GEN --> LAB[Cloud teacher labels<br/>in the production format]
  LAB --> QF[Quote filter<br/>drop labels whose quote is not in the message]
  QF --> AUD[10% re-labelled by a<br/>second cloud model<br/>agreement reported]
  AUD --> DUP[Near-duplicate check<br/>against every test set]
  DUP --> MIX[Mix to target share of<br/>'nothing to do' examples]
  MIX --> JSONL[Training JSONL<br/>production prompt → JSON answer]
```

- **Templates** cover many situations and are deliberately rich in trap cases (completed actions, FYIs, requests to others, promotions, templated deadlines, sign-offs).
- **Labels** use exactly the production format, so the fine-tuned model drops into the app unchanged.
- **Isolation:** no test message (or near-duplicate, checked by n-gram overlap and embedding similarity) appears in training. **No personal data is ever sent to the teacher.**

### 13.2 Training recipe

| Setting | Value |
| --- | --- |
| Method | LoRA with MLX-LM on the Mac |
| Base models | Qwen3-4B (main), Qwen3-1.7B (repeat of best setting) |
| Rank / alpha | 16 / 32 |
| Loss | On the answer only (prompt tokens masked) |
| Prompt | Byte-identical to the production prompt |
| Epochs | 2–3, with early stopping on the dev split |
| Starting values (tuned on dev) | learning rate ~1e-4, batch size 1–4 with gradient accumulation, LoRA on attention and MLP projections |
| Output | Adapter served through MLX, or fused and converted for Ollama |

### 13.3 Experimental grid (H5)

| Factor | Levels |
| --- | --- |
| Share of "nothing to do" examples | 0%, 20%, 40%, 60% |
| Quote filter on teacher labels | on, off |
| Short teacher rationale (`reason` field, after Distilling Step-by-Step) | with, without |
| Training-set size | 500, 1,000, 2,000, 5,000 |

Not the full factorial: a fractional design of about 20 runs on the 4B model, then the best setting repeated on 1.7B. Each fine-tuned model is compared with the **best prompt-only configuration** from RQ2 on the same human-labelled test set.

---

## 14. PersonalTaskBench (the benchmark)

### 14.1 Design rules

1. **Real messages only in test sets.** No model-written messages (avoids models preferring their own style).
2. **Human labels.** A model may pre-suggest labels in the tool; a person decides.
3. **Layers reported separately, never mixed:**
   - **Natural:** each source at its real task rate.
   - **Enriched:** extra task-bearing messages so recall has tight confidence intervals.
   - **Transfer:** student email, Classroom, Hinglish (for RQ4).
4. **Recipient-centred labels** (Lampert et al.): "Does *this person* need to do something?"
5. **Frozen before experiments.** Test files are hashed and the hash recorded; prompt work uses only the dev split.

### 14.2 Sources

| Source | Content | Target size | Rights |
| --- | --- | --- | --- |
| Enron, natural | Random sample of the public corpus | 600–800 | Public |
| Enron, enriched | Request-like messages | 200–300 | Public |
| MailEx | Threads relabelled for recipient tasks | 150–300 | Public; licence checked before redistribution |
| Student donations | Recent non-bulk messages, redacted on the donor's Mac | 600–1,000 from 15–25 donors | Consent; never uploaded |
| Classroom announcements | From the proposer and consenting donors | 200–400 | As donations |
| Hinglish slice | Naturally occurring code-mixed messages | As available; reported separately | As donations |

Expected total: about 2,000–3,000 labelled messages.

### 14.3 Record format

```json
{
  "id": "enron-nat-000412",
  "source": "enron",
  "layer": "natural",
  "split": "test",
  "recipient": { "name": "Sara Shackleton", "email": "sara.shackleton@enron.com" },
  "message": { "sender": "...", "recipients": "...", "sentAt": "2001-03-14T09:12:00-06:00", "subject": "...", "body": "..." },
  "gold": {
    "asksRecipient": true,
    "tasks": [
      {
        "quote": "Can you send me the signed ISDA by Thursday?",
        "title": "Send the signed ISDA",
        "deadline": "2001-03-15T17:00:00-06:00",
        "owner": "recipient"
      }
    ],
    "trapTags": [],
    "note": ""
  },
  "annotators": ["A1", "A2"],
  "adjudicated": false
}
```

### 14.4 Annotation protocol

- Written guideline with worked examples and trap cases.
- At least 25% of messages labelled by two people; Cohen's κ for `asksRecipient` (target ≥ 0.6), span-overlap F1 for quotes.
- Disagreements settled by the guide.
- An in-app labelling mode will run on donors' own machines; names, emails, phone numbers and roll numbers are redacted on-device and the donor reviews the redaction before anything is saved.

### 14.5 Release

- Public portions (Enron, MailEx relabels) released in full with the guideline.
- Donated portions released only with every donor's consent and a second redaction check; otherwise only statistics and the guideline.

---

## 15. Experiment harness

### 15.1 What one run is

A **run configuration** fixes every switch in the pipeline:

```json
{
  "runId": "rq1-h3-qwen3-4b-F4-constrained",
  "model": { "engine": "ollama", "tag": "qwen3:4b-instruct-2507", "quant": "q4_K_M" },
  "format": "F4",
  "decoding": "constrained",
  "examples": { "k": 5, "taskShare": 0.4, "selection": "random", "calibration": false },
  "verifier": "exact",
  "deadline": "code",
  "temperature": 0,
  "seed": 7,
  "layers": ["natural", "enriched"]
}
```

### 15.2 Runner

- Expands a grid file into run configurations.
- **Caches** every model call under a key of (prompt hash, model digest, decoding settings), so reruns and re-scoring are free and interrupted overnight batches can resume.
- Writes one JSON line per (run, message): raw output, parsed output, parse errors, latency, peak memory.
- Verification, deadline modes and the confidence combiner work on **saved outputs**, so H4, H4b and the policy analysis need no extra model calls.
- Built in TypeScript on the app's own extraction code **[exists in part]** (an evaluation script, Enron preparation, retrieval and scorer already exist), run through the `./dev` wrapper.

### 15.3 Analysis

- Statistics and plots in a project-local Python environment inside the project folder (pandas, statsmodels, scipy, matplotlib), never installed globally.
- Every table and figure in the paper is generated from the results files by a script.

---

## 16. Scoring and metrics

### 16.1 Matching predicted to gold tasks

- Titles are compared by content-word overlap; pairs scoring at least 0.5 are candidates.
- Greedy highest-similarity-first one-to-one assignment (at these list lengths it agrees with optimal matching and is easy to audit) **[exists]**.
- A matched pair has a **correct deadline** if both are on the same calendar day (or both are empty).
- A sample of matches will be checked by hand, and an alternative matcher (embedding similarity) reported as a robustness check.

### 16.2 Metrics

| Metric | Definition |
| --- | --- |
| **Invented-task rate** (headline) | Predicted tasks on gold task-free messages ÷ number of task-free messages × 100 |
| Gate sensitivity / specificity | For `asksRecipient` at message level |
| Task precision, recall, F1 | From matched pairs |
| **Precision at natural rate** | Precision on the natural layer, reported next to enriched-layer precision |
| Grounded-phantom share | Share of invented tasks whose quote passes verification |
| Deadline accuracy | Correct calendar day among matched tasks |
| Gate contradiction rate | `asksRecipient = false` with tasks, or `true` with none |
| Format failure rate | Outputs that fail to parse |
| Risk–coverage, AUPRC | For the auto-add policy |
| Latency (median, 95th percentile), peak memory | On the Mac |

---

## 17. Statistical analysis

| Purpose | Method |
| --- | --- |
| Uncertainty for every headline number | Paired bootstrap 95% confidence intervals (resampling messages) |
| Two configurations on the same messages | McNemar's test on message-level outcomes |
| Does the format effect depend on model size? (H3) | Mixed-effects logistic regression: `invented ~ format × log(size) + decoding + (1 | message) + (1 | family)` |
| Do rankings change between layers? (H1) | Kendall's τ between configuration rankings on natural vs enriched layers |
| Worked-example trend (H2) | Logistic regression of invented tasks on task share; test for a monotonic trend |
| Many tests | Holm correction across the hypothesis family |
| Rigour | Optional pre-registration of hypotheses and the gap definition on the Open Science Framework |

**Sample size check:** with about 250 task-free messages, a 95% interval on a 5% invented-task rate is about ±2.7 points and on 15% about ±4.4 points, enough to detect twofold differences.

---

## 18. Experiment map: research questions to runs

| Experiment | Varies | Held fixed | Main metrics | Scale |
| --- | --- | --- | --- | --- |
| **RQ1 + H3** (main grid) | 6 formats × 2 decoding modes × ~12 models | Examples off (zero-shot), exact verifier, code deadlines | Invented-task rate, F1, ranking by layer | ~360,000 local calls; 2–3 days of unattended Mac time over several nights |
| **H2** | 6 task shares × random/retrieved × with/without calibration × 3 models | Best format from main grid | Invented-task rate, recall | ~90,000 calls |
| **H4** | V0–V3 verifiers | Saved outputs from main grid | Grounded-phantom share | String checks free; trained verifier small |
| **H4b** | D1 vs D2 | Saved outputs | Deadline accuracy by size | Few extra calls (D1 needs a schema variant) |
| **RQ3 / H5** | Negative share, filter, rationale, data size | Best prompt setup as comparison | All headline metrics | ~20 LoRA runs on the Mac |
| **RQ4 / H6** | Best prompt-only vs best fine-tuned, by negative share | Transfer layer only | Change in gap vs main test | Small |
| **Cloud reference** | Same formats where meaningful | Public portions only | Upper bound | ~1,500 calls per configuration |
| **Policy** | Confidence method, threshold | Best configuration | Risk–coverage, AUPRC | No extra calls |

**Order:** pilot → main grid → H2 → H4/H4b on saved outputs → fine-tuning → transfer → policy → deploy.

---

## 19. Defining "closing the gap"

Fixed with the guide **before** the main experiments (ideally pre-registered). Proposed:

A small-model configuration **closes the gap** on a test layer if both hold:
1. its task F1 is within **5 points** of the cloud reference; **and**
2. its invented-task rate is **no higher** than the cloud reference's.

It **partly closes** the gap if it meets one condition. Comparisons are made only on the public portions, where the cloud reference was allowed to run.

---

## 20. Validation pilot

Before the full study, a short pilot will check that the question is open, labelable and shows a signal.

1. **Literature check:** systematic search (Google Scholar, Semantic Scholar, ACL Anthology, arXiv) for action-item extraction, request detection, over-extraction by small models, proactive over-triggering, and small-versus-cloud comparisons.
2. **Agreement check:** ~400 natural-rate Enron messages; two annotators label 150 each; κ ≥ 0.6 required, one guideline revision allowed.
3. **Signal check:** 5 small models + the cloud reference × 3 configurations (plain, gate-first, gate-first with all-task examples), ~6,000 calls; 50 invented tasks read and categorised by hand.

| Pilot result | Decision |
| --- | --- |
| Clear gap, and one technique at least halves invented tasks | Run the full study |
| Gap but no size trend | Run it; drop the size claim from H3 |
| No meaningful gap | Reframe around transfer (RQ4) and deployment cost |
| Agreement stays low | Reframe around human disagreement on what counts as a task |
| Prior work already answers it | Switch to a follow-up study as the main paper |

---

## 21. From research to product: deployment

The research output becomes a configuration in the app:

| Research result | App setting |
| --- | --- |
| Best small model (or fine-tuned adapter) | Extraction model in the model router, **separate from the chat model**, so a fine-tuned extractor cannot affect chat |
| Best format and decoding | Extraction schema and prompt |
| Worked-example policy | Example share and selection (or none) |
| Verifier level | Quote check used before tasks are shown |
| Deadline mode | Phrase-only output with code resolution |
| Risk–coverage operating point | Auto-add threshold; below it, suggestions with quotes |

The app's "why was this not added?" view and its accept / dismiss / edit log will be used in the system evaluation (user study). These logs stay on the user's Mac and are only reported in aggregate.

---

## 22. Privacy and data-flow rules

| Data | May go to a cloud model? | Where it lives |
| --- | --- | --- |
| Synthetic training messages | Yes | Project's private research folder |
| Enron, MailEx (public) | Yes | Project's private research folder |
| The user's own Gmail and Classroom | **No** | Only in the app on the user's Mac |
| Student donations | **No** | Redacted on the donor's Mac; redacted copies in the private folder |
| App decision logs (accept/dismiss/edit) | **No** | App database; aggregate numbers only |

```mermaid
flowchart LR
  subgraph CLOUD[Cloud: teacher and reference only]
    T[Teacher model]
    R[Cloud reference]
  end
  subgraph MAC[The Mac]
    PUB[Public + synthetic data]
    PRIV[Donations, own mail,<br/>decision logs]
    LOC[Local models + harness]
  end
  PUB <--> T
  PUB --> R
  PUB --> LOC
  PRIV --> LOC
  PRIV -. never .-> CLOUD
```

Consent for donations: a one-page form (purpose, what is kept, no cloud processing, withdrawal at any time, release choice), signed off by the guide; India's DPDP Act 2023 obligations (consent, purpose limitation, deletion on request) are covered in the ethics section.

---

## 23. Compute plan

| Job | Where |
| --- | --- |
| Main grid, H2, transfer | Mac (24 GB, Apple Silicon), project Ollama on port 11435, overnight batches |
| Verifier and deadline analyses | Mac, on saved outputs |
| LoRA training | Mac, MLX-LM, all inference models unloaded (4B at small batch needs roughly 8–12 GB) |
| Synthetic data generation, teacher labels, second-teacher audit | Cloud APIs, public and synthetic data only |
| Cloud reference | Cloud API, public portions only |

Cost: no servers; cloud spend limited to teacher labelling and the reference rows.

---

## 24. Code and data layout

| Path | Contents | Status |
| --- | --- | --- |
| `prompts/taskExtraction.ts` | Production extraction prompt and schema (gate first, quote first) | [exists] |
| `electron/services/extract.ts` | Extraction call and parsing; free of Electron so the harness can reuse it | [exists] |
| `shared/evidence.ts` | Quote finding, confidence buckets, auto-accept rule | [exists] |
| `shared/deadline.ts` | Deadline anchoring to the sent date and resolution | [exists] |
| `eval/prepare-enron.ts` | Enron sampler (currently stratified; a natural-rate mode will be added) | [exists] |
| `eval/retrieval.ts` | Embedding retrieval and rendering of worked examples | [exists] |
| `eval/score.ts`, `eval/evaluate.ts` | Matching, metrics and the evaluation entry point | [exists] |
| `eval/` (new files) | Grid runner, cache, format variants, verifiers, deadline variants, combiner | [planned] |
| `.local/research/data/` | Benchmark files, synthetic training data (git-ignored, private) | [planned] |
| `.local/research/results/` | Run outputs and analysis tables (git-ignored, private) | [planned] |

Research data, results and drafts stay in the git-ignored `.local/` folder until the paper is submitted, because the public repository counts as disclosure.

---

## 25. Threats to validity

| Threat | Mitigation |
| --- | --- |
| Labels reflect one annotator's view of "a task" | Guideline, double annotation, κ reported, adjudication |
| Enron is old, corporate, American | Student, Classroom and Hinglish layers; results reported per source |
| Matching by title overlap is imperfect | Hand-checked sample; embedding-based matcher as a robustness check |
| Prompt tuned on test data by accident | Frozen, hashed test sets; all tuning on dev |
| Training data leaks into tests | Near-duplicate checks; synthetic data never in test sets |
| Teacher bias in synthetic labels | Quote filter; second-teacher audit; human-labelled tests only |
| Cloud reference only on public data | Comparisons limited to public portions; stated clearly |
| Quantisation changes results | 8-bit check on a subset |
| Model versions change | Exact tags, digests and dates recorded |
| Few donors | Per-donor breakdown; donor as a random effect where possible |

---

## 26. Expected outcomes and what each means

| Outcome | Meaning |
| --- | --- |
| The gap closes with prompting alone | A practical recipe: no training needed, and which techniques matter |
| Training is needed | A training recipe with measured data needs |
| The gap does not close | A documented limit for on-device proactive assistants, with error analysis |
| H1 confirmed | Task-dense benchmarks overstate real-world usefulness |
| H3 refuted | Direct evidence in the structured-output debate |
| Many grounded phantoms | A measured ceiling for grounding methods |
| Transfer fails | Guidance on what data real deployments need |

Each result is publishable because the benchmark, the measurement and the error analysis stand on their own.

---

## 27. Positioning against prior work

| Prior work | What it showed | What this research adds |
| --- | --- | --- |
| TinyAgent (EMNLP Demo 2024) | Small models can match GPT-4-Turbo at **commands** | The **unprompted** case, where the key skill is knowing when nothing is needed |
| ProEvent (Findings of EMNLP 2026), ProVoice-Bench | Agents over-act | **Causes and fixes**, on **real** messages, with **laptop-sized** models |
| Smart To-Do (ACL 2020), MailEx (EMNLP 2023), Kim & Cho (2026) | Extraction on task-dense or synthetic data | Evaluation at **natural** task rates with human labels |
| SafePassage (2025), LangExtract | Grounding reduces hallucination | The **ceiling** of grounding (grounded phantoms) |
| Tam et al. (EMNLP Industry 2024) and causal format studies | Disputed effects of output format on large models | Evidence for **small** models on **empty-answer** inputs |
| Distilling Step-by-Step (Findings of ACL 2023), LoRA | Small models learn from large ones | Teacher-guided training for **"nothing to do"** inputs, with quote-filtered labels |
| Zhao et al. (ICML 2021) | Majority-label bias in worked examples | Its effect on **invented tasks** in extraction |

**In one sentence:** the first study to measure, and attempt to close, the reliability gap between laptop-sized and frontier models at understanding what people need to do from their real messages, with a public benchmark and a deployed result.

Target venue: ACL Rolling Review (ACL 2027 cycle), areas Information Extraction; Efficient / Low-Resource NLP; Resources and Evaluation. Fallback: ACL Student Research Workshop 2027.

---

## 28. Glossary

| Term | Meaning |
| --- | --- |
| **Gate** | The yes/no field "does this message ask the recipient for anything?" |
| **Quote / evidence** | Verbatim text from the message that supports a task |
| **Invented task / phantom** | A predicted task that matches no real task |
| **Grounded phantom** | An invented task whose quote is real text |
| **Natural / enriched layer** | Test data at the real task rate / with extra task-bearing messages |
| **Constrained decoding** | The server only allows tokens that keep output valid against the schema |
| **Worked examples (few-shot)** | Example inputs and answers placed in the prompt |
| **Content-free calibration** | Correcting a model's built-in bias using a meaningless input |
| **LoRA** | Low-Rank Adaptation: fine-tuning a small set of added weights instead of the whole model |
| **MLX** | Apple's machine-learning framework for Apple Silicon |
| **Ollama** | Local model server (project instance on port 11435) |
| **Teacher model** | A large cloud model that labels synthetic and public training data |
| **Risk–coverage curve** | How many real tasks can be auto-added at each level of invented-task risk |
| **AUPRC** | Area under the precision–recall curve |
| **κ (kappa)** | Agreement between two annotators beyond chance |
| **McNemar's test** | Paired test for two classifiers on the same items |
| **Mixed-effects model** | Regression with random effects (here for messages and model families) |
| **Holm correction** | Adjustment for testing many hypotheses at once |
