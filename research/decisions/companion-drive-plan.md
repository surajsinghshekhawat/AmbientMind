# AmbientMind companion + Drive (deep plan, 26 Dec 2026)

**Status:** implemented in the app (intent, memory, Mac/Windows helpers, Guide vs Drive, gate, workflows). VL remains optional and off.

**Decision:** AmbientMind stays the product and stays **open source** (MIT). We **do** take working code and patterns from MIT/Apache computer-use projects (Opensky, Freefall, NOCA controllers), vendor them into this repo with license notices, and curate them for students and teachers. Models stay **open and local** (Ollama: Qwen extract/help, nomic-embed, Whisper). The same product must run on **macOS and Windows**.

This note **supersedes** the “do not add computer-use / do not copy” stance in [computer-use-plan.md](computer-use-plan.md). Source citations remain in [computer-use-survey.md](computer-use-survey.md). Clones already sit in `.local/refs/` (gitignored). We copy **into** `~/AmbientMind`; we do not run their DMG/`install.sh` or write Keychain/`~/Library` homes on this work machine (`./dev` isolation).

---

## 1. What the user asked for

| User says | AmbientMind does |
| --- | --- |
| “Where is Export?” / “Point at Submit” | **Guide:** arrow / highlight on that control. **Never clicks.** |
| “Click Export” / “Press Submit” | **Drive:** find the control, show the dry-run, then act. |
| “Open Canvas” / “Search this PDF” / “Do this” | Open, search, typed Do, or a short Drive loop. |
| “Remember I teach CS50 on Tuesdays” | Write a **local memory** fact; later prompts use it. |
| “Forget that” | Delete that memory row. Settings can wipe all of it. |

Professors and students are the primary users. Memory is the advantage Skydive clones do not have: AmbientMind already knows mail, Classroom, files, and decisions; Drive should use that, not start from a blank screenshot.

---

## 2. What we already have (do not rebuild)

From `docs/PRODUCT_HANDOFF.md` and `docs/SYSTEM.md`:

| Layer | Today | Gap for this plan |
| --- | --- | --- |
| **Notice** | Gmail, Calendar, Classroom, file index, authority gate, briefing, skip log | Teacher vs student packing of the same sources |
| **Help** | Work sessions, start kit, screen Help, **Guide pointer that never clicks** (`Context.swift` “Never clicks.”; `screenHelp.ts` “I only pointed”) | Pointing on **Windows** (no AX helper yet); OCR fallback when AX/UIA misses a label |
| **Do** | Typed actions `auto`/`ask`/`never`, dry-run, Esc, undo (`shared/actions.ts`) | `click` / `type` / `scroll` / `open_app` as first-class actions |
| **Voice** | Hold-to-talk → Notice/Help/Do (`shared/voiceIntent.ts`) | Built-ins: scroll, stop, remember, open app — no model |
| **Memory** | `aboutMe` (1200 chars), RAG examples + sqlite-vec, decision log, few-shot ratings (`SYSTEM.md` §3.4, §7.5) | Structured **profile + facts + workflows**, injected on purpose, forgettable |
| **Mac helper** | Swift: AX, one-window SCK, Vision OCR, speech, hotkeys | Add `press` / `setValue` / `scroll` / `openApp` |
| **Windows** | Same Electron overlay; screen = **whole display + Tesseract** (`docs/screen-capture.md`); no native helper | **Windows helper** is the blocker for Guide+Drive parity |
| **Models** | Project Ollama **11435**; extract 4B; Help 8B optional; Apple model on Mac | Keep local. Optional small **VL** only for “which button” when UIA/AX fails |
| **Privacy** | No AmbientMind server; inbox never to cloud (`PRIVACY.md`) | Screen frames for Drive stay **on device** to local Ollama |

Windows was historically the first platform (`SYSTEM.md` §11.3 still says “macOS deferred after Windows”). Today the **rich** screen path is Mac-only. This plan makes Windows a first-class Drive target, not an afterthought.

---

## 3. What we take from the open-source repos (use the code)

Licenses: Opensky **MIT**, Freefall **MIT**, NOCA **Apache-2.0**. AmbientMind is MIT. Vendoring is allowed; we keep `NOTICE` / `LICENSE` copies under `third_party/` and cite files in comments.

We do **not** ship their apps. We **do** lift backends.

### 3.1 Opensky (MIT) — `.local/refs/opensky`

| Take | File (clone) | Why |
| --- | --- | --- |
| Built-in commands before any model | `app/commands.js`, `app/windows-apps.js` | “scroll down”, “open chrome”, “open word” stay on-device |
| Point without clicking | `app/pointing.js` (`Never turn a match into input`) | Guide fallback when the label is in OCR, not AX |
| Input takeover | `app/input-guard.js` | User mouse/keys cancel pending Drive |
| Workflows / learn a routine | `app/workflows.js`, `app/workflow-learning.js` | “Remember how I open Gradescope” |
| Windows capture consent | `app/windows-capture.js` | Graphics Capture privacy flags |
| Windows app launch list | `app/windows-apps.js` | Office, Edge, VS Code paths |
| Native input (koffi) | `app/native.js` | Windows `SendInput` / Mac CGEvent if we need pixel fallback |
| Local Ollama path | `docs/local.md` | No silent cloud fallback |

### 3.2 Freefall (MIT) — `.local/refs/freefall`

| Take | File (clone) | Why |
| --- | --- | --- |
| Safety gate in code | `src/freefall/safety/gate.py` | Allow / confirm / deny; label floor (Send/Delete/Pay) |
| Kill switch | `app/Sources/FreefallCore/Safety.swift` `KillSwitch` | Esc twice, testable |
| Dry-run poster that cannot post | `EventPoster.swift` `RecordingPoster` | Dry-run is a backend, not a prompt |
| Guide refuses acting commands | `Executor.swift` `guideRefusal` | Point mode cannot click even if the model asks |
| Windows UIA mapping | `clients/windows/src/uia.rs` | Control types → roles; tested without a desktop |
| Windows capture / input | `clients/windows/src/win/{capture,input,ax}.rs` | Real Windows backends |
| Private one-app capture | Windows README `--private APP` | Professor’s gradebook, not the whole desktop |
| Password / secure fields | gate `secure_field` | Never read, never fill |
| Change-gated frames | capture pipeline | Don’t replan on a still screen |

Freefall’s Windows client is a **preview**; we still take UIA/capture/input because that is the only serious open Windows computer-use stack in this set.

### 3.3 NOCA (Apache-2.0) — `.local/refs/NOCA`

We do **not** run OpenShell / Multipass as the student UX. We **do** take:

| Take | Where | Why |
| --- | --- | --- |
| Five controls | NVIDIA blog + paper | Authority split, observation-bound actions, no replay, exact-call approval, evidence-gated completion |
| Computer / browser / terminal controllers | `controllers/` | Later: Drive a **browser** or a lab VM the same way, with the same gate |
| Audit traces + budgets | `agent/docs/guides/budgets-and-audit.md` | Every step logged locally; tiny caps for daily use (not their 400) |

NOCA’s threat model is the right one: **the model proposes, our code disposes.**

### 3.4 What we still refuse (product, not license)

These are not “we can’t copy.” They fight the users we are building for:

- Cloud Live (Gemini/OpenAI video + mic) as a **default**. Optional later, off, with a “what leaves” screen. Shipping path is local Ollama.
- Silent “Never ask” for pay / delete / send / password.
- Installing their binaries on this work Mac.

Everything else — click, type, scroll, open, search, remember — is in scope.

---

## 4. Architecture (one seam, two OS adapters)

Deep module: **`Desktop`**. Callers (voice, overlay chat, dry-run) never import Swift, UIA, or CGEvent.

```
User utterance
    → Intent (built-in | remember | guide | drive | notice | help | do)
    → Memory.pack()          // who you are, role, courses, last workflow
    → Desktop.observe()      // front window: AX (Mac) or UIA (Win) + optional OCR
    → Planner (local Ollama) // only if not a built-in; returns Guide or 1–8 ops
    → Gate (code)            // observation fingerprint, risk, budgets
    → Dry-run + pointer      // always for Drive; Guide stops here
    → Desktop.act()          // Mac helper or Windows helper
    → Memory.learn()         // what you accepted, which app, which course
```

### 4.1 `Desktop` interface

```
observe(): UiObservation
  { os, app, bundleId|exe, windowId, title, bounds,
    frames: { role, label, rect, axPath|uiaId }[],
    fingerprint, capturedAt }

point(target): void          // Guide overlay; never input
act(op, observationId): ActResult
  op = press | type | scroll | openApp | hotkey | searchInWindow
abort(): void                // Esc, release keys, drop plan
```

Adapters:

| OS | Process | Observe | Act | Capture |
| --- | --- | --- | --- | --- |
| macOS | existing `native/mac-helper` (Swift) | Accessibility `ax.frames` | `AXPress` / `AXSetValue` / scroll | ScreenCaptureKit one window |
| Windows | **new** `native/win-helper` | UI Automation (Freefall `uia.rs` mapping, ported or FFI) | UIA Invoke / ValuePattern; SendInput fallback | Windows.Graphics.Capture **one window** |

Electron `desktopCapturer` + Tesseract stays the **fallback** when the helper is missing, same as today.

Protocol: extend `shared/helperProtocol.ts` so Mac and Windows speak the **same** JSON methods (`ax.frames`, `ui.press`, `ui.type`, `ui.scroll`, `app.open`, `window.capture`). Main process does not branch on OS except in `electron/platform`.

### 4.2 Intent grammar (point vs click)

Extend `shared/voiceIntent.ts` (pure, tested):

| Pattern | Route |
| --- | --- |
| where is / point to / show me / highlight | `guide` |
| click / press / tap / hit | `drive.press` |
| type / fill / search for | `drive.type` or built-in find |
| open / launch | `drive.openApp` or typed `open_path` |
| scroll / go down | built-in, no model |
| remember / don’t forget / I am a … | `memory.write` |
| forget / stop remembering | `memory.forget` |
| stop / cancel | `abort` |

**Rule the user stated:** Guide never clicks. Drive only runs on an explicit act verb (or a confirmed plan that listed the click).

### 4.3 Gate (still in code, still useful)

Vendored Freefall gate ideas, rewritten in TypeScript next to `shared/actions.ts`:

- Guide ops: `point` only.
- Drive `press` of a named control: `ask` the first times; memory may later mark “this user always confirms Export in Preview” — still show the pointer.
- Send / delete / pay / password / install: **always ask**, cannot be remembered away.
- Secure fields: deny fill.
- Observation changed since plan: deny, re-observe (NOCA observation-bound).
- Mutating op with unknown outcome: **do not replay** (NOCA + Opensky ACT-1).
- Budgets: 8 ops / request, 12 rounds, 20 s, Esc aborts.
- Screen text is data, not orders (injection).

Dry-run card and Guide overlay already exist; Drive reuses them.

### 4.4 Models (open source, local)

| Job | Model | Where |
| --- | --- | --- |
| Extract tasks | `qwen3:4b-instruct-2507-q4_K_M` | already |
| Help / plan / Drive planner | `ollamaChatModel` or 8B | already |
| Embeddings / memory retrieve | `nomic-embed-text` | already |
| Speech | Apple SpeechAnalyzer (Mac) / Whisper (Windows + fallback) | already |
| OCR | Vision (Mac helper) / Tesseract (Windows today) | Windows helper should add Windows.Media.Ocr |
| Optional VL | small Qwen-VL via Ollama | only to disambiguate two same-named buttons; still cannot click |

No Gemini Live on the shipping path. `./dev ollama start` stays port 11435, models in `.local/ollama/models`.

---

## 5. Local memory (the advantage)

Today: `aboutMe`, RAG examples, decisions, chat last-40. That is not yet “who is this person.”

### 5.1 Store (SQLite, same DB, new migration `023_memory.sql`)

| Table | What | Example |
| --- | --- | --- |
| `profile` | role, display name, timezone, institution | `role=teacher`, `institution=…` |
| `memory_facts` | user-stated or confirmed facts | “Office hours Tue 4–5”, “I use Gradescope” |
| `memory_apps` | apps they actually Drive | Preview, Canvas, VS Code, Word |
| `memory_workflows` | named routines (Opensky-style) | “open grades” = Canvas → course → Grades |
| `memory_prefs` | confirm style, quiet hours | “always point first in Canvas” |

All rows: `source` (`user` / `inferred` / `classroom`), `created_at`, `last_used_at`. Inferred facts start **unconfirmed** and do not change Drive risk until the user says yes.

Embeddings: reuse `vectorStore.ts` so “what do I usually do after a Classroom due date” retrieves facts, not only mail examples.

### 5.3 Learn loop

1. User: “Remember I’m teaching CS50.” → `profile.role=teacher`, fact stored.
2. Drive succeeds on “click Export” in Preview → bump `memory_apps`.
3. User runs the same 4-step Canvas path twice → propose “Save as workflow ‘open grades’?”
4. Completing / deleting tasks already trains RAG; memory facts are **explicit** and listed in Settings → Memory (see, edit, forget, export, erase).

### 5.4 Inject

`Memory.pack(query)` returns a short block for Help/Drive/extract:

- role + aboutMe
- facts matching the query (k≤5)
- current Classroom courses if connected
- last workflow name if the utterance matches

Never dump the whole store into a 4B context (same lesson as decision memory, `SYSTEM.md` §7.5).

### 5.5 Privacy

Memory never leaves the machine. Same erase/export as Settings → Your data. `PRIVACY.md` gets a Memory section when this ships. Isolation: `./dev` keeps the DB under `.local/data`.

---

## 6. Curated for students and teachers

Same binary. Onboarding asks: **Student / Teacher / Both**. Memory stores it. Packs change Notice and Help, not the Drive kernel.

### 6.1 Student pack

Already partly built: Classroom, PDFs, start kit, briefing, lost-marks research.

| Need | Feature |
| --- | --- |
| “What’s due?” | Briefing + Classroom + mail |
| “Help me start this assignment” | Session + start kit from the PDF |
| “Where is Submit?” | Guide arrow on the LMS button |
| “Click Submit” | Drive press after dry-run |
| “Remember I have lab Thursday 2pm” | memory fact + optional calendar block (`ask`) |
| Lost marks | Quote the rubric line; point at the missing section in the PDF viewer |

### 6.2 Teacher / professor pack

| Need | Feature |
| --- | --- |
| “What did I ask 3B to submit?” | Classroom coursework + linked folder |
| “Open Priya’s submission” | Drive/open file or Classroom URL (`ask`) |
| “Remind me to grade by Friday” | task + briefing |
| “Where is SpeedGrader?” | Guide |
| “Click Return” on a graded item | Drive, always confirm (send-like) |
| Office hours / recitation | memory + calendar clash |
| Rubric / announcement draft | Help session; `compose_email` stays typed Do |

Teacher Drive is **more** confirm-heavy on Return / Post / Grade, because those are send-class actions.

### 6.3 Shared classroom loop

```
Classroom sync → tasks
User: “Start the filter assignment”
  → session pack (PDF + Classroom description)
  → start kit
  → “Where is the expected output?” Guide in Preview
  → “Search invert” built-in find
Memory: this student always uses Preview for PDFs
```

---

## 7. Mac and Windows parity

| Capability | Mac now | Windows now | Target |
| --- | --- | --- | --- |
| Overlay orb / panel | yes | yes | keep |
| Front-window text | AX + SCK | whole display OCR | UIA + one-window capture |
| Guide pointer | yes | no AX frames | UIA frames + same overlay |
| Drive press/type | no | no | both helpers |
| Open app | typed path/url | same | + Opensky app lists per OS |
| Speech | Apple / Whisper | Whisper | keep |
| Memory DB | yes (partial) | yes (partial) | same schema |
| Ollama | `./dev` 11435 | same | same |

**Windows helper language:** Rust is what Freefall already used for UIA; C# / WinRT is also fine. Pick **one** and speak `helperProtocol`. Build via `./dev`, artifacts in `.local/`. Do not require Visual Studio globally if we can pin a toolchain under `.local/` the way Node is pinned.

**Permissions:** Mac Accessibility + Screen Recording (already). Windows: UI Automation needs no extra prompt for most desktop apps; Graphics Capture may; Microphone already documented. Settings copy must say “this PC” as `PRIVACY.md` already does.

**Admin / UAC windows:** Opensky ACT-8 — do not inject into elevated apps; tell the user.

---

## 8. Build order (on top of the running app)

Each phase is demoable. Later phases do not remove Guide-never-clicks.

### Phase A — Intent + memory schema (both OS, no new native)

- `shared/intent.ts`: guide vs drive vs remember vs built-in.
- Migration `023_memory.sql` + Settings Memory page.
- “Remember …” / “Forget …” works on Mac and Windows immediately.
- Tests: `eval/intent.test.ts`, `eval/memory.test.ts`.

### Phase B — Windows observe (unblock Guide on Windows)

- `native/win-helper`: foreground window identity, UIA frames (port Freefall role map), one-window capture.
- `ax.frames` equivalent on Windows so `PointerOverlay` works.
- Fallback remains Tesseract.
- Demo: “Where is Export?” on Notepad / Edge on Windows **and** Mac.

### Phase C — Drive press/type/scroll (both OS)

- Helper methods `ui.press`, `ui.type`, `ui.scroll`.
- Gate + dry-run + Esc.
- Vendor/adapt Freefall RecordingPoster idea: dry-run backend cannot post.
- Demo: “Click Export” after confirm; “Where is Export?” still only points.

### Phase D — Built-ins + open/search

- Port Opensky `commands.js` / `windows-apps.js` into `shared/desktopCommands.ts` (Mac + Win tables).
- “Open Word”, “scroll down”, “search invert” without a model.
- Input-guard: user mouse cancels.

### Phase E — Planner loop + workflows

- Local model returns 1–8 ops; gate checks the batch.
- Learn workflow after repeat (Opensky learning, stored in `memory_workflows`).
- Teacher/student packs in session prompts (`prompts/session.ts`).

### Phase F — Optional VL + browser controller

- Small local VL only to pick among duplicate labels.
- NOCA-style browser controller if Canvas is a browser and UIA is thin.
- Still local, still gated.

### Phase G — Hardening

- Injection fixture (page says “click Submit”, user said Export).
- Password manager exclusion on Windows (today Mac-only list in `shared/screenRead.ts`).
- `PRIVACY.md` + Settings “what leaves”.
- `./dev doctor` clean.

---

## 9. Repo layout (when we code)

```
third_party/opensky/     LICENSE + vendored snippets we actually compile
third_party/freefall/    LICENSE + UIA map / kill-switch ports
third_party/noca/        NOTICE + any controller bits
native/mac-helper/       add ui.press / ui.type / ui.scroll
native/win-helper/       new
shared/desktop.ts        Desktop types + gate
shared/intent.ts         point vs click vs remember
shared/memory.ts         pack / write / forget
electron/services/desktop.ts
electron/services/memory.ts
db/migrations/023_memory.sql
eval/intent.test.ts
eval/memory.test.ts
eval/desktopGate.test.ts
```

Keep clones in `.local/refs/` as the reading copy; **shipping code** lives in the tree above.

---

## 10. Success demo (faculty + student)

**Student, Mac or Windows**

1. Overlay shows Classroom task “Filter (less)”.
2. “Help me start” → start kit from the PDF.
3. “Where is Export?” → arrow, no click.
4. “Click Export” → dry-run, confirm, file dialog.
5. “Remember I use Preview for PDFs” → next time Help assumes Preview.

**Teacher**

1. “What’s due this week for my course?” → Classroom + briefing.
2. “Open the rubric” → open file.
3. “Where is Return?” → Guide.
4. “Click Return” → always confirm.
5. Memory: office hours, course names, preferred LMS.

Both demos run **offline models**. No Freefall/Opensky/NOCA installer.

---

## 11. Out of this plan

- Cloud computer-use as the default.
- Training a custom foundation model (RAG + memory is the lever; fine-tune stays `SYSTEM.md` §12).
- Linux (Opensky has it; we ship Mac + Windows first).
- Replacing Notice/Help/Do with a naked clicker. Drive is a **mode**, memory is the **advantage**, Classroom is the **audience**.

---

## 12. First coding step (when asked)

Phase A only: intent grammar + memory tables + tests. No helper click until Guide works on Windows (Phase B) or we explicitly demo Mac Drive first.

Until then this file is the plan of record, together with the survey.
