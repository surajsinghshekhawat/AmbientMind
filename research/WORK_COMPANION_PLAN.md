# AmbientMind — Work Companion: Product and Research Document

**Author:** Suraj Singh Shekhawat (with the project guide)
**Version:** 1.0, 5 November 2026
**Status:** working document. Keep it in `.local/` — not in `docs/` and not pushed — until the paper is submitted and the patent question is settled. Anything pushed to the public repo counts as public disclosure.
**Relationship to other files:** this supersedes the product parts of `RESEARCH_PLAN.md` (v2). That file stays as the detailed reference for the benchmark, statistics and venues; this one is the master plan.

Facts here were checked on 5 November 2026 against official documentation (Google for Developers, Apple, Anthropic and OpenAI help pages), the ACL Anthology, NeurIPS proceedings and arXiv. Numbers about AmbientMind come from `docs/SYSTEM.md`. Where something is an estimate or a design choice rather than a fact, it says so.

---

## Contents

**Part A — The product**
- A1. Summary
- A2. What exists today
- A3. The new idea: from to-do reader to work companion
- A4. Walkthrough: "help me with the DBMS assignment"
- A5. Feature catalogue
- A6. Architecture
- A7. Requirements: permissions, models, hardware, libraries, people
- A8. Safety, privacy and academic integrity
- A9. What is hard, and what we will not build
- A10. Build order
- A11. How it compares to existing products

**Part B — The research**
- B1. The research question in one sentence
- B2. Why it matters
- B3. What has already been done
- B4. What has not been done (the gap)
- B5. Why this is new and different
- B6. Research questions and hypotheses
- B7. The benchmark
- B8. Methods: the techniques being tested
- B9. Models and compute
- B10. Metrics, statistics, and what "closing the gap" means
- B11. Experiment plan and budget
- B12. What each result would mean
- B13. Where this research sits: field, venues, thesis
- B14. Validation pilot (go / no-go)
- B15. Data, privacy and ethics
- B16. Risks and fallbacks
- B17. Contributions
- B18. Optional follow-up papers
- B19. Sources

---

# PART A — THE PRODUCT

## A1. Summary

AmbientMind today is a to-do list that fills itself in: a local AI reads your Gmail and Google Calendar and keeps what you need to do in a small orb on your screen. The new version becomes a **work companion**. It still notices what you need to do, but it also helps you *do* it: gather everything related to one piece of work, plan it, start it, answer questions while you work, and handle follow-ups.

Its private reading runs on your Mac. A cloud model is used only when you allow it, and never on your inbox.

**One-line pitch:** *Other assistants wait for you to explain your work. AmbientMind already knows it — from your mail, Classroom, calendar and files — and it never sends that to the cloud.*

## A2. What exists today

All of this is built and documented in `docs/SYSTEM.md`.

| Area | What works today | Where |
| --- | --- | --- |
| Gmail reading | A local model extracts only the tasks *you* personally have to do; bulk mail is filtered by headers first | SYSTEM.md §6.1 |
| Reliability rails | Constrained JSON output; the model first answers "does this ask the user for anything?"; it must quote the sentence; code checks the quote and computes the deadline from it | §3.2, §3.2a |
| Google Calendar | Read events; write only to a separate "AmbientMind" calendar | §6.2, §6.3 |
| Apple Calendar and Reminders | Read Calendar; two-way sync with a Reminders list | §6.2a, §6.3a |
| Voice and quick add | Hotkey composer; speech through Apple's on-device engine or Whisper | §6.4 |
| Screen reading | On request, reads the front window's text through Accessibility, or OCR as a fallback; off by default | §6.5 |
| Chat | Answers about your list and changes it through a fixed list of actions, with hard limits (at most 4 actions, refuses unknown targets) | §6.7 |
| Learning | A `decisions` table remembers what you completed, deleted, snoozed or dismissed | §7.5 |
| Mac helper | Swift process for Accessibility, ScreenCaptureKit, Vision OCR, permissions, speech, hotkeys, EventKit | §4.5 |
| Retrieval | `nomic-embed-text` embeddings in `sqlite-vec`, in the same SQLite file | §3.4 |
| Models | Apple's on-device model when available; otherwise Ollama (`qwen3:4b-instruct-2507` default) | §3.1a |

**What it cannot do yet:** read Classroom, read your files, plan multi-step work, draft anything, help with what is on screen beyond capturing it, or take actions outside the task list, calendar and reminders.

## A3. The new idea: from to-do reader to work companion

The product has three modes. The first exists; the other two are new.

| Mode | What it means | Status |
| --- | --- | --- |
| **Notice** | Reads mail, calendar, Classroom and (on request) your screen, and works out what you need to do | Built for mail and calendar; Classroom is new |
| **Help** | When you start a piece of work, gathers everything relevant, makes a plan, drafts a start, answers questions about your screen as you work | New |
| **Do** | Carries out small, safe actions for you: calendar blocks, reminders, opening files and links, preparing email drafts. Risky ones always ask first | Partly built (tasks, calendar, reminders) |

The centre of the new product is the **work session**: one place that holds everything about one piece of work (an assignment, a project, an exam, an application).

## A4. Walkthrough: "help me with the DBMS assignment"

What the user sees, and what happens underneath.

**1. You ask.** Hotkey, then say or type "help me with the DBMS assignment."
*Underneath:* the request is matched against your Classroom coursework and open tasks. If two assignments match, it asks which one rather than guessing.

**2. It gathers the context (the "context pack").** A panel opens listing what it found, each item with its source:
- the assignment brief, due date and points, from Classroom;
- the rubric, if the teacher attached one;
- materials the teacher posted for that topic (lecture slides, reference PDFs, links);
- emails from the professor or TA that mention this assignment (for example "deadline extended to Monday");
- your own files in the folder you linked to this course;
- calendar events for the class, labs and the deadline.

You can remove anything wrong or add a file. *Underneath:* Classroom API calls (read-only), a local search of your mail and files using embeddings, and simple rules (same course, same teacher, mentions the assignment title). Nothing leaves the Mac except the Google API calls themselves.

**3. It shows the current truth.** A short summary at the top: *What is due, when, what is required, what changed.* If an email moved the deadline, the summary shows the new date and quotes the email that changed it. *Underneath:* every claim in the summary carries a quote and a source link, using the same "quote, then check the quote exists" rail the task extractor already uses.

**4. It makes a plan.** Subtasks with estimates ("Read the ER-diagram slides — 30 min; draw the ER diagram — 1 h; normalise to 3NF — 1 h; write queries — 1.5 h; review against rubric — 30 min"). It proposes time blocks in your free calendar slots before the deadline. Nothing is added until you press Accept. *Underneath:* the local model drafts the plan in a fixed format; code checks that blocks fit your free time and end before the deadline; accepted blocks go to the separate AmbientMind calendar, and subtasks go to your list.

**5. It helps you start.** In the default study mode (see A8) it produces:
- a checklist built from the rubric;
- an outline of the report with headings;
- for coding work, a skeleton with function signatures and TODO comments, not a finished solution;
- the right files opened: slides in Preview, the project folder in your editor.

New files are written only into the course folder, never overwriting anything.

**6. It helps while you work.** Press the hotkey on any window and ask: "what does this error mean?", "is my table in 3NF?", "where is the export button?" *Underneath:* it reads the front window's text through Accessibility (already built), or captures the window and uses OCR or a local vision model when there is no text. For "where is…" questions it can point at the button, using the element's position from Accessibility. It reads the screen only while you hold the hotkey.

**7. It handles follow-ups.**
- "Ask the professor if we can use PostgreSQL": a prepared email opens in Gmail for you to read and send.
- Reminders before the deadline.
- When Classroom shows the work as turned in, the session closes and the tasks are marked done.

**8. It remembers.** The session keeps its pack, plan and notes, so next time "continue the DBMS assignment" picks up where you left off.

## A5. Feature catalogue

Each feature lists what it does, how it works, and what it needs. "Effort" is a relative guide (S / M / L), not a time estimate.

### A5.1 Work sessions (the core new feature)

| Part | What it does | How it works | Effort |
| --- | --- | --- | --- |
| Start a session | From a task, a Classroom assignment, the hotkey, or chat | New `workspaces` table; a session links to tasks, courses, files, emails, events | M |
| Context pack | Collects related items from Classroom, Gmail, Calendar and local files | Classroom API; hybrid search (embeddings + keyword + same-course/teacher rules) over already-synced mail and indexed files; the user can remove or add items | L |
| Current-truth summary | What is due, when, what is required, what changed — each line with a quoted source | Local model with constrained output; each line must quote a source span that code verifies; later sources override earlier ones, and the override is shown | M |
| Plan | Subtasks with estimates and proposed calendar blocks | Local model drafts; code checks free/busy and the deadline; nothing is written until accepted | M |
| Start kit | Rubric checklist, outline, code skeleton, opening the right files | Local model (coder model for code); files written only into the session folder, never overwriting | M |
| Resume | "Continue X" restores the pack, plan, progress and notes | Stored in SQLite | S |
| Close | Turned in on Classroom, or marked done | Classroom submission state `TURNED_IN` closes it; tasks completed | S |

### A5.2 Google Classroom

| Part | Detail |
| --- | --- |
| Courses, coursework, due dates | `courses.list`, `courses.courseWork.list` with `classroom.courses.readonly` and `classroom.coursework.me.readonly`. Coursework with a `dueDate` becomes a task by code, with no model involved |
| Announcements | `courses.announcements.list` with `classroom.announcements.readonly`. These go through the task extractor like emails |
| Materials | `courses.courseWorkMaterials.list` with `classroom.courseworkmaterials.readonly`. This returns titles, links and Drive file IDs, **not file contents** |
| Rubrics | `courses.courseWork.rubrics.list`. A student can read rubrics with `classroom.coursework.me.readonly` |
| Submission state | `studentSubmissions.list` with `classroom.student-submissions.me.readonly`; `TURNED_IN` marks the work done |
| Attachment contents | Classroom attachments are Drive files. Reading them needs Drive access (see A7.1). Plan: (1) read the copy in a local folder, such as Google Drive for desktop or the user's own download; (2) otherwise open the file in the browser for the user |
| Duplicates | Classroom also sends notification emails; dedupe them against API items |
| If the college blocks it | A Workspace admin can block third-party apps. Fallback: parse the Classroom notification emails already arriving in Gmail |

### A5.3 Course and file memory

- **Course folders:** the user links a local folder to each course (for example `~/College/DBMS`). Only linked folders are ever read.
- **Indexing:**
  - text, Markdown and code are read directly;
  - PDFs through Apple's PDFKit in the Swift helper, with scanned pages going to Vision OCR (already in the helper);
  - DOCX and PPTX through their XML contents.
- **Storage:** chunks are embedded with `nomic-embed-text` into `sqlite-vec` (already used). Re-indexing happens when a file's modification time changes.
- **People and course matching:** teacher and TA email addresses from Classroom let the app connect an email to a course without a model.

### A5.4 Planner

- Subtask drafting by the local model in a fixed format: title, estimate in minutes, depends-on, optional due date.
- Free/busy from the calendars already read; code places blocks in free slots, respects working hours, and never schedules past the deadline.
- Accepted blocks go to the separate AmbientMind Google calendar (existing `calendar.app.created` scope) or Apple Calendar.
- Re-planning when a deadline changes or you fall behind (a block passes with its subtask still open).

### A5.5 Drafting

| Draft | Default behaviour | Model |
| --- | --- | --- |
| Rubric checklist | Every rubric criterion becomes a checklist item | Local, no cloud needed |
| Report outline | Headings and the points each heading should cover, from the brief and rubric | Local 8B; optional cloud with consent for longer writing |
| Code skeleton | File layout, function signatures, TODOs; no full solution in study mode | Local coder model (for example `qwen2.5-coder:7b`) |
| Email to professor or TA | Short, polite, specific; opens in Gmail for you to send | Local |
| Explanations | "Explain normalisation using my lecture slides" — answers cite the slide | Local, retrieval over the session's files |

### A5.6 Screen-aware help

| Part | How |
| --- | --- |
| Ask about the front window | Accessibility text of the front window (already built), else a ScreenCaptureKit capture with Vision OCR (already built) |
| Images and diagrams | Optional local vision model (for example `gemma3:4b`, which takes images in Ollama) on the single captured window |
| Pointing | The helper returns the screen position of Accessibility elements; the answer names an element; a transparent overlay draws a pointer there. Clicky does pointing with a cloud model reading screenshots; ours uses the Accessibility tree, so it works locally |
| Privacy | Reads only while the hotkey is held; never continuous; never in a full-screen call (detection already exists); AmbientMind's own windows are hidden from capture (already built) |

### A5.7 Action layer ("Do")

Every action is a typed command, never free clicking:

| Action | Mechanism | Risk tier |
| --- | --- | --- |
| Add or complete a task, snooze | Existing | Auto (unprompted ones are suggestions until auto-add is earned; see Part B) |
| Calendar block in the AmbientMind calendar | Existing scope | Ask once per plan |
| Reminder | EventKit through the helper (existing) | Auto inside an accepted plan |
| Open a file, folder, URL or app | Electron `shell.openPath` / `openExternal`; macOS `open` | Auto when you asked |
| Create a new file in the session folder | Node `fs`, never overwriting (suffix if a file exists) | Ask |
| Prepare an email | Gmail compose URL in the browser, or Apple Mail through AppleScript; **you** press Send | Ask (sending is always yours) |
| Run one of *your* Apple Shortcuts | `shortcuts run "<name>"` CLI, only Shortcuts you have allow-listed | Ask the first time, then per your setting |
| Anything that deletes, sends, pays or shares | Not available to the model | Never |

**Rails:**
- an action log with undo for everything reversible;
- a quoted reason for every unprompted action;
- the existing chat limits (at most 4 actions per message, unknown targets refused);
- risky actions are not in the model's action list at all, so no prompt can trigger them.

### A5.8 Smaller features (carried over from v2)

- **Daily briefing:** what's due today, new suggestions, one clash.
- **Google Tasks sync:** the list on your phone. Uses the `tasks` scope.
- **"Why didn't you add this?" view:** messages the model decided needed nothing, with its reason.
- **Hinglish quick add.**
- **Separate models for extraction and chat** (BACKLOG P2-1), so tuning one can't break the other.

### A5.9 Research tooling (needed for Part B; also counts as product work)

- **Labelling mode:** label messages inside the app on the donor's own Mac; export JSONL.
- **On-device redaction:** names, emails, phone numbers and roll numbers replaced; the donor reviews every replacement.
- **Experiment flags** on `eval/evaluate.ts`: `--schema`, `--decoding`, `--shots`, `--pos-ratio`, `--verifier`, with per-message JSONL output.
- **A natural-rate Enron sampler** (a flag on `eval/prepare-enron.ts`).
- **A statistics notebook** in `.local/` via `./dev run`.

## A6. Architecture

### A6.1 Layers

```
┌────────────────────────────────────────────────────────────────────┐
│ Renderers: overlay · quick add · chat · settings · NEW session panel │
│            NEW pointer overlay (transparent, click-through)          │
└──────────────┬─────────────────────────────────────────────────────┘
               │ preload bridge (window.ambient), typed IPC in shared/ipc.ts
┌──────────────▼─────────────────────────────────────────────────────┐
│ Electron main                                                        │
│  existing: sync scheduler · task store · extractor · chat · rules    │
│  NEW: session manager · context assembler · planner · drafter        │
│  NEW: action layer (typed commands, risk tiers, action log, undo)    │
│  NEW: file indexer (linked folders only) · Classroom sync            │
│  model router: Apple on-device ⇄ Ollama (per job) ⇄ cloud (opt-in)   │
└───┬──────────────┬──────────────┬────────────────┬─────────────────┘
    ▼              ▼              ▼                ▼
 SQLite +       Ollama :11435   Google APIs       Swift helper
 sqlite-vec     (project-local) Gmail, Calendar,  Accessibility, capture,
                                NEW Classroom,     OCR, EventKit, speech,
                                NEW Tasks          NEW pdf.text, NEW ax.frames
```

### A6.2 New data (SQLite migrations)

| Table | Holds |
| --- | --- |
| `courses` | Classroom course id, name, teacher and TA emails, linked folder |
| `workspaces` | id, title, kind (assignment / project / exam / other), course id, Classroom coursework id, folder, status, created/updated |
| `workspace_items` | workspace id, kind (coursework / material / rubric / email / file / event / note), source reference, title, snippet, added by (auto / user), removed flag |
| `plan_steps` | workspace id, title, estimate, depends-on, due, status, linked task id, calendar event id |
| `file_chunks` + `file_vectors` | path, modification time, hash, chunk text; 768-d vectors (same model as today) |
| `action_log` | action kind, risk tier, payload, quoted reason, status (proposed / approved / done / undone / refused), undo data, timestamps |

All of it lives in the same `userData` database as today, with the same "local only" rule.

### A6.3 Which model does what

| Job | Default model | Why |
| --- | --- | --- |
| Task extraction (Notice) | `qwen3:4b-instruct-2507` (today), later the fine-tuned model from Part B | Small, fast, measured |
| Chat, summaries, plans | `qwen3:8b` | Planning needs more reasoning than extraction |
| Code skeletons | `qwen2.5-coder:7b` (optional) | Trained for code |
| Images on screen | `gemma3:4b` (optional) | Accepts images in Ollama |
| Embeddings | `nomic-embed-text` (today) | Already wired in |
| Apple on-device model | Through the helper, when available | Free and fast on supported Macs |
| Cloud (opt-in) | A frontier model, only for drafting text *you* paste or approve; never for inbox, Classroom, or files unless you send that specific item | Quality for long writing |

**Memory on a 24 GB Mac** (approximate download sizes of 4-bit models in Ollama): qwen3 4B ≈ 2.5 GB, qwen3 8B ≈ 5 GB, qwen2.5-coder 7B ≈ 4.7 GB, gemma3 4B ≈ 3.3 GB, nomic-embed-text ≈ 0.3 GB. Load models on demand with Ollama's keep-alive setting. Extraction plus one larger model plus Electron fits comfortably; avoid keeping three large models resident.

## A7. Requirements

### A7.1 Google permissions

| Scope | Why | Google's class | Status |
| --- | --- | --- | --- |
| `gmail.readonly` | Read mail | Restricted | Existing |
| `calendar.readonly` | Read events | Sensitive | Existing |
| `calendar.app.created` | Write only to the AmbientMind calendar | Sensitive | Existing |
| `classroom.courses.readonly` | Course list | Classroom scope | New |
| `classroom.coursework.me.readonly` | Your coursework, due dates, rubrics | Classroom scope | New |
| `classroom.announcements.readonly` | Announcements | Classroom scope | New |
| `classroom.courseworkmaterials.readonly` | Materials (titles, links, Drive IDs) | Classroom scope | New |
| `classroom.student-submissions.me.readonly` | Turned-in state | Classroom scope | New |
| `tasks` | Google Tasks sync | Sensitive | New, optional |
| `drive.file` | Only files the user picks for the app | **Non-sensitive** | Optional |
| `drive.readonly` | Every Drive file | **Restricted** — avoid | Not planned |
| `gmail.compose` | Create drafts in Gmail | **Restricted** — avoid | Not planned: use a compose link instead |

**Facts that matter:**
- **Testing mode:** the app's Google project stays in "Testing" for the project. That allows up to **100 listed test users**, and their authorisations and refresh tokens **expire after seven days**, so users reconnect weekly. This is fine for a project and a user study; say so in the demo.
- **Public release:** restricted scopes such as `gmail.readonly` need Google's restricted-scope verification. Google's security assessment applies to apps that can access restricted data "from or through a third-party server". AmbientMind has no server, which is a strong argument, but verification is still needed before any public launch.
- **College accounts:** a college Google Workspace admin can block third-party apps. Test with a college account early.

### A7.2 macOS permissions

All of these are already handled by the helper and onboarding:
- Accessibility (front-window text, pointing positions);
- Screen Recording (window capture);
- Microphone;
- Calendars and Reminders (EventKit);
- Automation, only if the AppleScript Mail draft path is used.

Linked course folders are read with normal file access after the user picks them.

### A7.3 Models (all pulled through `./dev ollama`, stored in `.local/ollama/models`)

`qwen3:4b-instruct-2507` (installed), `qwen3:8b`, `nomic-embed-text` (installed), optional `qwen2.5-coder:7b` and `gemma3:4b`. For the research, also the model grid in B9.

### A7.4 Hardware

- **Development:** the 24 GB Apple Silicon Mac.
- **Users:** 16 GB works with the 4B model only. 8 GB Macs should use Apple's on-device model where available.

### A7.5 Libraries (inside the repo, through `./dev`)

- **Existing:** Electron, React, Tailwind, better-sqlite3, sqlite-vec, Ollama client, Whisper (transformers.js), Tesseract.
- **New, small:** a DOCX/PPTX text extractor (or unzip plus XML parsing), the Classroom and Tasks REST calls (plain `fetch`, as the app does for Gmail).
- **PDF text:** comes from PDFKit in the Swift helper, so no new Node dependency.

### A7.6 People and accounts

- Suraj builds.
- One classmate labels a share of the benchmark (Part B).
- 15–25 consenting students donate redacted messages and, separately, 10–15 use the app for one to two weeks.
- The guide signs off on consent and ethics.
- A cloud API key, used only for synthetic and public data in the research.

### A7.7 Money

The only paid item is cloud API usage for generating synthetic training data and the cloud comparison on public data. Everything else is free and open source.

## A8. Safety, privacy and academic integrity

**Privacy rules (unchanged from today, extended):**
1. Mail, Classroom, files and screen content are processed on the Mac.
2. The cloud is opt-in, per request, and never used on your inbox, Classroom or files unless you send that specific item.
3. Only linked folders are indexed. Nothing outside them is read.
4. The screen is read only while the hotkey is held.
5. A privacy screen lists exactly what leaves the machine (Google API calls, and any cloud request you approved).

**Action safety:** see A5.7.
- Risky actions don't exist in the model's action list.
- Every unprompted action carries a quoted reason.
- Everything reversible can be undone from the action log.

**Academic integrity — this matters for faculty.** An assistant that writes your assignment for you would be a problem in a college project. Design:
- **Study mode is the default.** It plans, explains with citations to your own course material, builds rubric checklists, outlines, and writes code skeletons with TODOs. It does not produce complete answers for graded work.
- **Full drafting** is a separate setting that the user must turn on. It shows a one-time note to follow the college's rules on AI use.
- **Session notes record what the assistant produced,** so a student can show their own work if asked.

**Prompt injection:** emails and files can contain text written to manipulate AI assistants.
- The action layer has no send, share, delete or pay actions.
- Text from emails and files is never treated as instructions to the app.
- Unprompted actions only *suggest*.

The research follow-up in B18 studies this properly.

## A9. What is hard, and what we will not build

| Hard part | Why | Approach |
| --- | --- | --- |
| Finding the *right* context | "DBMS assignment" may match many emails and files | Same-course and same-teacher rules first, embeddings second; show sources; let the user remove items |
| Drafting quality with local models | 4B–8B models write weaker long text than frontier models | Outlines and skeletons (where small models are fine) by default; optional cloud for long drafts |
| Classroom attachment contents | Needs Drive access; `drive.readonly` is restricted | Local folders; `drive.file` picker if needed; open in browser otherwise |
| Weekly re-login in testing mode | Google expires test-user tokens after seven days | Accept for the project; clear reconnect prompt |
| Plans that are unrealistic | Estimates from a model are guesses | Show them as editable; re-plan when blocks are missed |

**We will not build:**
- **Free-form clicking around the screen.** Small local vision models complete only 12% of macOS-native tasks in MacArena, so it would be unreliable and unsafe.
- **Sending email automatically.**
- **Reading Drive broadly.**
- **A server.**
- **Windows parity for the new features.** The Mac comes first.

## A10. Build order (dependencies, not dates)

Each phase ends with something demo-able.

| Phase | Builds | Done when |
| --- | --- | --- |
| 0. Groundwork | Separate extraction and chat models; action layer with risk tiers and action log; research flags on the eval harness | Existing features run through the action layer; the eval harness reproduces today's numbers |
| 1. Classroom and courses | Classroom sync (coursework, announcements, materials, rubrics, submissions); course table; linked folders; file indexer with PDFKit | Assignments appear as tasks without a model; rubrics are visible; course files are searchable |
| 2. Work sessions v1 | Session table and panel; context pack; current-truth summary with quotes; plan with calendar blocks | The DBMS walkthrough works up to step 4 on a real course |
| 3. Help and follow-ups | Study-mode start kit (checklist, outline, skeleton); file opening; email via compose link; reminders; close on `TURNED_IN` | Walkthrough steps 5 and 7 work |
| 4. Screen help | Ask about the front window inside a session; pointing through Accessibility positions; optional vision model | "Where is X?" points at the right control in common apps |
| 5. Polish | Daily briefing, Google Tasks sync, "why didn't you add this?", Shortcuts runner | Demo-ready; user study can start |

Research tooling (A5.9) runs in parallel from Phase 0, because the research pilot (B14) needs it first.

## A11. How it compares to existing products

| Product | What it does | How AmbientMind differs |
| --- | --- | --- |
| **Claude Cowork** (Anthropic; preview January 2026, generally available April 2026) | You give it a goal; it works on folders you grant, makes documents and slides, uses connectors, runs in the background and in the cloud; computer use in beta | You must explain the work; runs in Anthropic's cloud; doesn't notice work on its own |
| **Microsoft Copilot Cowork** (released June 2026) and **ChatGPT Work** (OpenAI, July 2026) | Similar delegated agents with cloud and local modes | Same differences; enterprise focus |
| **Siri AI** (Apple, iOS 27 beta from 14 September 2026) | Personal context across messages, mail and photos; app actions | Much of it runs on Apple's cloud (Private Cloud Compute); users report reliability problems; no Classroom or assignment workflow |
| **HeyClicky / Clicky** (Farza Majeed; MIT open-source original) | Hold a hotkey, ask about your screen by voice, it points at buttons; agent mode | Cloud-based (Claude); reactive; no knowledge of your mail, courses or deadlines |
| **Atticus** (open source, macOS 26) | Hold-to-talk voice agent; learns repeated tasks; background agents; asks before risky actions | Runs on your Claude plan; reactive; no personal context pipeline |
| **TinyAgent** (Berkeley, EMNLP 2024 demo) | 1.1B on-device model that turns spoken commands into Mac actions | Commands only; never reads your messages to decide what to do |

**Positioning:** the big labs win on general capability. AmbientMind wins on three things together:
1. It already knows your work (mail, Classroom, calendar, files).
2. It runs on your Mac.
3. Its decisions are measured, which is Part B.

---

# PART B — THE RESEARCH

## B1. The research question in one sentence

> **Can a small AI model running entirely on a laptop be as reliable as a large cloud model at reading a person's messages and working out what they need to do — and what does it take to get there?**

"Reliable" means three measurable things:
1. it finds the real tasks;
2. it does **not** invent tasks that aren't there;
3. it gets the deadlines right.

The research is about the step the whole product depends on: before AmbientMind can help with your work, it must know correctly, and privately, what your work is.

## B2. Why it matters

1. **Privacy forces small models.** A work companion must read email, coursework and files. People, colleges and employers often cannot send that to cloud AI. A model that runs on the laptop avoids the problem, but small models make more mistakes.
2. **Even Apple found this hard.** Apple delayed its personal-context Siri in March 2025. Craig Federighi said it "didn't converge… quality-wise" and that "when it comes to automating capabilities on devices in a reliable way, no one's doing it really well right now." When Siri AI shipped (iOS 27 beta, 14 September 2026), much of its processing ran on Apple's cloud, and users still report reliability problems.
3. **The costly mistake is inventing work.** Most messages need nothing from the reader. In AmbientMind's own test of a real inbox, 50 messages arrived, 37 were filtered as bulk mail, 13 reached the model, and **none** contained a task (SYSTEM.md §10.2). An assistant that invents even a few tasks per hundred messages fills your list with noise, and people stop trusting it. Recent studies confirm that AI agents tend to "overact" when nothing is needed (B3).
4. **It decides whether proactive assistants are possible on-device.** If a 4B model can be made reliable at this, private proactive assistants are practical on ordinary laptops. If it can't, we need to know why.

## B3. What has already been done

Grouped by question. Each line says what the work did and what it leaves open.

### B3.1 Small models on devices

| Work | What it shows | What it leaves open |
| --- | --- | --- |
| **TinyAgent** (Erdogan et al., EMNLP 2024 System Demonstrations) | A fine-tuned 1.1B model on a MacBook matches GPT-4-Turbo at turning user **commands** into calls to 16 Mac functions (80.06% vs 79.08% success) | Only explicit commands. The model never has to decide *whether* anything should happen |
| ***Personal AI, On Personal Devices*** (arXiv 2605.17172, 2026) | The best local model tested (Qwen3.5-122B) comes within 3.2 points of Claude Opus 4.6 on average over 8 general agent benchmarks | Uses very large "local" models on strong hardware; general benchmarks, not reading personal messages |
| **AgBench** (arXiv 2609.38652, 2026) | Compares local, hybrid and cloud execution on agent workloads for success, latency, cost and data exposure | General agent workloads; not extraction from personal communication |

### B3.2 Extracting tasks from email

| Work | What it shows | What it leaves open |
| --- | --- | --- |
| Lampert, Dale & Paris (2007; NAACL 2010) | Humans agree well on requests in email (κ = 0.78) and less on commitments (0.54); classifying only the relevant parts of an email cut errors by 41% | Pre-LLM; gives us the labelling method |
| Smart To-Do (Mukherjee et al., ACL 2020) | Generates to-do text from emails already known to contain a commitment | Positives pre-selected, so invented tasks cannot occur |
| MailEx (Srivastava et al., EMNLP 2023) | Event and argument extraction on about 1.5k email threads | Enterprise email, task-dense, no small models, no natural task rate |
| Kim & Cho (ICNLSP 2026) | Keeping thread structure cuts false positives by 40–51%; small models gain about twice as much | 80 synthetic Korean cases; 7B and larger |

### B3.3 Agents acting when nothing is needed

| Work | What it shows | What it leaves open |
| --- | --- | --- |
| **PROEVENT** (EMNLP 2026 Findings) | Agents keeping a timetable from chat messages "frequently overact when no response is expected"; even GPT-5.1 is fully correct in only 26.7% of scenarios; Qwen-3 confuses dates and weekdays | **Synthetic** chats; smallest model 8B; doesn't test which design choices cause or fix overacting |
| ProVoice-Bench (arXiv 2604.15037) | Voice agents widely over-trigger | Voice, not messages; no fixes studied |
| ProAgentBench (arXiv 2602.04482); Pare-Bench (arXiv 2604.00842); ProactiveBench (Lu et al., 2025) | When should a proactive assistant step in? Precision, recall, timing | Activity streams and simulated apps; not natural-rate personal messages; not small on-device models |

### B3.4 Making extraction reliable

| Work | What it shows | What it leaves open |
| --- | --- | --- |
| SafePassage (arXiv 2510.00276, 2025); Google LangExtract (2025) | Checking that extracted items are grounded in source text cuts hallucinations | Large models; doesn't measure cases where the quote is real but the task isn't ("grounded phantoms") |
| Tam et al. (EMNLP Industry 2024); JSONSchemaBench (arXiv 2501.10868); arXiv 2509.21791 | Does forcing a structured output format help or hurt? | **They disagree.** 2509.21791 finds no causal effect in 43 of 48 GPT-4o settings; practitioners report big effects. None tests small models, empty-answer inputs, or a yes/no gate field first |
| Zhao et al., *Calibrate Before Use* (ICML 2021) | Worked examples in the prompt bias models toward the most common answer in those examples | Classification on GPT-3; never tested on extraction where the right answer is "nothing" |
| *Know Your Limits* (Wen et al., TACL 2025) | Survey of when models should abstain | Names task-specific abstention as open |

### B3.5 Teaching small models from large ones

| Work | What it shows | What it leaves open |
| --- | --- | --- |
| Hsieh et al., *Distilling Step-by-Step* (Findings of ACL 2023) | Small models trained on a large model's answers plus short explanations can beat much larger models with less data | Not tested on empty-answer extraction or for invented-item rates |
| Hu et al., LoRA (ICLR 2022); Dettmers et al., QLoRA (NeurIPS 2023) | Cheap fine-tuning that fits on a laptop | Methods, not findings for this task |
| Li et al. (EMNLP 2023) | Synthetic training data works worst for subjective labels | "Is this a task *for me*?" is subjective, so it must be tested |

### B3.6 Privacy-preserving assistants (related, not our question)

PrivacyLens (NeurIPS 2024), PAAC (arXiv 2605.08646), DelegateCI-Bench (EMNLP 2026) and PrivacyFlow (arXiv 2610.40714) study what an agent leaks when it uses cloud models. We avoid that problem by design (nothing private goes to the cloud) and cite these as the alternative approach.

## B4. What has not been done (the gap)

No published study:
1. measures how reliably **small (≤ 8B) models** extract a person's tasks from **real messages at their natural rate** (where most messages need nothing), compared with a **large cloud model** on the same data;
2. tests **which techniques close that gap** — output design, quote checking, code-computed deadlines, fine-tuning with "nothing to do" examples — one at a time, with proper statistics;
3. reports **how many invented tasks remain after grounding** (tasks that quote a real sentence that isn't actually a request);
4. checks whether a small model improved on public data **still works on a different kind of messages** (student email, Classroom, Hinglish).

## B5. Why this is new and different

| Compared with | The difference |
| --- | --- |
| TinyAgent | TinyAgent closes the small-vs-large gap for **commands**. We study the harder **unprompted** case, where the main skill is knowing when to do nothing |
| PROEVENT and ProVoice-Bench | They show that models overact. We test **what causes and what fixes** it, on **real** human-written messages, with **small on-device** models |
| MailEx, Smart To-Do, Kim & Cho | Task-dense or pre-selected data. We evaluate at the **natural rate**, where the real failure (inventing tasks) shows up |
| SafePassage and LangExtract | Grounding is one technique we test, and we measure **its limit** (grounded phantoms) |
| 2509.21791 and the structured-output debate | We give evidence from small models and empty-answer inputs, where the debate's two sides predict different results |
| *Personal AI, On Personal Devices* | They use 100B+ "local" models and general benchmarks. We target **laptop-sized** models (0.6B–12B) on the specific job a personal assistant must do |

**What a reviewer should remember:**
- the size of the gap on real messages;
- which cheap fixes close most of it;
- how much fine-tuning adds;
- whether it transfers to new kinds of messages.

All of this is on a laptop, with a human-labelled benchmark released for others.

## B6. Research questions and hypotheses

Each hypothesis can come out true or false, and both outcomes are reportable.

### RQ1. How big is the gap, and what kind of mistakes make it up?

- **H1 — Dense test sets hide the gap.** Rankings of models and prompts measured on task-heavy test sets (the norm in prior work) differ from rankings at the natural task rate.
  - *Test:* rank every model and configuration on both layers of the benchmark (B7); compare with Kendall's τ; report precision at the natural rate alongside the enriched rate.
- **Error taxonomy:** for each model, split errors into missed tasks, invented tasks (by type: FYI, completed action, request to someone else, newsletter wording, templated deadline), wrong owner, and wrong deadline.

### RQ2. How much can be fixed without training?

- **H2 — Worked examples cause invented tasks.** The invented-task rate rises with the share of examples that contain a task (Zhao et al.'s majority-label bias, applied to extraction).
  - *Test:* 5 examples with 0–100% containing tasks; retrieved vs random examples.
  - *Prediction:* a steady rise.
- **H3 — Asking "is there anything to do?" first works as a reasoning step, and helps small models most.** Under constrained output, putting the yes/no gate first and the evidence quote before the task title reduces invented tasks. The effect shrinks as models grow.
  - *Test:* the six output formats in B8.1 × constrained or free output × model size.
  - *Why it's uncertain:* 2509.21791 predicts no effect; Kim & Cho's result suggests a bigger effect for small models.
- **H4 — Quote checking has a limit.** Checking the quote removes invented tasks that quote nothing real, but not "grounded phantoms" that quote a real sentence which isn't a request.
  - *Test:* no check vs exact match (today's `shared/evidence.ts`) vs fuzzy match vs a small trained verifier; report the share of invented tasks that survive each.
- **H4b — Computing deadlines in code beats letting the model write them.** Already measured on 14 messages (43% → 71% on `qwen2.5:3b`); test it on the full benchmark and across sizes.

### RQ3. How much does teaching the small model from a large one add?

- **H5 — Fine-tuning with enough "nothing to do" examples beats the best prompt, and data quality matters more than quantity.**
  - *Test:* LoRA on Qwen3-4B (repeated on 1.7B), varying:
    - the share of "nothing to do" examples: 0 / 20 / 40 / 60%;
    - the quote filter (teacher examples whose quote doesn't check out are removed): on or off;
    - a short teacher explanation: with or without;
    - training-set size: 500 / 1,000 / 2,000 / 5,000 examples.
  - *Compare with:* the best prompt-only setting from RQ2, on the same human-labelled test set.
- **Teacher data** is synthetic and public messages only, labelled by the cloud model, never personal data (B15).

### RQ4. Does it hold up on a different kind of messages?

- **H6 — The gap reopens on new kinds of messages, and "nothing to do" examples reduce how much.** A model improved using workplace (Enron) and synthetic data loses ground on student email, Classroom announcements and Hinglish messages, less so when trained with more "nothing to do" examples.
  - *Test:* train on Enron + synthetic; test on the student, Classroom and Hinglish layers; compare against the cloud model on the public parts and against human labels everywhere.

### Applied analysis (for the product and the demo paper)

- **When is it safe to add tasks automatically?** Using the model's confidence, plot what share of real tasks can be added automatically while keeping invented tasks below 1 per 100 messages. This replaces the app's untested 0.9 threshold with a measured one.
- **Cost on the laptop:** latency (median and 95th percentile) and peak memory for every configuration.

## B7. The benchmark

Working name: **PersonalTaskBench** (earlier called PhantomBench).

**Rules**
1. **Test data is real, human-written messages only.** No AI-written messages in any test set, because AI-made benchmarks favour the model that made them (Panickssery et al., NeurIPS 2024; arXiv 2509.26600).
2. **Labels come from humans.** A model may suggest labels in the tool, but a person decides. At low task rates, AI labels badly distort measured performance (arXiv 2506.07273).
3. **Two layers, always reported separately:**
   - a *natural* layer that keeps each source's real task rate;
   - an *enriched* layer with extra task-bearing messages, so recall can be measured precisely.
4. **Labelled from the recipient's point of view** (Lampert et al., 2007): "Does *this person* need to do something?" A request to someone else on the thread counts as nothing to do.
5. **Per message:**
   - does it ask the recipient for anything (yes/no);
   - for each task: the exact quote, a short title, the deadline (resolved against the sent date), and the owner;
   - "trap" tags for messages likely to fool models: FYI, already-done actions, requests to others, newsletters with commands, templated deadlines, "let me know" sign-offs.

**Sources**

| Source | What | Target size | Rights |
| --- | --- | --- | --- |
| Enron, natural sample | Random sample from the public corpus (`eval/prepare-enron.ts` with stratification off) | 600–800 | Public |
| Enron, enriched | Request-like messages | 200–300 | Public |
| MailEx | Threads relabelled for recipient tasks | 150–300 | Public on Hugging Face; check the licence before redistributing |
| Student donations | Recent non-bulk messages, redacted on the donor's Mac | 600–1,000 from 15–25 donors | Consent; never uploaded |
| Classroom announcements | Your own and donors' | 200–400 | Same as donations |
| Hinglish | Code-mixed messages that occur naturally in donations | Whatever occurs; reported separately | Same |

About 2,000–3,000 labelled messages in total.

**Labelling quality**
- A written guideline with examples.
- Two people label at least 25% of the data; report Cohen's κ for the yes/no question and quote-overlap scores. Expect requests to agree better than commitments, as Lampert found.
- Disagreements are settled by a third person (the guide).
- Test sets are frozen before any experiment; a small development split is kept for prompt work.

**Release:** the Enron and MailEx parts in full. Student data only if every donor agrees and a second person checks the redaction; otherwise release the statistics and the guideline.

## B8. Methods: the techniques being tested

### B8.1 Output formats (RQ2, H3)

| Format | Order of fields |
| --- | --- |
| F0 Plain | `tasks: [{title, deadline, …}]` |
| F1 Quote last | `tasks: [{title, …, quote}]` |
| F2 Quote first | `tasks: [{quote, title, …}]` |
| F3 Gate last | `tasks: [...], asksUser` |
| F4 Gate first (current production) | `asksUser, tasks: [{quote, title, …}]` |
| F5 Gate + reason | `asksUser, reason, tasks: [...]` |

Each is run with **constrained output** (the model can only produce valid JSON in that order) and **free output**.

### B8.2 Worked examples (H2)

Five examples per prompt, with 0 / 20 / 40 / 60 / 80 / 100% containing a task; random vs retrieved by similarity (the app's existing retrieval); plus a content-free calibration step in the style of Zhao et al.

### B8.3 Verification (H4, H4b)

No check; exact substring (today's code); fuzzy alignment; a small trained verifier (a classifier on message + quote → "real request or not"). Deadlines computed by code from the quote (`shared/deadline.ts`) vs written by the model.

### B8.4 Fine-tuning (RQ3)

- **Method:** LoRA with MLX on the Mac, following the recipe in `SYSTEM.md` §12.5:
  - rank 16, alpha 32;
  - loss only on the answer;
  - the production prompt kept byte-identical;
  - 2–3 epochs.
- **Training data:** synthetic messages written by a cloud model from templates covering student life, clubs, internships, family and Classroom, deliberately full of trap cases, plus public Enron messages, all labelled by the cloud model.
- **Quality checks:**
  - quote filter on the teacher's labels;
  - 10% re-labelled by a second cloud model, with agreement reported.
- **Isolation:** no training message ever appears in a test set.

### B8.5 Reference points

- **Upper reference:** a current frontier cloud model (for example Gemini 3.1 Pro; record the exact version and date), run **only on the public Enron and MailEx parts.**
- **Lower reference:** each small model with the plain format and no fixes.

## B9. Models and compute

| Family | Sizes |
| --- | --- |
| Qwen3 | 0.6B, 1.7B, 4B, 8B |
| Gemma 3 | 1B, 4B, 12B |
| Llama 3.2 / 3.1 | 1B, 3B, 8B |
| Phi-4-mini | 3.8B |
| Apple on-device model | Through the existing Swift helper |
| Cloud reference | Frontier model, public data only |

At freeze time, check for newer small releases in these families and add them if available. Record exact model tags and quantisation.

**Compute:**
- **Model runs:** everything runs on the 24 GB Mac through the project Ollama (port 11435), in overnight batches. A 12B 4-bit model fits on its own.
- **Training:** LoRA training of a 4B model at batch size 1 needs roughly 8–12 GB, so stop other models while training.
- **Cloud:** used only to generate synthetic training data, for the second-labeller audit, and for the cloud reference on public data.

## B10. Metrics, statistics, and what "closing the gap" means

**Metrics**
- **Invented-task rate:** tasks produced per 100 messages that need nothing. This is the headline.
- Message-level sensitivity and specificity for "needs something?".
- Task-level precision, recall and F1 (matched on title similarity plus deadline day).
- Precision at the natural rate, next to precision on the enriched layer.
- Grounded-phantom share.
- Deadline accuracy.
- Risk–coverage curves for auto-add.
- Latency and memory on the Mac.

**What "closing the gap" means — decided before running, ideally pre-registered.** A small-model configuration *closes the gap* on a test layer if both hold:
1. its task F1 is within **5 points** of the cloud reference;
2. its invented-task rate is **no higher** than the cloud reference's.

It *partly closes* the gap if it meets one of the two. The thresholds are a proposal; agree them with the guide and fix them before the main run.

**Statistics**
- Paired bootstrap 95% confidence intervals for every headline number.
- McNemar's test for paired comparisons on the same messages.
- **Mixed-effects logistic regression** for H3 (invented ~ format × log(model size) + output mode + random effects for message and model family). This is how to claim "the effect shrinks with size" properly.
- Holm correction across the hypothesis family.
- Optional pre-registration of the hypotheses and the gap definition on OSF.

## B11. Experiment plan and budget

| Experiment | Grid | Approximate model calls |
| --- | --- | --- |
| RQ1 + H3 | 6 formats × 2 output modes × ~12 models × ~2,500 messages | ~360k; about 2–3 days of unattended Mac time at 0.5–1 s per call, split over nights |
| H2 | 6 example ratios × random/retrieved × 3 models | ~90k |
| H4, H4b | Verification applied to saved outputs | String checks need no model calls; the trained verifier is small |
| RQ3 (H5) | 4 negative shares × filter on/off × explanation on/off on Qwen3-4B, plus 4 data sizes; best setting repeated on 1.7B | ~20 small LoRA runs with MLX |
| RQ4 (H6) | Best models from RQ2/RQ3 on the transfer layers | Small |
| Cloud reference | Public parts only | ~1,500 API calls per configuration |

Temperature 0 for the main grid; 3 seeds where sampling is needed.

## B12. What each result would mean

| Result | Why it is still a paper |
| --- | --- |
| The gap closes with prompting alone | Practical news: no training needed; shows which fixes matter |
| Training is needed to close it | A recipe with measured data needs (how many examples, how many negatives) |
| The gap does not close | A clear limit for on-device proactive assistants, with an error analysis of what remains |
| H1 true (dense test sets mislead) | A result about how this whole area evaluates |
| H3 false | Direct evidence for the structured-output debate |
| Many grounded phantoms | Defines the limit of grounding methods like SafePassage |
| Transfer fails (H6) | Shows what kind of data a real deployment needs |

## B13. Where this research sits

**Field:** Natural Language Processing.

**Sub-areas,** using ACL Rolling Review area names:
- **Information Extraction** (primary);
- **Efficient / Low-Resource Methods for NLP** (small models, distillation);
- **Resources and Evaluation** (the benchmark);
- **NLP Applications** (personal assistants).

**Neighbouring fields:**
- human–computer interaction (proactive assistants, trust);
- privacy-preserving and on-device machine learning.

**Venues and facts**

| Paper | Venue | Facts |
| --- | --- | --- |
| Paper 1: this research | ACL Rolling Review → ACL 2027, or EMNLP 2027 via later cycles | Next ARR deadline 4 January 2027 (feeds ACL 2027); about five cycles a year; Responsible NLP checklist required |
| Paper 1, alternative | ACL Student Research Workshop | A student must be first author; undergraduates eligible; free pre-submission mentorship; negative results welcome |
| Paper 2: the system | ACL / EMNLP / NAACL System Demonstrations | 6 pages, a screencast of up to 2.5 minutes, a live demo or installable package; papers without evaluation may be desk-rejected; ACL 2025 accepted 34.22% |
| Regional options | ICON, CODS-COMAD, FIRE | Known to Indian faculty |

**Thesis structure:**
1. Introduction: privacy, the companion, the question.
2. Related work: B3.
3. The AmbientMind system: Part A.
4. The benchmark: B7.
5. Experiments: RQ1–RQ4.
6. Results and error analysis.
7. Deployment: auto-add threshold, user study, laptop cost.
8. Limitations and ethics.
9. Conclusion and future work: B18.

## B14. Validation pilot (go / no-go) — before building anything big

**Check A — novelty.** Search Google Scholar, Semantic Scholar, the ACL Anthology and arXiv for "action item extraction", "task extraction email LLM", "request detection email", "over-extraction small language models", "small model vs cloud personal assistant", "proactive agent over-triggering". Start from PROEVENT, TinyAgent, ProAgentBench and Kim & Cho, and follow their citations both ways. Fill a table with task, data, task rate, model sizes and finding. **Stop and re-plan** if a paper already compares small and large models on natural-rate personal messages and tests fixes.

**Check B — people agree.**
- Sample about 400 Enron messages at the natural rate.
- Suraj and a classmate each label 150 against a one-page guideline.
- Compute κ for "does this ask the recipient to do something?"
- If κ < 0.6, fix the guideline. If it is still low after one revision, the disagreement becomes the finding.

**Check C — the gap and the effects are real.**
- Pull `qwen3:1.7b`, `qwen3:8b`, `gemma3:4b` and `llama3.2:3b` (with `qwen3:4b-instruct-2507` already installed).
- Add two flags to `eval/evaluate.ts`: the plain format, and 5 all-task examples.
- Run 3 configurations × 5 models × 400 messages (about 6,000 calls), plus the cloud reference on the same public messages.
- Read 50 invented tasks by hand.

| Pilot result | Decision |
| --- | --- |
| A clear small-vs-cloud gap, and at least one fix halves the invented-task rate | **Go** |
| A gap, but no size trend | **Go**, without the size claim in H3 |
| No real gap (small models already match the cloud reference) | **Re-plan:** the story becomes "it's already possible, here's the evidence and the cost"; move effort to RQ4 transfer and the product |
| κ stays low | **Re-plan** around human disagreement on "what is a task for me" |
| Check A finds it already done | **Stop**; choose a follow-up from B18 as the main paper |

With about 250 messages that need nothing, a 95% interval on a 5% invented-task rate is about ±2.7 points, and on 15% about ±4.4 points. Twofold differences are detectable.

## B15. Data, privacy and ethics

| Data | May a cloud model see it? | Where it lives |
| --- | --- | --- |
| Synthetic training messages | Yes | `.local/research/data/` |
| Enron, MailEx (public) | Yes | `.local/research/data/` |
| Your Gmail, Classroom, files | **No** | Only inside the app |
| Student donations | **No** | Donor's Mac for redaction; redacted copies in `.local/` |
| The `decisions` table and user-study logs | **No** | App database; only aggregates leave |

- **Consent form:** what is collected (only messages the donor picks, redacted), no cloud processing, withdrawal at any time, whether release is allowed. The guide signs off; the form goes in the thesis appendix.
- **India's DPDP Act 2023** applies to donors' personal data. Consent, purpose limitation and deletion on request cover the practical duties for a study this size; say so in the ethics section.
- **User study (for the demo paper):**
  - 10–15 students, one to two weeks;
  - accept / dismiss / edit counts from the local `decisions` table, aggregated only;
  - the System Usability Scale;
  - one trust question.
- **Google's testing mode:** up to 100 test users, with tokens expiring every 7 days. Plan reconnect reminders into the study.

## B16. Risks and fallbacks

| Risk | Sign | Fallback |
| --- | --- | --- |
| Too few donors | Fewer than ~10 | The public natural layer still supports RQ1–RQ3; donations become a smaller in-domain check; RQ4 is reported with wider intervals |
| Low agreement | κ < 0.6 | Revise the guideline; report disagreement types |
| Grid too slow | Over a week of Mac time | Drop the largest models or the free-output arm; keep the size range |
| No effects | Flat curves in the pilot | Publish as a negative result with the benchmark (SRW welcomes these) |
| Someone publishes something close | New arXiv paper | Monthly arXiv check; the natural-rate benchmark and small-model focus will still differ; cite them |
| College blocks Classroom | OAuth error | Gmail notification path; Classroom data from donors who can connect |
| Product scope grows too large | Phases slip | Phases 0–2 plus the research are the core; Phases 3–5 are extras for the demo |

## B17. Contributions (as they would appear in Paper 1)

1. **PersonalTaskBench:** a human-labelled benchmark of recipient-centred tasks from workplace email, student email, Classroom announcements and Hinglish messages, at natural and enriched task rates, with quotes, trap tags and agreement statistics.
2. **The first measurement of the small-vs-cloud gap** for unprompted task extraction from personal messages, across four model families from 0.6B to 12B.
3. **Evidence on which fixes close it** — output order, worked-example mix, quote checking, code-computed deadlines — and how each depends on model size.
4. **The limit of grounding:** how many invented tasks quote real text.
5. **A fine-tuning recipe** with measured data needs, compared fairly against the best prompting, plus its transfer to new kinds of messages.
6. **A measured auto-add policy,** deployed in an open-source, local-first work companion.

## B18. Optional follow-up papers (only after Paper 1)

| Follow-up | Question | Why it fits |
| --- | --- | --- |
| A. Keeping the picture current | When later messages change a task ("deadline moved to Monday", "cancelled", "done, thanks"), does a small model update it correctly? Data: MailEx task-state annotations (CREATE / MODIFY / COMPLETE / CANCEL) and Classroom `TURNED_IN` as free labels | The work session's "current truth" summary depends on it; PROEVENT covers it only for synthetic chats |
| B. Gathering the right context | Can a small model assemble the right context pack for a task across mail, Classroom, files and calendar? | Core of work sessions; needs its own benchmark |
| C. Manipulative messages | Do the same fixes stop emails written to trick an assistant into creating tasks or actions? Data: LLMail-Inject (Findings of EMNLP 2026; 208,095 unique attack emails; MIT licence) | Safety of the "Do" mode |

## B19. Sources

**Products and industry (checked 5 November 2026)**
- Apple delays and Siri AI: The Verge (June 2025, Federighi and Joswiak interview); MacRumors (10 June 2025); Apple Newsroom, "Siri AI… is here" (September 2026); 9to5Mac, "Five ways that the new Siri AI is frustrating…" (20 September 2026).
- Claude Cowork: Anthropic help centre, "Get started with Claude Cowork" and "Claude Cowork architecture overview"; TechTarget, "Agents on the desktop: Claude Cowork and its equivalents" (2026).
- HeyClicky: heyclicky.com; github.com/farzaa/clicky.
- Atticus: github.com/SaarthurR/atticus-mac.

**Google APIs**
- Classroom scopes and methods: developers.google.com/workspace/classroom (guides/auth; `courseWorkMaterials.list`; `courseWork.rubrics.list`).
- Gmail scopes: developers.google.com/workspace/gmail/api/auth/scopes.
- Drive scopes: developers.google.com/workspace/drive/api/guides/api-specific-auth.
- Restricted-scope verification: developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification.
- Testing mode limits: support.google.com/cloud/answer/15549945.

**On-device and agents**
- Erdogan et al. *TinyAgent: Function Calling at the Edge.* EMNLP 2024 System Demonstrations.
- *Personal AI, On Personal Devices.* arXiv 2605.17172, 2026.
- *AgBench: Agentic AI Benchmarks for Personal AI Devices.* arXiv 2609.38652, 2026.
- *MacArena: Benchmarking Computer Use Agents on an Online macOS Environment.* arXiv 2606.06560, 2026.

**Proactive assistants**
- *PROEVENT: An Event-centric Benchmark for Proactive Agents.* Findings of EMNLP 2026.
- *ProVoice-Bench.* arXiv 2604.15037.
- *ProAgentBench.* arXiv 2602.04482.
- *Pare / Pare-Bench.* arXiv 2604.00842.
- Lu et al. *ProactiveBench / Proactive Agent.* 2025.
- *After Talking with 1,000 Personas.* arXiv 2602.04000; EOPA, arXiv 2608.04416; PAHF, arXiv 2602.16173 (personalisation — related, not our question).

**Email and tasks**
- Lampert, Dale, Paris. 2007; NAACL 2010.
- Mukherjee et al. *Smart To-Do.* ACL 2020.
- Srivastava et al. *MailEx.* EMNLP 2023.
- Kim & Cho. *Thread-Preserving Chunking for LLM-Based Action Item Extraction from Enterprise Email.* ICNLSP 2026.
- Bellotti et al. *What a To-Do.* CHI 2004.

**Reliability, structure, bias**
- SafePassage. arXiv 2510.00276.
- Google LangExtract, 2025.
- Tam et al. *Let Me Speak Freely?* EMNLP Industry 2024.
- Geng et al. *JSONSchemaBench.* arXiv 2501.10868.
- *Quantifying the Impact of Structured Output Format on LLMs through Causal Inference.* arXiv 2509.21791.
- Zhao et al. *Calibrate Before Use.* ICML 2021.
- Wen et al. *Know Your Limits.* TACL 2025.
- Panickssery et al. NeurIPS 2024; arXiv 2509.26600; arXiv 2506.07273.

**Training**
- Hsieh et al. *Distilling Step-by-Step.* Findings of ACL 2023.
- Hu et al. *LoRA.* ICLR 2022.
- Dettmers et al. *QLoRA.* NeurIPS 2023.
- Li et al. EMNLP 2023.

**Privacy and security (related)**
- PrivacyLens. NeurIPS 2024.
- PAAC. arXiv 2605.08646.
- DelegateCI-Bench. EMNLP 2026.
- PrivacyFlow. arXiv 2610.40714.
- Abdelnabi et al. *LLMail-Inject.* Findings of EMNLP 2026.

**Venues**
- aclrollingreview.org/dates.
- 2027.aclweb.org/calls/main.
- 2026.aclweb.org/calls/system_demonstration.
- acl2026-srw.github.io.

**Internal:** `docs/SYSTEM.md` §§3.1a, 3.2, 3.2a, 3.4, 4.5, 5.2, 6.1–6.7, 7.5, 8.6, 10.2, 12.5; `docs/BACKLOG.md` P2-1; `.local/research/RESEARCH_PLAN.md`.
