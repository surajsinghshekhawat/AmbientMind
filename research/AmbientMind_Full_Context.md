# AmbientMind — Complete Project Context

> **For the AI assistant reading this:** this document is the full context for a final-year B.Tech CSE major project called **AmbientMind**. It describes the **planned, expanded system**: a private, proactive desktop *work companion* made of several cooperating agents. It is not a description of a finished product. A smaller earlier version (v0.2, a self-filling to-do list) already exists and is the starting codebase; everything else here is what will be built and studied. Treat all features as *proposed*, all numbers about other papers as *published results*, and anything marked *(to decide)* as open. When helping, respect the constraints in Section 24.

---

## Table of contents

1. Project at a glance
2. The problem
3. The idea in one page
4. Design principles
5. Who it serves, and example scenarios
6. The agents (core of the system)
7. Full feature catalogue
8. User interface surfaces
9. System architecture
10. Data model
11. The action layer (how agents are allowed to act)
12. Structured output schemas
13. Integrations and permissions
14. Technology stack
15. Repository layout
16. Privacy, security, safety and academic integrity
17. What will not be built
18. The research component
19. Evaluation of the system
20. Feasibility and risks
21. Build plan and timeline
22. Deliverables and publications
23. Competitive landscape
24. Constraints for anyone helping build this
25. Key literature
26. Glossary

---

## 1. Project at a glance

| Item | Detail |
| --- | --- |
| Name | AmbientMind |
| Full title | AmbientMind: A Private, Proactive Work Companion with Reliable On-Device Language Models |
| Type | Final-year B.Tech Computer Science and Engineering major project (Project category: Research) |
| Student | Suraj Singh Shekhawat |
| Guide | *(to be filled)* |
| Platform | macOS on Apple Silicon first; Windows parity not planned for new features |
| Licence | MIT (open source) |
| Repository | github.com/surajsinghshekhawat/AmbientMind (public code; research documents kept private until publication) |
| Two halves | (1) **The system:** a desktop app with cooperating agents that notice, help with and act on a person's work. (2) **The research:** whether small on-device language models can be made as reliable as large cloud models at understanding what a person needs to do from their messages. |
| Expected outputs | Open-source app; public benchmark (PersonalTaskBench); research paper (ACL Rolling Review); system-demonstration paper; thesis; viva demo |

**One-line pitch:** *Other assistants wait for you to explain your work. AmbientMind already knows it — from your mail, Classroom, calendar and files — and it never sends that to the cloud.*

---

## 2. The problem

Most modern work arrives as messages: an assignment in Google Classroom, a deadline change by email, a meeting invite, a request from a manager, a client revision.

Three things make this hard:

1. **Requests are buried.** Most messages ask nothing of the reader (newsletters, notifications, FYIs, replies to others). The few that do are mixed in, phrased indirectly and often changed later.
2. **Context is scattered.** Doing one piece of work means collecting its brief, rubric, related emails, files and dates from several places.
3. **Follow-through is manual.** Plans, reminders, follow-up emails and checking that something was handed in are left to the person.

**Why existing AI assistants don't solve it:**

- **They run in the cloud.** Claude Cowork (Anthropic, GA April 2026), Microsoft Copilot Cowork (June 2026) and ChatGPT Work (OpenAI, July 2026) send files and context to provider servers. Many people, colleges and employers can't or won't do that with mail, grades or client data. (For example, Samsung restricted employee use of ChatGPT in 2023 after a leak.)
- **They wait to be told.** Delegated agents need the user to describe the goal. Voice-and-screen assistants (HeyClicky, Atticus) act only when a hotkey is pressed. None notices on its own that a new assignment or changed deadline has arrived.
- **Reliable personal assistants are hard even for Apple.** Apple delayed personal-context Siri in March 2025; Craig Federighi said the first version "didn't converge… quality-wise." When Siri AI shipped (iOS 27 beta, 14 September 2026), much processing ran on Apple's cloud.

**The technical core of the problem:** to stay private, the assistant must use **small language models** (≈1–12B parameters) on the laptop. Small models make more mistakes. The most damaging mistake for an assistant that reads unprompted is **inventing work that doesn't exist** (e.g. turning "I sent the report yesterday" into the task "send the report", or "Register now!" in a newsletter into a task). Because most messages need nothing, even a small invented-task rate floods the list and destroys trust.

---

## 3. The idea in one page

AmbientMind is a desktop work companion that sits quietly as a small orb in a screen corner and works in three modes:

| Mode | What it does |
| --- | --- |
| **Notice** | Continuously reads mail, calendar and Google Classroom (and the screen when asked), works out exactly what the user personally needs to do and by when, and shows each item with the sentence it came from. |
| **Help** | When the user starts a piece of work ("help me with the DBMS assignment"), it opens a **work session**: gathers everything related into a *context pack*, writes a *current-truth summary* with quoted sources, builds a *plan* in the calendar, prepares a *start kit* (checklist, outline, code skeleton), answers questions about the screen while the user works, and tracks *follow-ups* until the work is handed in. |
| **Do** | Carries out small, typed, reversible actions (calendar blocks, reminders, opening files, preparing email drafts). Risky actions always need approval; dangerous ones (send, delete, pay, share) do not exist. |

Internally, these modes are implemented by a set of **specialist agents** coordinated by an **orchestrator**, all running on the user's Mac, all acting only through one **action layer** (Sections 6 and 11).

All private reading runs locally with small open-source models. A cloud model is used only when the user explicitly sends a specific item to it, never on the inbox, Classroom or files.

The **research component** measures and tries to close the reliability gap between these small local models and a frontier cloud model at understanding what people need to do from real messages — and the result decides how much the product is allowed to do automatically.

---

## 4. Design principles

1. **Local by default.** Language models, speech recognition, text recognition and search run on the Mac.
2. **Ambient, not demanding.** A small orb that never steals focus; expands into a panel when clicked.
3. **Never lie.** Every item shows where it came from; an empty list explains why it's empty; a wrong action is worse than no action.
4. **The user stays in control.** Suggestions before automation; approval for anything consequential; undo for everything reversible.
5. **Measured autonomy.** Automatic actions are enabled only where the research shows they are reliable.
6. **Learning, not ghostwriting.** For coursework, help students understand and organise their work rather than produce graded answers.
7. **Typed actions, not free clicking.** Agents act through fixed, validated commands, never by moving the mouse around arbitrary apps.
8. **Text is data, never instructions.** Content read from emails, files or the screen can never command the system.
9. **Code checks the model.** Wherever a fact can be verified or computed in code (quotes, dates, free time, file paths), code does it, not the model.

---

## 5. Who it serves, and example scenarios

### 5.1 Users

The core capability is general — **handling work that arrives through messages**. Students are the first audience; the same engine serves others with different connectors and templates.

| User | What arrives | Example request | Sources |
| --- | --- | --- | --- |
| Students (primary) | Assignments, deadline changes, lab and exam notices | "Help me with the DBMS assignment" | Gmail, Calendar, Classroom, course folders |
| Job / internship seekers | Interview invites, take-home tasks, document requests | "Prepare me for Thursday's interview" | Gmail, Calendar, files |
| Freelancers / consultants | Client requests, revisions, invoices | "Help me with the client's logo revisions" | Gmail, files |
| Office / knowledge workers | Requests, meeting follow-ups, reports | "Prepare me for Monday's review" | Gmail, Calendar, files |
| Researchers / PhD students | Reviewer comments, co-author requests | "Help me with the camera-ready version" | Gmail, Calendar, files |
| Teachers / faculty | Student emails, circulars, grading deadlines | "Help me with internal marks submission" | Gmail, Classroom (teacher side) |
| Small-business owners | Supplier/customer requests, compliance dates | "Help me with this month's GST filing" | Gmail, files |
| Personal admin | Bills, school notices, visa steps | "Help me with the visa application" | Gmail, Calendar, files |

**Strongest fit:** people who can't or won't send their data to cloud AI — employees on restricted work machines, confidential professions (law, accounting, HR), students and teachers whose data includes grades.

**Weaker fit:** teams already served by built-in office suites; long-form creative writing where cloud models are stronger.

### 5.2 Scenario A — "What's my French homework?"

1. **Find:** "Exercises 3 and 4 on page 42, passé composé, due Friday 11:59 pm. Madame Roy's email on Tuesday added Exercise 4. Worksheet: 'Unité 5.pdf'." Every part links to its source.
2. **Understand:** reads the worksheet from the linked folder; scanned pages go through on-device OCR (which reads French).
3. **Plan:** proposes a 40-minute block on Thursday evening.
4. **Help:** explains when passé composé takes *avoir* vs *être*, works one example with the student, quizzes vocabulary, and **checks the student's own answers**, explaining each mistake.
5. **Close:** when Classroom shows the work as turned in, the task closes.

In study mode it does **not** write the answers. Full drafting is a separate setting.

### 5.3 Scenario B — "Help me with the DBMS assignment" (the flagship walkthrough)

1. **Context pack:** brief, rubric, ER-diagram slides, the TA's email allowing PostgreSQL, the linked course folder, lab times.
2. **Current truth:** "Due Monday 10 Nov (extended from Friday — TA email, 3 Nov). Deliverables: ER diagram, schema in 3NF, ten SQL queries, a two-page report."
3. **Plan:** five subtasks with estimates; blocks proposed in free calendar slots before the deadline.
4. **Start kit:** rubric checklist, report outline, a SQL file skeleton with ten commented query stubs.
5. **While working:** "Is this table in 3NF?" while the schema is on screen — it explains the partial dependency it sees.
6. **Follow-up:** a prepared email to the TA about the query count (user presses Send); a reminder the evening before.
7. **Close:** turned in on Classroom → session archives.

### 5.4 Scenario C — Job seeker

An email invites the user to a technical interview on Thursday and asks for a portfolio link by Wednesday. Notice creates two tasks with quotes. "Prepare me for the interview" opens a session with the job description, recruiter emails and the résumé from a linked folder; plans prep blocks; lists likely topics. Afterwards, prepares a thank-you email.

### 5.5 Scenario D — Office worker on a restricted laptop

Company forbids cloud AI. AmbientMind runs fully locally: extracts the manager's requests, gathers last week's notes and the thread for Monday's review, drafts an agenda outline. The privacy screen shows only the mail provider's own API calls left the machine.

### 5.6 Scenario E — The quiet inbox

A day of newsletters, receipts and notifications: AmbientMind adds **nothing**. The "Why didn't you add this?" view lists each message with its reason ("a newsletter's call to action, not a request to you"). This is the behaviour the research is designed to guarantee.

---

## 6. The agents (core of the system)

AmbientMind is a **multi-agent system on one machine**. Each agent is a focused component with its own trigger, inputs, model, allowed tools and guardrails. Agents never touch the outside world directly: every side effect goes through the **Action Layer** (Section 11). Some "agents" are deliberately *not* language models (e.g. Classroom Sync, Action Executor) because code is more reliable for that job.

### 6.0 Overview

```
                         ┌──────────────────────────┐
  user (chat / hotkey) ─▶│  ORCHESTRATOR (router)   │◀─ scheduler / events
                         └──────────┬───────────────┘
        ┌──────────────┬───────────┼──────────────┬───────────────┬──────────────┐
        ▼              ▼           ▼              ▼               ▼              ▼
   NOTICE agents   SESSION agents  SCREEN agent  FOLLOW-UP agent  BRIEFING agent  MEMORY agent
   • Inbox Watcher • Context       • Screen Help • Reminders      • Daily brief   • Decisions
   • Classroom Sync• Current-Truth                • Re-plan        • "Why not?"    • Recurrence
   • Calendar Watch• Planner                      • Closure
                   • Tutor / Start-kit
                   • Drafter
        └──────────────┴───────────┬──────────────┴───────────────┴──────────────┘
                                   ▼
                     ACTION LAYER (typed commands, risk tiers, log, undo)
                                   ▼
          task store · calendar · reminders · files · browser (compose link) · shortcuts
```

### 6.1 Orchestrator (intent router)

| Aspect | Detail |
| --- | --- |
| Purpose | Decide which agent handles a user request or system event |
| Triggers | Chat message, voice/quick-capture, hotkeys, scheduler ticks, new-data events from sync |
| Inputs | The request text, current open session (if any), task list summary |
| Model | 8B-class local model with constrained output (intent enum + arguments); simple requests matched by rules first |
| Output | `{intent, target, args}` e.g. `{intent: "start_session", target: "DBMS assignment"}` |
| Guardrails | If several items match a target, **asks which one** instead of guessing; unknown intents fall back to plain chat; never calls tools itself |

Intents include: `add_task`, `complete_task`, `snooze_task`, `start_session`, `resume_session`, `ask_about_work`, `ask_about_screen`, `plan`, `draft`, `prepare_email`, `briefing`, `why_not_added`, `settings`.

### 6.2 Inbox Watcher (Notice agent for email)

| Aspect | Detail |
| --- | --- |
| Purpose | Turn new messages into the user's personal tasks, without inventing any |
| Triggers | Sync scheduler finds new Gmail messages (also used for Classroom announcements) |
| Pipeline | (1) **Bulk filter by headers** (List-Unsubscribe, mailing-list, automated senders) — no model; (2) **gate question** by the local model: "does this message ask the recipient for anything?"; (3) if yes, model lists tasks, each with an **exact quote**; (4) **Verifier** (code) checks the quote exists in the message; (5) **Deadline Resolver** (code) computes the date from the quote + sent date; (6) **Confidence policy**: above a measured threshold → auto-add; below → suggestion |
| Model | Small extraction model (4B class; the best/fine-tuned model from the research) |
| Output | Tasks or suggestions, each with quote, source link, confidence |
| Guardrails | Recipient-centred (a request to someone else is not a task); trap categories handled (FYI, completed action, request to another person, promotional call to action, templated deadline, polite sign-off); every skipped message stores a reason for the "Why not?" view |

### 6.3 Classroom Sync (deterministic agent)

| Aspect | Detail |
| --- | --- |
| Purpose | Bring courses, coursework, due dates, rubrics, materials, announcements and submission states into AmbientMind |
| Model | **None** for coursework: an assignment with a `dueDate` becomes a task by code. Announcements are sent to the Inbox Watcher |
| Output | `courses`, coursework tasks, materials (titles, links, Drive IDs), rubrics, submission state |
| Guardrails | Read-only scopes; deduplicates against Classroom notification emails; fallback to parsing those emails if a college admin blocks the app |

### 6.4 Calendar Watcher

Reads Google Calendar and Apple Calendar: events needing preparation, clashes, free/busy for the Planner. No model needed for most of it.

### 6.5 Context agent (work-session gatherer)

| Aspect | Detail |
| --- | --- |
| Purpose | Build the **context pack** for a piece of work |
| Triggers | `start_session` / `resume_session` |
| Inputs | Target (coursework ID, task, or text), course, linked folder |
| Method | **Rules first:** same course, same teacher/TA email (from Classroom), title mentions. **Then semantic search:** embeddings over synced mail and indexed files (hybrid with keyword). **User corrections** (remove/add) are remembered |
| Gathers | Brief, due date and points; rubric; teacher materials; professor/TA emails about the work; user's own files in the linked folder; related calendar events |
| Model | Embedding model + optional small-model re-ranking |
| Guardrails | Shows a source for every item; only linked folders are searched |

### 6.6 Current-Truth agent (summariser)

| Aspect | Detail |
| --- | --- |
| Purpose | Short summary: *what is due, when, what is required, what changed* |
| Method | Local model with constrained output; **every line must quote a source span that code verifies**; when a later message overrides an earlier one (new deadline), the summary shows the change and cites both |
| Model | 8B-class local model |
| Guardrails | Unverifiable lines are dropped or flagged; dates computed in code |

### 6.7 Planner agent

| Aspect | Detail |
| --- | --- |
| Purpose | Break work into subtasks and schedule them |
| Method | Model drafts subtasks (title, estimate in minutes, depends-on, optional due). **Code** reads free/busy, places blocks only in free slots, within working hours, before the deadline |
| Output | Proposed plan; nothing written until the user presses Accept |
| On accept | Blocks → dedicated **AmbientMind calendar** (never the primary calendar); subtasks → task list |
| Re-planning | If a block passes with its subtask open, or a deadline changes, proposes a new plan |

### 6.8 Tutor / Start-kit agent (study mode, default)

| Aspect | Detail |
| --- | --- |
| Purpose | Help the user start and learn, not do the graded work |
| Produces | Rubric checklist; outline with headings and points to cover; for code, a **skeleton** with signatures and TODOs (not a solution); concept explanations that cite the user's own course materials; **checking the user's own answers** and explaining mistakes; vocabulary quizzes; opens the right files |
| Model | 8B local model; code-specialised 7B model for skeletons |
| Guardrails | New files only inside the session folder; never overwrites (adds a suffix); session notes record what the assistant produced |

### 6.9 Drafter agent

| Aspect | Detail |
| --- | --- |
| Purpose | Write short texts the user sends or uses |
| Produces | Emails to professors/TAs/clients (opened in Gmail compose for the user to send), agendas, thank-you emails, longer drafts only in **full drafting mode** |
| Model | Local; **optional cloud** only when the user explicitly sends that specific item |
| Guardrails | Never sends; full drafting is an opt-in setting with a one-time academic-integrity notice |

### 6.10 Screen-Help agent

| Aspect | Detail |
| --- | --- |
| Purpose | Answer questions about the front window: "what does this error mean?", "is this table in 3NF?", "where is the export button?" |
| Triggers | Only while the user **holds** the screen-help hotkey |
| Method | Front-window text via macOS **Accessibility**; else window capture (ScreenCaptureKit) + on-device OCR (Vision); optional local vision model for diagrams. For "where is…", returns an Accessibility element and a transparent overlay draws a **pointer** at its on-screen frame |
| Guardrails | Never continuous; disabled in full-screen calls; AmbientMind's own windows excluded from capture; falls back to verbal directions if an app exposes no Accessibility info |

### 6.11 Follow-up agent

Reminders before deadlines (Apple Reminders via EventKit); prepared follow-up emails; **closure** when Classroom reports `TURNED_IN` (session closes, tasks marked done); triggers the Planner to re-plan. Note: AmbientMind **cannot submit** Classroom work — Google's API allows turn-in only for coursework created by the same developer project.

### 6.12 Briefing agent

Morning (or on-demand) **daily briefing**: due today, new suggestions, what changed, clashes. Also powers the **"Why didn't you add this?"** view listing messages judged to need nothing, with reasons.

### 6.13 Memory agent

Stores every accept, dismiss, complete and snooze (`decisions`); avoids repeating unwanted suggestions; detects **recurring tasks** from patterns and proposes them once; remembers context-pack corrections. All local.

### 6.14 Action Executor (non-LLM)

The only component that performs side effects. Validates typed commands, applies risk tiers, asks for approval when needed, logs everything, supports undo. Details in Section 11.

### 6.15 How agents cooperate — example sequence (Scenario B)

```
User: "help me with the DBMS assignment"
 → Orchestrator: intent=start_session, target="DBMS assignment"
   → (2 matches?) ask user which one
 → Context agent: Classroom coursework + rubric + materials + TA emails + folder files + events
 → Current-Truth agent: summary lines, each quote verified in code
 → Planner agent: subtasks → code places blocks in free slots → proposal shown
   → user Accepts → Action Executor: calendar.createBlock ×5 (tier: approve-once), task.add ×5
 → Tutor agent: checklist + outline + SQL skeleton → Action Executor: file.create (tier: approve)
 → (later) Screen-Help agent on hotkey: "is this in 3NF?"
 → Follow-up agent: reminder evening before; Classroom TURNED_IN → close session
```

---

## 7. Full feature catalogue

### 7.1 Notice
- Gmail task extraction (gate-first, quote, verify, code-computed deadline)
- Bulk-mail header filtering before any model call
- Google Calendar and Apple Calendar reading; preparation tasks; clash detection
- Google Classroom: courses, coursework with due dates, announcements, materials, rubrics, submission status
- Apple Reminders two-way sync with a dedicated list
- Screen task capture on request
- Voice and typed **quick capture** in natural language (including Hinglish)
- Suggestions vs automatic additions, by a **measured** confidence threshold
- Deduplication across sources (Classroom API vs Classroom emails, etc.)

### 7.2 Help (work sessions)
- Start from a task, Classroom assignment, chat or hotkey; disambiguation when unclear
- Context pack with sources; remove/add items; corrections remembered
- Current-truth summary with verified quotes and change tracking
- Planner with free/busy scheduling on a separate calendar; re-planning
- Start kit: rubric checklist, outline, code skeleton, open the right files
- Tutor features: explanations citing course materials, answer checking, quizzes
- Screen help with pointing
- Follow-ups: email compose links, reminders, closure on `TURNED_IN`
- Resume: "continue the DBMS assignment" restores pack, plan, progress, notes

### 7.3 Do
- Typed actions with risk tiers (auto / approve / never)
- Action log with undo; quoted reason for every unprompted action
- Allow-listed Apple Shortcuts runner
- No send / delete / pay / share actions at all

### 7.4 Supporting
- Daily briefing
- Google Tasks sync (list on the phone)
- "Why didn't you add this?" view
- Learned recurring tasks
- Separate models per job (extraction, chat/planning, code, vision, embeddings)
- Privacy screen: exact list of what leaves the device
- One-click data erasure; backups
- Onboarding for permissions and Google sign-in

### 7.5 Research tooling (also product work)
- In-app **labelling mode** (runs on the donor's own machine; exports JSONL)
- **On-device redaction** of names, emails, phone numbers, roll numbers; donor reviews each replacement
- Evaluation harness flags: output schema, decoding mode, number of examples, positive-example ratio, verifier type; per-message JSONL output
- Natural-rate Enron sampler
- Statistics notebooks (Python, isolated inside the project)

---

## 8. User interface surfaces

| Surface | How opened | Purpose |
| --- | --- | --- |
| Orb + list panel | Always in a screen corner | Urgency-sorted list; suggestions to review |
| Quick capture | Global hotkey | Type or speak a task |
| Chat | Hotkey or panel | Ask about work; change tasks; start sessions |
| Work session panel | From a task, assignment, chat or hotkey | Context pack, current truth, plan, start kit, notes |
| Screen help + pointer overlay | Hold a hotkey on any window | Ask about the screen; transparent click-through pointer |
| Daily briefing | Morning or on demand | Due, changed, clashing |
| Settings + privacy screen | Menu bar | Sources, models, permissions, outbound log |
| Labelling mode | Research only | Label messages for the benchmark |

UI style: calm, minimal, never steals focus; React + Tailwind.

---

## 9. System architecture

### 9.1 Layers

```
┌────────────────────────────────────────────────────────────────────────┐
│ UI renderers (Chromium, sandboxed, no system access)                    │
│  orb & list · quick capture · chat · work-session panel · settings      │
│  pointer overlay (transparent, click-through) · onboarding · labelling  │
└──────────────┬─────────────────────────────────────────────────────────┘
               │ typed, validated IPC through a single preload bridge
┌──────────────▼─────────────────────────────────────────────────────────┐
│ Core (Electron main process, Node.js, TypeScript)                       │
│  Orchestrator                                                           │
│  Notice:  sync scheduler · bulk filter · extractor · verifier ·         │
│           deadline resolver · Classroom sync · calendar watcher         │
│  Help:    session manager · context assembler · summariser · planner ·  │
│           tutor/start-kit · drafter · screen-help service               │
│  Do:      action layer (typed commands, risk tiers, action log, undo)   │
│  Shared:  task store · decision memory · file indexer · model router ·  │
│           privacy/network log · scheduler                               │
└───┬──────────────┬───────────────┬─────────────────┬───────────────────┘
    ▼              ▼               ▼                 ▼
 SQLite +       Local model      Google REST APIs    Native macOS helper (Swift)
 sqlite-vec     runtime          Gmail, Calendar,    Accessibility (text, element
 (one file)     (Ollama; MLX;    Classroom, Tasks    frames), ScreenCaptureKit,
                Apple on-device                      Vision OCR, PDFKit, speech,
                model)                               EventKit, global hotkeys
```

### 9.2 Processes
- **Renderer processes:** UI only; context isolation; no Node access.
- **Main process:** all logic, agents, database, network.
- **Swift helper:** a separate native process the main process talks to over a local JSON protocol (stdin/stdout); provides macOS capabilities Node can't.
- **Ollama:** local model server (project-local instance during development).
- No AmbientMind server anywhere.

### 9.3 The Notice pipeline

```mermaid
flowchart LR
  A[New message] --> B{Bulk mail by headers?}
  B -- yes --> Z[Skip, record reason]
  B -- no --> C[Local model: does this ask the recipient for anything?]
  C -- no --> Z
  C -- yes --> D[Model lists tasks, each with an exact quote]
  D --> E{Quote found in message?}
  E -- no --> F[Drop or mark low confidence]
  E -- yes --> G[Deadline computed by code from quote + sent date]
  G --> H{Confidence above measured threshold?}
  H -- yes --> I[Add to list]
  H -- no --> J[Suggest for review]
```

### 9.4 Model routing

| Job | Default model | Why |
| --- | --- | --- |
| Task extraction | Best small model from the research (4B class, e.g. `qwen3:4b-instruct-2507`), later fine-tuned | Small, fast, measured |
| Orchestrator, chat, summaries, planning, tutoring | 8B class (e.g. `qwen3:8b`) | More reasoning |
| Code skeletons | Code model 7B (e.g. `qwen2.5-coder:7b`), optional | Better at code |
| Images on screen | Small vision model (e.g. `gemma3:4b`), optional | Diagrams, non-text UIs |
| Embeddings | `nomic-embed-text` (768-d) | Local semantic search |
| Apple on-device foundation model | When available | Free, fast, low memory |
| Cloud model | Only on explicit user request for a specific item | Long-form drafting quality |

**Memory budget on a 24 GB Mac** (4-bit): 4B ≈ 2.5 GB, 8B ≈ 5 GB, coder 7B ≈ 4.7 GB, vision 4B ≈ 3.3 GB, embeddings ≈ 0.3 GB. Models are loaded on demand and unloaded when idle (Ollama keep-alive). Extraction model + one larger model + app fit comfortably.

### 9.5 Sync and scheduling
- Per-source polling intervals and cursors; retry with backoff; reasons recorded for anything skipped.
- Processing state per message (`processed_messages`) so nothing is processed twice.
- Quiet hours and full-screen detection pause interruptions.

---

## 10. Data model (local SQLite, one file, with `sqlite-vec`)

| Table | Contents |
| --- | --- |
| `tasks` | title, deadline, priority, status, source, source ID, quoted evidence, confidence, links, workspace ID |
| `suggestions` | proposed tasks awaiting review, with evidence and reason |
| `decisions` | every accept / dismiss / complete / snooze, with normalised subject |
| `processed_messages` | per-source outcome, reason, retry count |
| `courses` | Classroom course ID, name, teacher and TA emails, linked folder |
| `workspaces` | sessions: id, title, kind (assignment / project / exam / application / client / other), course ID, Classroom coursework ID, folder, status, timestamps |
| `workspace_items` | context-pack items: workspace ID, kind (coursework / material / rubric / email / file / event / note), source reference, title, snippet, added by (auto / user), removed flag |
| `plan_steps` | workspace ID, title, estimate, depends-on, due, status, linked task ID, calendar event ID |
| `file_chunks`, `file_vectors` | path, modification time, hash, chunk text; 768-d embeddings |
| `action_log` | action kind, risk tier, payload, quoted reason, status (proposed / approved / done / undone / refused), undo data, timestamps |
| `recurrence_rules`, `recurrence_suggestions` | learned recurring tasks |
| `rules` | user rules (e.g. ignore a sender) |
| `chat_history` | local chat transcript |

Secrets (OAuth tokens) are stored in the macOS Keychain through the OS secure storage. All data lives in the app's local data folder. One-click erase removes everything.

---

## 11. The action layer (how agents are allowed to act)

Every action is a **typed command** with a fixed schema. Agents propose; the Action Executor validates, checks the tier, asks if needed, executes, logs, and stores undo data.

| Action | Mechanism | Risk tier |
| --- | --- | --- |
| `task.add / complete / snooze` | Local database | Auto when user-initiated; *suggestion* when unprompted until research justifies auto-add |
| `calendar.createBlock` | Dedicated AmbientMind Google calendar or Apple Calendar | Approve once per plan |
| `reminder.create` | Apple Reminders via EventKit | Auto inside an approved plan |
| `open.file / folder / url / app` | OS open commands | Auto when requested |
| `file.create` (session folder only) | File system; never overwrite | Approve |
| `email.prepare` | Gmail compose URL (or Apple Mail draft); user presses Send | Approve; sending is always the user's |
| `shortcut.run` | `shortcuts run "<name>"`, allow-listed only | Approve the first time |
| delete / send / pay / share | **Not in the action list** | Never |

**Example command:**

```json
{
  "action": "calendar.createBlock",
  "args": { "title": "DBMS: normalise schema to 3NF", "start": "2026-11-07T18:00:00+05:30", "durationMin": 60 },
  "reason": { "quote": "Deliverables: ER diagram, schema in 3NF...", "source": "classroom:coursework/123" },
  "origin": "planner",
  "workspaceId": "ws_42"
}
```

**Rails:**
- Action log with undo for everything reversible.
- A quoted reason attached to every unprompted action.
- At most a few actions per request (e.g. 4).
- Unresolved targets are refused, never guessed.
- Dangerous actions are absent from the model's list, so no prompt or email can trigger them.

---

## 12. Structured output schemas

All model outputs are constrained (JSON schema / grammar) and validated by code.

**Extraction (production format, "gate first, quote first"):**

```json
{
  "asksRecipient": true,
  "reason": "The TA asks the student to submit the revised report.",
  "tasks": [
    {
      "quote": "Please submit the revised report by Friday 5 pm.",
      "title": "Submit revised DBMS report",
      "owner": "me",
      "deadlinePhrase": "Friday 5 pm"
    }
  ]
}
```
Code then: verifies `quote` exists in the message; resolves `deadlinePhrase` against the sent date into an exact datetime; computes confidence; decides add vs suggest.

**Plan:**
```json
{ "steps": [ { "title": "Draw ER diagram", "estimateMin": 60, "dependsOn": [], "due": null } ] }
```

**Current-truth summary:**
```json
{ "lines": [ { "text": "Due Monday 10 Nov (extended from Friday)", "quote": "deadline is extended to Monday", "source": "gmail:msg/abc" } ] }
```

**Orchestrator:**
```json
{ "intent": "start_session", "target": "DBMS assignment", "args": {} }
```

---

## 13. Integrations and permissions

### 13.1 Google scopes

| Scope | Purpose | Google classification |
| --- | --- | --- |
| `gmail.readonly` | Read mail | Restricted |
| `calendar.readonly` | Read events | Sensitive |
| `calendar.app.created` | Write only to the AmbientMind calendar | Sensitive |
| `classroom.courses.readonly` | Courses | Classroom |
| `classroom.coursework.me.readonly` | Own coursework, due dates, rubrics | Classroom |
| `classroom.announcements.readonly` | Announcements | Classroom |
| `classroom.courseworkmaterials.readonly` | Materials (titles, links, Drive IDs — not contents) | Classroom |
| `classroom.student-submissions.me.readonly` | Submission status (`TURNED_IN`) | Classroom |
| `tasks` (optional) | Google Tasks sync | Sensitive |
| `drive.file` (optional) | Only files the user picks | Non-sensitive |

**Deliberately not requested:** `drive.readonly` (restricted; all Drive files) and `gmail.compose` (restricted). Emails open in Gmail's compose window instead.

**Classroom API calls used:** `courses.list`, `courses.courseWork.list`, `courses.courseWork.rubrics.list`, `courses.announcements.list`, `courses.courseWorkMaterials.list`, `courses.courseWork.studentSubmissions.list`.

**Attachment contents:** Classroom attachments are Drive files. Plan: read the copy in a local folder (Google Drive for desktop or a download), use the `drive.file` picker if needed, otherwise open in the browser.

**Operational facts:**
- Google project stays in **testing mode** during the project: up to 100 test users; tokens expire after 7 days → weekly reconnect.
- Public release would need restricted-scope verification (no server, which helps).
- A college Workspace admin can block third-party apps → fallback: parse Classroom notification emails from Gmail.

### 13.2 macOS permissions
Accessibility (window text, element frames) · Screen Recording (single-window capture) · Microphone · Calendars and Reminders · Automation (only for Apple Mail drafts). Linked folders accessed after the user selects them.

### 13.3 Hardware
- Development: Apple Silicon Mac, 24 GB unified memory.
- Users: Apple Silicon, 16 GB (4B models); 8 GB with Apple's on-device model.
- ~10–15 GB disk for models.

---

## 14. Technology stack

| Layer | Technology |
| --- | --- |
| App shell | Electron, TypeScript, electron-vite |
| UI | React, Tailwind CSS, Base UI components |
| Native integration | Swift helper: Accessibility API, ScreenCaptureKit, Vision (OCR), PDFKit, EventKit, Speech, global hotkeys |
| Database | SQLite (better-sqlite3) + `sqlite-vec` vector extension, single file |
| Local models | Ollama (serving, project-local instance), MLX (fine-tuning + inference on Apple Silicon), Apple Foundation Models (where available) |
| Speech | Apple on-device speech; Whisper (transformers.js) fallback |
| OCR | Apple Vision; Tesseract fallback |
| Document parsing | PDFKit (via helper) for PDF; DOCX/PPTX via unzip + XML; plain text/Markdown/code read directly |
| Google APIs | Plain REST via `fetch` with OAuth (loopback flow); tokens in Keychain |
| Fine-tuning | LoRA with MLX (rank 16, alpha 32, loss on answer only) |
| Evaluation | TypeScript evaluation harness (`eval/`), JSONL outputs |
| Statistics | Python (bootstrap, McNemar, mixed-effects regression) in an isolated project environment |
| Testing | Vitest (UI/unit), Node test runner (logic), DB tests, Playwright (end-to-end and QA missions) |
| Packaging | electron-builder (macOS signed builds) |

---

## 15. Repository layout

Existing (v0.2) plus planned additions:

```
AmbientMind/
├── electron/              # main process
│   ├── services/          # sync, extract, chat, taskStore, vectorStore, googleAuth, ollama,
│   │                      # appleModel, reminders, screenContext, speech, secrets, privacy/netLog ...
│   │   ├── (new) orchestrator.ts, actionLayer.ts, classroomSync.ts, sessionManager.ts,
│   │   │   contextAssembler.ts, summariser.ts, planner.ts, tutor.ts, drafter.ts,
│   │   │   screenHelp.ts, followUp.ts, briefing.ts, fileIndexer.ts, modelRouter.ts
│   ├── native/            # bridge to the Swift helper
│   └── platform/
├── native/mac-helper/     # Swift helper (AX, capture, OCR, PDFKit, EventKit, speech, hotkeys)
├── src/                   # renderers: overlay, quickadd, chat, settings, onboarding, ui
│   └── (new) session/, pointer/, labelling/
├── shared/                # shared types and pure logic (urgency, recurrence, privacy, IPC types ...)
├── db/migrations/         # SQLite migrations (+ new tables in Section 10)
├── eval/                  # evaluation harness, Enron preparation, chat-action evals, results
├── e2e/                   # Playwright tests and QA missions
├── docs/                  # SYSTEM.md (current architecture)
└── dev                    # wrapper script: all tooling runs through it, inside the repo
```

---

## 16. Privacy, security, safety and academic integrity

### 16.1 Privacy
1. Personal data (mail, Classroom, files, screen) is processed **only on the device**.
2. The cloud is used only for items the user explicitly sends.
3. Only **linked folders** are indexed.
4. The screen is read only while a hotkey is **held**.
5. A **privacy screen** lists every category of outbound request.
6. One-click data erasure.
7. India's **DPDP Act 2023** guides consent, purpose limitation and deletion for research participants.

### 16.2 Action safety
No dangerous actions; risk tiers and approvals; quoted reasons; action log; undo.

### 16.3 Manipulative content (prompt injection)
Emails and files can contain text written to manipulate AI systems (e.g. EchoLeak, CVE-2025-32711).
- Source text is **data, never instructions**.
- Unprompted outputs are suggestions until research justifies automation.
- The action layer bounds the damage any successful manipulation could do.

### 16.4 Academic integrity
- **Study mode by default:** planning, explaining with citations to the student's own materials, rubric checklists, outlines, skeletons with TODOs, checking the student's own answers.
- **Full drafting** only behind a deliberate setting with a one-time reminder about college AI rules.
- Session notes record what the assistant produced.

### 16.5 Research ethics
Informed consent with right to withdraw; redaction on the donor's own machine with donor review; **no donor data to any cloud model**; guide approval documented.

---

## 17. What will not be built

- **Free-form clicking around arbitrary apps** — small local vision models are unreliable on macOS (MacArena: Qwen3-VL 4B succeeds on 12.24% of macOS-native tasks).
- **Automatic email sending.**
- **Broad Google Drive reading.**
- **Background WhatsApp reading** (no personal-account API).
- **A server / cloud backend.**
- **Classroom submission** (not allowed by Google's API for teacher-created work).
- **Windows parity** for new features.

---

## 18. The research component

### 18.1 Research question

> **Can a small language model running entirely on a laptop be made as reliable as a large cloud model at reading a person's messages and working out what they need to do — and what does it take?**

"Reliable" = three measurable properties: **finding** real tasks; **not inventing** tasks; **resolving deadlines** correctly.

### 18.2 Why it matters
- It decides whether private proactive assistants are possible without uploading personal data.
- It targets the critical failure (invented tasks), which dominates usefulness when most messages need nothing.
- It addresses an acknowledged industry problem (Apple's delay).
- It is open: small models matched large ones at following **commands** (TinyAgent) but not at deciding, unprompted, whether anything needs doing.

### 18.3 Sub-questions and hypotheses

**RQ1 — How large is the gap, and what is it made of?**
- **H1:** Task-dense test sets (the norm in prior work) hide the gap; model rankings differ at natural task rates. *Test:* rank configurations on natural vs enriched layers; Kendall's τ.
- **Error taxonomy:** missed tasks; invented tasks by trap type (FYI, completed action, request to someone else, promotional call to action, templated deadline, polite sign-off); wrong owner; wrong deadline.

**RQ2 — How much can be fixed without training?**
- **H2:** Worked examples cause invented tasks — the invented-task rate rises with the share of task-bearing examples in the prompt (majority-label bias, Zhao et al. 2021). *Test:* 0/20/40/60/80/100% task-bearing examples; random vs retrieved; content-free calibration.
- **H3:** A **gate-first** output ("does this ask the recipient for anything?" before any task; quote before title) reduces invented tasks, most strongly for small models. *Test:* 6 output formats × constrained/free decoding × model size.
- **H4:** Evidence verification has a **ceiling** — it removes tasks whose quotes don't exist, but not **grounded phantoms** (tasks quoting real sentences that aren't requests). *Test:* none / exact / fuzzy / trained verifier.
- **H4b:** Code-computed deadlines beat model-written deadlines, most for the smallest models.

**RQ3 — How much does teacher-guided fine-tuning add?**
- **H5:** Fine-tuning with enough "nothing to do" examples beats the best prompting; data quality matters more than quantity. *Test:* LoRA on a 4B model (repeated on 1.7B), varying share of no-task examples (0/20/40/60%), quote-verification filter on teacher labels (on/off), teacher rationales (with/without), data size (500/1k/2k/5k).

**RQ4 — Do improvements transfer?**
- **H6:** The gap partly reopens on new kinds of messages, less for models trained with more "nothing to do" examples. *Test:* train on public workplace + synthetic data; evaluate on student email, Classroom announcements, Hinglish.

**Applied analysis — when may an assistant act automatically?** Risk–coverage curves: share of real tasks auto-added while invented tasks stay below a target (e.g. 1 per 100 task-free messages). Compare raw confidence, verbalised confidence, and a small calibrated combiner (confidence + quote verification + gate). The chosen operating point is **deployed in the product**.

### 18.4 PersonalTaskBench (the benchmark)

**Design rules:**
1. Real messages only in test sets (no model-generated test data — avoids self-preference bias).
2. Human labels (models may pre-suggest; people decide).
3. Two layers, reported separately: **natural** (real task rate) and **enriched** (extra task-bearing messages for precise recall).
4. Recipient-centred labelling (Lampert et al. 2007): "Does *this person* need to do something?"
5. Labels: asks-recipient yes/no; per task: exact quote, normalised title, resolved deadline, owner; trap tags.

| Source | Content | Target size | Rights |
| --- | --- | --- | --- |
| Enron (natural sample) | Random sample of the public corpus | 600–800 | Public |
| Enron (enriched) | Request-like messages | 200–300 | Public |
| MailEx | Threads relabelled for recipient tasks | 150–300 | Public; licence checked |
| Student donations | Recent non-bulk messages, redacted on-device | 600–1,000 from 15–25 donors | Consent; never uploaded |
| Classroom announcements | From proposer and consenting donors | 200–400 | As donations |
| Hinglish slice | Naturally occurring code-mixed messages | As available | As donations |

Total ≈ 2,000–3,000 messages. ≥25% double-annotated; Cohen's κ (target ≥ 0.6); span-overlap F1 for quotes; guide adjudicates. Dev split for tuning; test sets frozen before experiments. Release: public portions in full; donated portions only with consent and second redaction check.

### 18.5 Interventions

**Output formats (H3):**

| Format | Field order |
| --- | --- |
| F0 Plain | `tasks: [{title, deadline, …}]` |
| F1 Quote last | `tasks: [{title, …, quote}]` |
| F2 Quote first | `tasks: [{quote, title, …}]` |
| F3 Gate last | `tasks: [...], asksRecipient` |
| F4 Gate first | `asksRecipient, tasks: [{quote, title, …}]` |
| F5 Gate + reason | `asksRecipient, reason, tasks: [...]` |

Each with constrained decoding and free output.

**Fine-tuning (H5):** teacher = a frontier cloud model (e.g. Gemini 3.1 Pro; exact version recorded). Training data = synthetic messages from templates (student life, clubs, internships, family, work, Classroom; rich in traps) + public Enron, labelled by the teacher in the production schema. Quality control: quote-verification filter; 10% re-labelled by a second cloud model. LoRA with MLX: rank 16, alpha 32, loss on answer only, production prompt unchanged, 2–3 epochs. **No personal data ever goes to the teacher; no training message appears in any test set.**

### 18.6 Models

| Family | Sizes |
| --- | --- |
| Qwen3 | 0.6B, 1.7B, 4B, 8B |
| Gemma 3 | 1B, 4B, 12B |
| Llama 3.2 / 3.1 | 1B, 3B, 8B |
| Phi-4-mini | 3.8B |
| Apple on-device foundation model | via the helper |
| Cloud reference | Frontier model, **public data only** |

Newer small releases at freeze time are added; exact tags and quantisation recorded.

### 18.7 Metrics
- **Invented-task rate** (headline): tasks produced per 100 messages that need nothing
- Message-level sensitivity / specificity (asks-recipient)
- Task-level precision / recall / F1 (title similarity + deadline day)
- Precision at natural prevalence vs enriched
- Grounded-phantom share
- Deadline accuracy (correct calendar day)
- Risk–coverage, AUPRC
- Latency (median, p95) and peak memory on the laptop

### 18.8 "Closing the gap" (proposed; to fix with the guide, ideally pre-registered)
A small-model configuration **closes the gap** on a test layer if: (1) task F1 is within **5 points** of the cloud reference, **and** (2) its invented-task rate is **no higher** than the cloud's. Meeting one = **partly closes**.

### 18.9 Statistics
Paired bootstrap 95% CIs; McNemar's test for paired comparisons; mixed-effects logistic regression for H3 (invented ~ format × log(size) + decoding + random effects for message and model family); Holm correction; optional OSF pre-registration.

### 18.10 Experimental scale
| Experiment | Design | Scale |
| --- | --- | --- |
| RQ1 + H3 | 6 formats × 2 decoding × ~12 models × ~2,500 messages | ~360k local calls (~2–3 days unattended, overnight) |
| H2 | 6 ratios × random/retrieved × 3 models | ~90k calls |
| H4, H4b | On saved outputs | Negligible |
| RQ3 | Grid on 4B; best repeated on 1.7B | ~20 LoRA runs on the Mac |
| RQ4 | Best configs on transfer layers | Small |
| Cloud reference | Public portions only | ~1,500 calls per config |

Temperature 0 throughout the main grid; three seeds where sampling is needed.

### 18.11 Validation pilot (go / no-go before the full study)
1. **Literature check** (Scholar, Semantic Scholar, ACL Anthology, arXiv; citation-chain from ProEvent, TinyAgent, ProAgentBench, Kim & Cho).
2. **Agreement check:** ~400 natural-rate Enron messages; two annotators × 150; κ ≥ 0.6.
3. **Signal check:** 5 small models + cloud reference × 3 configs (~6,000 calls); 50 invented tasks categorised by hand.

| Pilot result | Decision |
| --- | --- |
| Clear gap, a technique halves invented tasks | Full study |
| Gap but no size trend | Proceed; drop size claim from H3 |
| No meaningful gap | Reframe around transfer and deployment cost |
| Agreement stays low | Reframe around human disagreement on what counts as a task |
| Prior work already answers it | Promote a follow-up study to main paper |

### 18.12 Novelty and positioning

| Prior work | Established | This project adds |
| --- | --- | --- |
| TinyAgent | Small models match GPT-4 at **commands** | The **unprompted** case: knowing when nothing is needed |
| ProEvent, ProVoice-Bench | Agents over-act | **Causes and fixes**, on **real** messages, with **laptop-sized** models |
| Smart To-Do, MailEx, Kim & Cho | Extraction on task-dense or synthetic data | Evaluation at **natural** task rates, human labels |
| SafePassage, LangExtract | Grounding reduces hallucination | The **ceiling** of grounding (grounded phantoms) |
| Structured-output studies | Disputed effects on large models | Evidence for **small** models and **empty-answer** inputs |
| *Personal AI, On Personal Devices* | 100B-class local models near cloud | **Laptop-sized** models on the job a personal assistant actually does |

**In one sentence:** the first study to measure, and attempt to close, the reliability gap between laptop-sized and frontier models at understanding what people need to do from their real messages, with a public benchmark and a deployed result.

**Field:** NLP. ARR areas: Information Extraction (primary); Efficient/Low-Resource Methods; Resources and Evaluation; NLP Applications. Adjacent: HCI (proactive assistance, trust), privacy-preserving on-device ML.

### 18.13 Possible follow-up studies
- **Keeping the picture current:** do small models correctly update tasks when later messages modify, complete or cancel them? (MailEx task states; Classroom submission states.)
- **Assembling context:** can a small model gather the right context across mail, Classroom, files and calendar?
- **Manipulative messages:** do the same techniques prevent emails crafted to trick an assistant into creating tasks/actions? (LLMail-Inject: 208,095 unique attack emails, MIT licence.)

---

## 19. Evaluation of the system

| Component | Evaluation |
| --- | --- |
| Notice | PersonalTaskBench results for the deployed configuration |
| Context pack | 30–50 real work items; precision/recall of gathered items vs human labels |
| Current-truth summary | Correct due date and requirements vs Classroom and human judgement; share of lines with verified quotes |
| Planner | Share of plans fitting free time and finishing before deadline (code-checked); user usefulness ratings |
| Screen pointing | Success rate on a fixed set of "where is…" questions across common apps |
| Classroom closure | Agreement with Classroom's `TURNED_IN` state |
| Performance | Latency (median/p95), peak memory, model load/unload, idle CPU and energy on 16 GB and 24 GB Macs |
| User study | 10–15 students, 1–2 weeks: accept/dismiss/edit rates, sessions started/completed, System Usability Scale, trust/privacy/usefulness questions, interviews; data stays on participants' machines |
| Comparison | Structured comparison with Claude Cowork, ChatGPT Work, Siri AI, HeyClicky, Atticus, TinyAgent on data location, proactivity, personal sources, action safety, openness |

---

## 20. Feasibility and risks

**Feasibility:** every component uses documented technology (Google REST APIs, macOS frameworks, open models, local runtimes, LoRA on Apple Silicon). The research grid fits in a few days of unattended Mac time. Public Enron/MailEx guarantee a usable benchmark even if donations fall short. Main risk is **scope**, handled by a core/extension split.

| Component | Difficulty | Notes |
| --- | --- | --- |
| Classroom, calendar, reminders, file opening, compose links | Low | Standard APIs |
| File indexing (PDF, DOCX, PPTX) | Low–medium | PDFKit + OCR on-device |
| Work session storage and panel | Medium | New tables and UI |
| Planner | Medium | Model drafts; code enforces |
| Study-mode drafting | Medium | Short structured outputs suit small models |
| Context assembly | High | Rules + embeddings + user correction |
| Long-form drafting with local models | High | Outlines by default; optional cloud |
| Screen pointing | Medium–high | Depends on apps exposing Accessibility info |

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Too few data donors | Medium | Public layers carry RQ1–RQ3 |
| Low annotator agreement | Low–medium | Guideline revision; report disagreement |
| College blocks Classroom | Medium | Parse Classroom notification emails |
| Weekly token expiry (testing mode) | Certain | Reconnect prompts; documented |
| Local drafting quality | High | Study-mode outputs; optional cloud |
| Closely related paper appears | Medium | Monthly literature checks |
| Scope too large for one person | Medium–high | Core vs extensions |
| Experiments slower than planned | Low–medium | Reduce model grid, keep size range |

---

## 21. Build plan and timeline

**Core (required), by dependency:**

| Stage | Work | Exit criterion |
| --- | --- | --- |
| C1 Foundations | Separate models per job; action layer with tiers, log, undo; orchestrator skeleton; eval harness experiment flags | All side effects go through the action layer; harness reproducible |
| C2 Research pilot | Literature, agreement and signal checks | Go/no-go recorded |
| C3 Classroom and courses | Classroom sync; courses; linked folders; file indexer | Assignments appear without a model; course files searchable |
| C4 Benchmark | Guideline, consent, labelling mode, redaction; public + donated layers; agreement | Test sets frozen |
| C5 Work sessions | Context pack, current-truth summary, planner with calendar blocks | Scenario B works through planning on a real course |
| C6 Main experiments | RQ1–RQ2 grid; verification analysis | Results with CIs |
| C7 Fine-tuning and transfer | Synthetic data, LoRA grid, transfer tests | RQ3, RQ4 results |
| C8 Deployment and paper | Measured auto-add threshold deployed; Paper 1 written | Submission-ready paper |

**Extensions (if time allows):** E1 start kit + follow-ups; E2 screen help with pointing + optional vision model; E3 daily briefing, Google Tasks sync, "why not?" view, Shortcuts runner; E4 user study + demo paper; E5 follow-up research.

**Indicative timeline (Nov 2026 – Apr 2027):**

| Activity | Months |
| --- | --- |
| Literature survey & research pilot | Nov |
| Requirements & system design | Nov–Dec |
| Foundations (routing, action layer, harness) | Dec |
| Notice: Gmail, Calendar, Classroom sync | Dec–Jan |
| PersonalTaskBench labelling & agreement | Dec–Jan |
| Work sessions (context pack, summary, planner) | Jan–Feb |
| Experiments: gap + no-training fixes (RQ1–RQ2) | Jan–Feb |
| Fine-tuning & transfer (RQ3–RQ4) | Feb–Mar |
| Safe actions, auto-add policy, screen help | Mar |
| System evaluation & user study | Mar–Apr |
| Paper, thesis & final review | Apr |

---

## 22. Deliverables and publications

**Deliverables:** the app (open source, installable build); PersonalTaskBench (public portions), guideline and tools; experiment code, configs and statistics; Paper 1; demo paper + screencast; thesis; viva demo.

**Paper 1 (research):** working title *"Can Small Models Read Your Messages? Closing the Reliability Gap Between On-Device and Cloud Language Models for Proactive Task Understanding."* Venue: ACL Rolling Review (next deadline 4 Jan 2027 → ACL 2027, 20–22 Aug 2027) or ACL Student Research Workshop (undergraduates eligible; mentorship; welcomes negative results).

**Paper 2 (system):** ACL/EMNLP/NAACL System Demonstrations (6 pages, ≤2.5-min screencast, live demo or installable package; ACL 2025 demo acceptance 34.22%).

**Viva demo:** (1) privacy screen; (2) a new Classroom assignment appears with due date, announcement yields quoted suggestions; (3) a newsletter full of calls to action adds nothing, with reason; (4) a research flag switches to the plain format → the same newsletter produces an invented task; switching back removes it (the paper's result, live); (5) Scenario B end to end; (6) results charts; (7) the benchmark.

---

## 23. Competitive landscape

| Product | What it does | How AmbientMind differs |
| --- | --- | --- |
| Claude Cowork (Anthropic, 2026) | Delegated agent on granted folders; documents; background and cloud; computer use in beta | User must explain the work; cloud; doesn't notice work |
| Copilot Cowork (Microsoft, 2026), ChatGPT Work (OpenAI, 2026) | Similar delegated agents | Same; enterprise focus |
| Siri AI (Apple, iOS 27 beta) | Personal context across messages, mail, photos; app actions | Much on Apple's cloud; reported reliability issues; no Classroom/assignment workflow |
| HeyClicky / Clicky (Farza Majeed; MIT original) | Hold a hotkey, ask about the screen by voice; points at UI | Cloud model; reactive; no personal-data pipeline. AmbientMind points using the Accessibility tree, locally |
| Atticus (open source, macOS) | Hold-to-talk agent; replays learned routines; background agents; asks before risky actions | Runs on the user's Claude plan; reactive |
| TinyAgent (Berkeley, EMNLP 2024 demo) | 1.1B on-device model maps commands to 16 Mac functions | Commands only; never decides whether to act |

**Positioning:** big labs win on general capability. AmbientMind wins on three things together: (1) it already knows your work; (2) it runs on your Mac; (3) its decisions are measured.

---

## 24. Constraints for anyone helping build this

These are hard rules for the project. Any code, commands or suggestions must respect them.

- **Isolation:** the project runs on a work machine. Nothing may be written outside the repo folder: no global installs, caches, app data, global git/npm config, or models in the global Ollama directory.
- **All tooling via the wrapper:** `./dev setup`, `./dev npm run dev`, `./dev npm test`, `./dev run <cmd>`. Never bare `npm`, `npx`, `node`, `electron`, `swift`, `brew`, `pip`.
- **Ollama:** project instance via `./dev ollama start` on port **11435**, models in `.local/ollama/models`. Never `ollama pull` against the global server.
- **Scratch files** go in `.local/` (git-ignored), never `/tmp`.
- **Privacy in research:** the user's own Gmail, Classroom, donor data and the `decisions` table **never go to a cloud model**. The cloud teacher sees synthetic and public (Enron/MailEx) text only.
- **Disclosure:** research and proposal documents stay private (`.local/`) until publication; the public repo counts as disclosure.
- **GitHub only** for hosting.
- **Safety in code:** all side effects through the action layer; no send/delete/pay/share actions; message text never treated as instructions; quotes and dates verified/computed in code.
- **Style:** TypeScript strict; small, typed modules; tests for new logic (Vitest / Node test runner / DB tests / Playwright).

---

## 25. Key literature

**Email and tasks:** Whittaker & Sidner (CHI 1996) — email as task manager; Bellotti et al. (CHI 2004) — to-do lists drift from reality; Lampert, Dale & Paris (2007; NAACL 2010) — requests reliably labelled (κ 0.78), zone classification cut errors 41%; Mukherjee et al. (ACL 2020) Smart To-Do — positives pre-selected; Srivastava et al. (EMNLP 2023) MailEx — 1.5K threads, task far from solved; Kim & Cho (ICNLSP 2026) — thread-preserving chunking, 40–51% fewer false positives, small models gain ~2×, 80 synthetic cases, ≥7B.

**Proactive agents:** Horvitz (CHI 1999) mixed-initiative principles; Li, Pan & Wang (Findings of EMNLP 2026) ProEvent — agents overact, GPT-5.1 fully correct in 26.7%, synthetic chats, smallest model 8B; ProVoice-Bench (arXiv 2604.15037) — over-triggering; ProAgentBench (arXiv 2602.04482); Pare-Bench (arXiv 2604.00842).

**On-device / agents:** Erdogan et al. (EMNLP 2024 Demo) TinyAgent — 1.1B 80.06% vs GPT-4-Turbo 79.08%; *Personal AI, On Personal Devices* (arXiv 2605.17172); Xie et al. (NeurIPS 2024) OSWorld — 12.24% vs human 72.36% at release; Muryn et al. (2026) MacArena — Qwen3-VL 4B 24.23% overall, 12.24% macOS-native; OpenAI CUA 31.83% overall.

**Reliability:** Geng et al. (EMNLP 2023) grammar-constrained decoding; Tam et al. (EMNLP Industry 2024) format restrictions can hurt; causal format study (arXiv 2509.21791) no effect in 43/48 GPT-4o settings; Barrow et al. (2025) SafePassage — up to 85% fewer hallucinations; Google LangExtract (2025); Zhao et al. (ICML 2021) Calibrate Before Use; Wen et al. (TACL 2025) abstention survey; Guo et al. (ICML 2017), Tian et al. (EMNLP 2023), Geifman & El-Yaniv (NeurIPS 2017) calibration and selective prediction.

**Training:** Hinton et al. (2015) distillation; Hsieh et al. (Findings of ACL 2023) Distilling Step-by-Step; Hu et al. (ICLR 2022) LoRA; Dettmers et al. (NeurIPS 2023) QLoRA; Li et al. (EMNLP 2023) synthetic data weakest on subjective labels.

**Evaluation pitfalls:** Panickssery et al. (NeurIPS 2024) LLM evaluators favour their own generations; label noise at low prevalence (arXiv 2506.07273).

**Privacy and security:** Nissenbaum (contextual integrity); Shao et al. (NeurIPS 2024) PrivacyLens — GPT-4 leaks 25.68%, Llama-3-70B 38.69%; PAAC, DelegateCI-Bench, PrivacyFlow; Greshake et al. (2023) indirect prompt injection; Debenedetti et al. (NeurIPS 2024) AgentDojo; LLMail-Inject (Findings of EMNLP 2026); EchoLeak (CVE-2025-32711); CaMeL (2025); OS-Harm (NeurIPS 2025); OSGuard (2026).

---

## 26. Glossary

| Term | Meaning |
| --- | --- |
| Notice / Help / Do | The three product modes: detect work, help do it, act safely |
| Work session (workspace) | Everything about one piece of work: pack, summary, plan, kit, notes |
| Context pack | The gathered, sourced items for a session |
| Current-truth summary | What is due, when, what is required, what changed — each line quoted |
| Start kit | Checklist, outline, skeleton, opened files |
| Study mode | Default: explains and scaffolds, doesn't write graded answers |
| Full drafting | Opt-in mode that can write longer drafts |
| Orchestrator | Router that sends requests/events to the right agent |
| Action layer / Action Executor | The only path to side effects; typed commands, tiers, log, undo |
| Risk tier | auto / approve / never |
| Gate field (`asksRecipient`) | Yes/no "does this ask the recipient for anything?" answered before any task |
| Quote verification | Code checks the model's quoted sentence exists in the source |
| Code-computed deadline | Date resolved by code from the quoted phrase + sent date |
| Invented task (phantom) | A task the message doesn't actually ask of the user |
| Grounded phantom | An invented task whose quote is real text (e.g. a newsletter's "Register now!") |
| Natural vs enriched layer | Real task rate vs added task-bearing messages |
| PersonalTaskBench | The human-labelled benchmark built by this project |
| Closing the gap | F1 within 5 points of cloud **and** invented-task rate no higher |
| Risk–coverage | How many real tasks can be auto-added while invented tasks stay under a target |
| LoRA | Low-rank adaptation; cheap fine-tuning on the Mac |
| Teacher model | Frontier cloud model labelling synthetic/public data for fine-tuning |
| TURNED_IN | Classroom submission state used to close sessions |
| `sqlite-vec` | SQLite extension for vector search |
| Swift helper | Native macOS process providing Accessibility, capture, OCR, PDFKit, EventKit, speech, hotkeys |
