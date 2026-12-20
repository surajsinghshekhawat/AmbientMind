# Product handoff — AmbientMind companion

**Date of this inventory:** 20 December 2026  
**Branch:** `research-laundering`  
**Hardware used for local models:** MacBook Pro, M5 Pro, 24 GB unified memory  
**Research measurements, corpus, and paper/degree write-ups:** `research/` (see `research/HANDOFF.md`). This file is the application only.

This document records what the product is, what this round of work was aiming to build, and what is on disk. It does not recommend a next step.

---

## 1. What the product is

AmbientMind is a local macOS Electron + Swift helper app. It sits as an overlay. It reads mail, calendar, reminders, screen context (on device), and now Classroom and linked-folder files. It proposes tasks and can plan or point at UI. Models run through project Ollama on port **11435** (`./dev ollama start`). Isolation rules: nothing for this project is written outside `~/AmbientMind`; use `./dev` for Node, npm, Electron, Swift, and Ollama.

**Name of the interaction model used in this round:** Notice / Help / Do.

| Mode | What the user sees | What the system is allowed to do |
| --- | --- | --- |
| **Notice** | Task cards, unverified badges, daily briefing, skip list | Extract, classify authority, auto-add only when measured rules pass, never auto-accept unverified/blocked |
| **Help** | Screen chat, Guide pointer overlay, work-session pack | Read AX tree / selected text / OCR on device; draw a pointer; **never click** |
| **Do** | Dry-run card, Esc, undo | Typed actions with risk `auto` / `ask` / `never`; writes only after confirm except listed auto-safe opens |

**Sources of ideas that were implemented as code (not as a fork):** steal dry-run, Esc-to-stop, and Guide pointer from the Freefall pattern. Freefall itself is **not** installed and **not** a dependency. Google Drive screenshot-to-cloud and Gemini Live are **not** in the product.

---

## 2. What this round was trying to build

Recorded product goals for the dual-track work (December 2026):

1. Land the **deterministic authority gate** on extracted tasks (RQ3 as shipping code, not a second model call).
2. Add a **typed action layer**: dry-run, confirm, Esc, undo, `open_path` / `open_url`.
3. Add **work sessions**: pack sources, quoted summary, plan, start-kit / study mode.
4. Add **Screen Help pointer**: Accessibility frames, hold-hotkey, pointer overlay that does not click.
5. Route **hold-to-talk** through a voice orchestrator (Notice / Help / Do), not only quick-add.
6. Include **Classroom** (read-only Google Classroom scopes) and a **linked-folder file index** (PDF via Swift, office XML in Node).
7. Include **undo**, **daily briefing**, **why-not-added / skip log**, and **measured auto-add**.
8. Split **extract vs Help/chat** Ollama tags (`ollamaModel` vs `ollamaChatModel`) so extract stays on the paper default **qwen3 4B instruct** while Help can use **qwen3 8B** on this Mac.

**Explicitly out of the product in this round:** Drive as a corpus; screenshot bytes to a cloud model; Gemini Live; installing Freefall; sending a private inbox to Gemini.

---

## 3. What was already there (before migrations 016–022)

The app already had: overlay task list, Gmail/Calendar/Reminders sync, extraction (`electron/services/extract.ts`), local RAG, rules, snooze, screen capture to on-device models, voice quick-add, settings, onboarding, SQLite migrations 001–015.

This round **adds** migrations 016–022 and the files listed below. It also **changes** extract, Gmail headers, AI routing, overlay rows, settings pages, helper protocol, and `docs/google-setup.md` / `docs/voice.md`.

---

## 4. Notice — authority, auto-add, briefing, skip, Classroom, files

### 4.1 Authority gate

| Piece | Location |
| --- | --- |
| Policy (trusted / unverified / blocked) | `shared/authority.ts` |
| Columns on tasks | `db/migrations/016_authority.sql` |
| Gmail Authentication-Results / PHISHING / SPAM | `electron/services/integrations/gmail.ts` |
| Apply on extract / store | `electron/services/extract.ts`, `electron/services/taskStore.ts` |
| Overlay badge | `src/overlay/TaskRow.tsx` |
| Tests | `eval/authority.test.ts` |

Signals used (deterministic): Gmail PHISHING/SPAM labels; SPF / DKIM / DMARC fail; display-name brand vs From domain; lookalike domain; display name copying the user’s domain; off-domain links. Unverified and blocked stay suggestions. Auto-accept is only on trusted. There is no extra model call on the shipping path.

Research replay of this gate on the 400-email extractor outputs is in `research/decisions/authority-gate.md`.

### 4.2 Measured auto-add

| Piece | Location |
| --- | --- |
| Rules (confidence, authority, evidence) | `shared/autoAdd.ts` |
| Tests | `eval/autoAdd.test.ts` |

Auto-add does not fire on unverified/blocked. Extract still uses `minConfidence` 0.6, `asksUser`, evidence, and code-computed deadlines.

### 4.3 Skip log / why-not-added

| Piece | Location |
| --- | --- |
| Schema | `db/migrations/020_skip_log.sql` |
| Shared types | `shared/skipLog.ts` |
| Store | `electron/services/skipStore.ts` |
| Overlay | `src/overlay/SkipList.tsx` |
| DB tests | `db/tests/undoAndSkip.test.ts` |

### 4.4 Daily briefing

| Piece | Location |
| --- | --- |
| Copy / structure | `shared/briefing.ts` |
| Overlay card | `src/overlay/BriefingCard.tsx` |
| Tests | `eval/briefing.test.ts` |

### 4.5 Google Classroom (read-only)

| Piece | Location |
| --- | --- |
| Schema (courses, coursework, submissions) | `db/migrations/022_classroom.sql` |
| Shared types | `shared/classroom.ts` |
| API client | `electron/services/integrations/classroom.ts` |
| Local store | `electron/services/courseStore.ts` |
| OAuth scopes / reconnect notes | `electron/services/googleAuth.ts`, `docs/google-setup.md` |
| Tests | `eval/classroom.test.ts` |

Scopes added are Classroom **read** scopes. Connecting a new Google Cloud OAuth client is a human step in Google Cloud Console (not done by this document). Existing tokens may need reconnect after scope change.

### 4.6 Linked-folder file index (PDF / office / notes)

| Piece | Location |
| --- | --- |
| Schema | `db/migrations/021_file_index.sql` |
| Shared types | `shared/fileIndex.ts` |
| Indexer | `electron/services/fileIndex.ts` |
| Office XML text | `shared/officeXml.ts` |
| PDF text (Swift helper) | `native/mac-helper/Sources/Helper/Pdf.swift` |
| Tests | `eval/officeXml.test.ts` |

---

## 5. Do — typed actions, dry-run, Esc, undo

| Piece | Location |
| --- | --- |
| Action types and risk (`auto` / `ask` / `never`) | `shared/actions.ts` |
| Schema (action log) | `db/migrations/017_action_log.sql` |
| Executor | `electron/services/actions.ts` |
| Overlay confirm UI | `src/overlay/DryRunCard.tsx` |
| Undo / skip tests | `db/tests/actions.test.ts`, `db/tests/undoAndSkip.test.ts` |
| Unit tests | `eval/actions.test.ts` |

Behaviours recorded in code:

- Dry-run shows what will happen before a write.
- Esc cancels / stops the in-flight action path (wired through overlay + main).
- Undo reverses a logged action when the log supports it.
- `open_path` / `open_url` are typed opens, not a general computer-use agent.
- `never` risk actions are not auto-executed.

---

## 6. Help — work sessions, start kit, Guide pointer, voice

### 6.1 Work sessions

| Piece | Location |
| --- | --- |
| Schema | `db/migrations/018_workspaces.sql` |
| Shared pack / plan types | `shared/session.ts` |
| Store | `electron/services/workspaceStore.ts` |
| Session runner (quoted summary, plan) | `electron/services/session.ts` |
| Overlay | `src/overlay/SessionPanel.tsx` |
| Prompts | `prompts/session.ts` |
| Tests | `eval/session.test.ts`, `db/tests/workspaces.test.ts` |

A session packs linked sources (tasks, files, Classroom items as wired), produces a quoted summary, then a plan. Chat/plan model tag is `ollamaChatModel` when set.

### 6.2 Start kit / study mode

| Piece | Location |
| --- | --- |
| Schema | `db/migrations/019_start_kit.sql` |
| Shared | `shared/startKit.ts` |
| Tests | `eval/startKit.test.ts`, `db/tests/startKit.test.ts` |

Checklist, outline, and skeleton for a session. Intended for study-mode packing of PDFs / notes / coursework.

### 6.3 Screen Help pointer (Guide)

| Piece | Location |
| --- | --- |
| AX frame math | `shared/axFrames.ts` |
| Overlay window | `electron/pointer.ts`, `src/overlay/PointerOverlay.tsx`, `src/overlay/pointer.html`, `src/overlay/pointerMain.tsx` |
| Screen Help service | `electron/services/screenHelp.ts` |
| Prompts | `prompts/screenHelp.ts` |
| Helper protocol / Context | `shared/helperProtocol.ts`, `native/mac-helper/Sources/Helper/Context.swift` |
| Tests | `eval/axFrames.test.ts`, `eval/guidePointer.test.ts`, `src/overlay/PointerOverlay.test.tsx` |

The pointer is drawn over the Accessibility frame. It does not issue clicks. Hold-hotkey behaviour is in `electron/holdGesture.ts` plus overlay/main wiring.

### 6.4 Voice orchestrator

| Piece | Location |
| --- | --- |
| Orchestrator | `electron/services/voice.ts` |
| Intent parse | `shared/voiceIntent.ts` |
| Speech helper | `native/mac-helper/Sources/Helper/Speech.swift`, `electron/services/speech.ts`, `electron/services/liveSpeech.ts` |
| Speak-back | `electron/services/speak.ts` |
| Docs | `docs/voice.md` |
| Tests | `eval/voiceIntent.test.ts` (modified), plus existing voice tests |

Hold-to-talk routes to Notice / Help / Do instead of only creating a quick-add task.

---

## 7. Models in the running app

| Setting | Field | Default recorded in `shared/types.ts` | Role |
| --- | --- | --- | --- |
| Extract | `ollamaModel` | `qwen3:4b-instruct-2507-q4_K_M` | Task extract (paper default) |
| Help & chat | `ollamaChatModel` | empty string → falls back to extract model | Chat, plan, screen Help |
| Settings UI | `src/settings/pages.tsx` | two fields: Extract vs Help & chat | User can set Help to `qwen3:8b` |

Router: `electron/services/ai.ts` (`viaOllama`). Purposes `extract` | `enrich` use `ollamaModel`. Purposes `chat` | `screen` use `ollamaChatModel` when non-empty.

Smoke on this Mac (19 Dec, already-pulled tags, think off): 4B instruct ~96 tok/s, one extract ~4.1 s @8K; 8B ~52 tok/s, ~9.8 s. Full ladder notes: `research/decisions/model-ladder.md`. The 400-email research grid was **not** rerun on 8B as the app extract default.

Frontier Gemini is **eval-only** (`eval/gemini.ts`), public 400, key in gitignored `.env`. The app extract path does not send mail to Gemini.

---

## 8. IPC, overlay, and main-process wiring

Touched in this round:

- `shared/ipc.ts` — new channels for actions, sessions, skip, briefing, pointer, Classroom, file index, undo.
- `electron/preload.ts` — exposes those channels to the overlay.
- `electron/main.ts` — registers handlers; pointer window; voice; Classroom sync.
- `electron/overlay.ts` — panel + pointer overlay.
- `src/overlay/Panel.tsx` / `Panel.test.tsx` — session, briefing, dry-run, skip, unverified row.
- `src/overlay/TaskRow.tsx` — authority badge.
- `src/settings/App.tsx` / `pages.tsx` — chat model, Classroom, linked folders as wired.
- `src/dev/fixtures.ts` / `mockAmbient.ts` — fixtures for the new surfaces.
- `electron/qa.ts` / `shared/qaPolicy.ts` — QA hooks for the new paths.
- `electron.vite.config.ts` — pointer entry.

---

## 9. Migrations added this round

| ID | File | Tables / columns (purpose) |
| --- | --- | --- |
| 016 | `db/migrations/016_authority.sql` | Authority on tasks |
| 017 | `db/migrations/017_action_log.sql` | Action log for dry-run / undo |
| 018 | `db/migrations/018_workspaces.sql` | Workspaces / session packs |
| 019 | `db/migrations/019_start_kit.sql` | Start kit rows |
| 020 | `db/migrations/020_skip_log.sql` | Skip / why-not-added |
| 021 | `db/migrations/021_file_index.sql` | Linked-folder file index |
| 022 | `db/migrations/022_classroom.sql` | Classroom courses / work / submissions |

Runner: `electron/services/migrations.ts`.

---

## 10. Eval harness that lives with the app

These scripts import production extract / authority. Datasets and run jsonl live under `research/`.

| Script | Role |
| --- | --- |
| `eval/laundering.ts` | Run extract + ask-phishing on a corpus |
| `eval/launderingScore.ts` | Score a finished jsonl vs gold |
| `eval/laundering-authority.ts` | Replay the gate on finished runs |
| `eval/laundering-prepare.ts` / `launderingPrep.ts` | Build the 400-email set |
| `eval/gemini.ts` | Gemini 2.5 Flash client (public set) |
| `eval/authorityScore.ts` | Gate metrics |
| `eval/loadEnv.ts` | Load gitignored `.env` (`GEMINI_API_KEY`) |

Defaults after this push: `--corpus research/corpus/pilot-labelled.jsonl`, runs under `research/runs/laundering/`.

`.env.example` at repo root documents `GEMINI_API_KEY` (empty). Do not commit `.env`.

---

## 11. How to run the app (isolation)

```text
./dev setup          # first time: pinned Node into .local/node, npm ci
./dev ollama start   # port 11435, models in .local/ollama/models
./dev npm test
./dev npm run dev
```

Packaged launch: `./dev packaged` only. After a run: `./dev doctor` (nothing outside the repo).

Ollama tags used in development on this machine included `qwen3:4b-instruct-2507-q4_K_M` (2.5 GB) and `qwen3:8b` (5.2 GB). 27B-class tags were inspected in the library and not set as defaults.

---

## 12. Human steps that are not in git

| Item | State |
| --- | --- |
| Google Cloud Console Classroom scopes on the OAuth client | Requires the owner to add scopes and reconnect |
| Settings → Help & chat model = `qwen3:8b` | Code supports it; default Help field is empty (same as extract) |
| Live click-through demo of pointer / dry-run / Classroom in a packaged build | Not recorded in this inventory |
| Private Gmail / Calendar tokens | Stay in gitignored app data under `.local/` |

---

## 13. What is not in the product tree

| Item | Where it lives instead |
| --- | --- |
| Gold 400, run jsonl, paper, degree report, protocol | `research/` |
| Gemini API key | gitignored `.env` |
| Enron full mailbox tarball | excluded (`research/corpus/raw/enron/*.tar.gz` in `.gitignore`) |
| Freefall checkout / Keychain / `~/Library` install | Not present |
| Drive connector / Gemini Live | Not present |

---

## 14. File list — new in this round (untracked at handoff time)

**DB:** `016_authority.sql` … `022_classroom.sql`; tests `actions.test.ts`, `startKit.test.ts`, `undoAndSkip.test.ts`, `workspaces.test.ts`.

**Electron:** `pointer.ts`; services `actions.ts`, `courseStore.ts`, `fileIndex.ts`, `integrations/classroom.ts`, `screenHelp.ts`, `session.ts`, `skipStore.ts`, `speak.ts`, `voice.ts`, `workspaceStore.ts`.

**Shared:** `actions.ts`, `authority.ts`, `autoAdd.ts`, `axFrames.ts`, `briefing.ts`, `classroom.ts`, `fileIndex.ts`, `officeXml.ts`, `session.ts`, `skipLog.ts`, `startKit.ts`.

**Overlay:** `BriefingCard.tsx`, `DryRunCard.tsx`, `PointerOverlay.tsx`, `SessionPanel.tsx`, `SkipList.tsx`, `pointer.html`, `pointerMain.tsx`.

**Native:** `native/mac-helper/Sources/Helper/Pdf.swift`.

**Prompts:** `prompts/screenHelp.ts`, `prompts/session.ts`.

**Eval (new):** authority / laundering / gemini / session / startKit / actions / axFrames / briefing / classroom / autoAdd / officeXml / loadEnv / guidePointer.

Modified surfaces (not an exhaustive line list): `extract.ts`, `gmail.ts`, `ai.ts`, `ollama.ts`, `taskStore.ts`, `sync.ts`, `googleAuth.ts`, `main.ts`, `preload.ts`, `Panel.tsx`, `TaskRow.tsx`, `settings/pages.tsx`, `shared/types.ts`, `shared/config.ts`, `shared/ipc.ts`, `docs/google-setup.md`, `docs/voice.md`, `.gitignore`.
