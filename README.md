# AmbientMind

A local assistant that sits in the corner of your screen. It finds things you
need to do in Gmail, Calendar, Classroom and Reminders, keeps them in a small
orb, and can talk, point, or carry out a short desktop command. The model runs
on your own computer: no AmbientMind server, no account, no analytics.

Say **Ambi**, or press a shortcut, and ask. Short lines such as “open Safari”
or “scroll down” run immediately. Ordinary talk is answered. A real task is
saved as a task. Wrapper words stay out.

<p align="center">
  <img src="docs/screenshots/panel.png" alt="The task panel: overdue mail, a calendar prep task, and later items, each with where it came from" width="420">
</p>

## What it does

- **Finds tasks in your mail.** New Gmail is read by a local model. Each task
  keeps a deadline, a priority, and the sentence it came from. Newsletters and
  receipts are filtered out before any model sees them. A phishing gate blocks
  fake delivery and password lures instead of turning them into tasks.
- **Prepares you for meetings.** Calendar events become “prepare for…” tasks,
  due an hour before they start. On a Mac it can also read Apple Calendar and
  keep Apple Reminders in step.
- **Classroom and files.** Google Classroom coursework with a due date becomes
  a task. You can link a course folder so Help can read the brief and PDFs on
  this computer.
- **Quick Capture.** Press a shortcut and type or speak. “Call Priya about the
  contract tomorrow at 5pm asap” becomes a task due tomorrow at 5 PM, marked
  urgent. “Gym every Monday and Wednesday at 7am” becomes a repeating rule.
- **Wake word.** Turn on Settings → Capture → **Wake word** and say **Ambi**.
  A notch drops from the top of the screen, shows the words as they are heard,
  then the reply. The conversation stays open until you say “that’s all” or
  click the notch.
- **Chat.** Ask what’s urgent, or tell it what to change: “push the slides to
  tomorrow morning”. It only changes tasks you name, and it shows exactly what
  it changed.
- **Screen, Guide, and Drive.** “Where is that button?” points and never
  clicks. Drive can press, type, or scroll after the mode you picked. Screen
  reading stays off until you turn it on.
- **Memory.** Say “remember that I teach CS50 on Tuesdays”, or write About me
  in Settings. Facts stay on this computer. The model does not invent a
  profile of you.
- **Learns from deletions.** Tasks you keep deleting stop coming back.
  Everything it has learned is listed in Settings with an undo.

<p align="center">
  <img src="docs/screenshots/quick-capture.png" alt="Quick Capture turning a sentence into a task with a time, priority and person" width="640">
</p>

## Talk to it

Hold-to-talk still works: **⌃⌥Space** on a Mac, **Ctrl+Shift+A** on Windows.
Turn on the wake word if you want to start with **Ambi**. Audio is transcribed
on this computer and is not stored.

<p align="center">
  <img src="docs/screenshots/notch.png" alt="The Ambi notch hearing “buy milk tomorrow”" width="460">
  &nbsp;
  <img src="docs/screenshots/notch-reply.png" alt="The Ambi notch after adding Buy milk" width="460">
</p>

What happens after you speak:

| You say | What it does |
| --- | --- |
| “open Safari” / “scroll down” | Instant grammar. No model. |
| “buy milk tomorrow” / “remind me to call my friend in 20 minutes” | Adds a short task. Time is kept. |
| “remind me to brush my teeth at 10 PM every day” | Saves a daily reminder, not a one-off. |
| “Hi” / “what is the time?” / “how many tasks?” | Replies. Does not add a task. |
| “what do you know about me?” | Reads the name, About me, role, and facts you saved. |
| “remember that I like tea” / “forget tea” | Stores or drops a fact. |
| “turn on Bluetooth” / “turn off Wi-Fi” | Changes the radio, or opens the system pane if it cannot. |
| “where is that button?” | Guide points. Never clicks. Needs Read the screen. |
| “check my mail” / “search the web for …” | Mail stays local. A web search waits for you to approve. |

Spoken replies are off until **Speak replies**. Full voice notes are in
[docs/voice.md](docs/voice.md).

<p align="center">
  <img src="docs/screenshots/settings-capture.png" alt="Settings, Capture: wake word Ambi, desktop mode, and Read the screen off by default" width="720">
</p>

## Notice, Help, Do

The overlay has three jobs.

**Notice** keeps the list honest. Mail suggestions wait for you unless a
measured rule lets a trusted sender through. A daily briefing names what is
due. The skip list says why a message did not become a task.

**Help** explains the work in front of you. “Help me with Mario” opens a
session: the brief, quoted constraints, a plan, and a start kit of headings
and checklists. Study mode will not write the graded answer.

**Do** is for writes and desktop actions. Opening a URL, writing a file, or
pressing a control shows a dry-run card first, unless the action is on the
short auto-safe list. Esc stops. Undo puts the last change back.

<p align="center">
  <img src="docs/screenshots/briefing.png" alt="Daily briefing: one task due today, and a study-mode close" width="520">
  &nbsp;
  <img src="docs/screenshots/dry-run.png" alt="Dry-run cards waiting for Approve before opening mail or writing a file" width="520">
</p>

<p align="center">
  <img src="docs/screenshots/session.png" alt="A work session for CS50 Mario: pack, quoted constraints, plan, and start kit" width="400">
  &nbsp;
  <img src="docs/screenshots/guide.png" alt="Guide pointing at Submit without clicking" width="520">
</p>

Desktop mode is in Settings → Capture:

| Mode | What it is allowed to do |
| --- | --- |
| **Dry-run** | Describe the command. Nothing moves. |
| **Background** | Act without moving the pointer. Default. |
| **Drive** | May move the pointer, then press, type, or scroll. |
| **Guide** | Point, circle, or highlight. Never clicks. |

Password managers and password fields are never read or filled.

## Chat and memory

Chat answers from the list on this computer. If it changes a task, the reply
names the change.

<p align="center">
  <img src="docs/screenshots/chat.png" alt="Chat answering what's urgent, then moving one task and adding another" width="460">
</p>

Memory is explicit. The model does not decide what to keep about you.

- Settings → General: your name and **About me**
- Settings → Memory: role, and every fact you asked it to remember
- Say “remember that …”, “forget …”, or “I’m a student”

When you ask something later, chat sees a short pack: role, About me, and up
to five facts that share words with the question. “What do you know about
me?” dumps that store. Nothing is inferred in the background.

<p align="center">
  <img src="docs/screenshots/settings-memory.png" alt="Settings, Memory: teacher role and two facts you asked it to remember" width="720">
</p>

## Privacy

- Mail, tasks, voice, screen text, and memory stay on your computer. Gmail is
  read with read-only access, straight from Google. Calendar is read-only too,
  unless you choose to put recurring tasks in their own Google calendar.
- The model is Ollama on `127.0.0.1`, or on a Mac also Apple’s on-device
  model. No prompt goes to a cloud AI.
- Speech and text-recognition models download once, the first time they are
  needed. While Wake word is on, the mic stays open; audio is not written to
  disk.
- Settings → Privacy lists every request that left your computer. Settings →
  Your data shows what is kept and lets you export it, forget part of it, back
  it up encrypted, or erase everything.
- **Pause AI** stops all reading for an hour, until tomorrow, or until you
  resume.

<p align="center">
  <img src="docs/screenshots/settings-privacy.png" alt="Settings, Privacy: where your data goes, including Memory in the sidebar" width="720">
</p>

Read the full [privacy policy](PRIVACY.md) and [terms](TERMS.md).

## macOS and Windows

The overlay, Gmail, Google Calendar, Classroom, Quick Capture, wake word,
chat, memory, recurring tasks, notifications and Settings work on both. A
signed Swift helper covers Mac-only system APIs. A PowerShell UI Automation
helper covers Windows Guide and Drive.

| | macOS | Windows |
| --- | --- | --- |
| Model | Apple Intelligence (macOS 26) or Ollama | Ollama |
| Apple Calendar, Reminders (two-way), your contact card | Yes | No |
| Voice | Apple speech or Whisper | Whisper |
| Wake word | Yes, after you turn it on | Yes, after you turn it on |
| Screen capture | Focused window via Accessibility, then OCR | Display OCR |
| Guide / Drive | Accessibility frames | UI Automation |
| Bluetooth / Wi-Fi | Helper, then System Settings | Helper / netsh |
| Quiet during calls and full-screen apps | Yes | No |
| Default shortcuts | ⌃⌥Space, ⌃⌥S, ⌃⌥C | Ctrl+Shift+A, S, C |
| Package | `.dmg` / `.zip` (Apple silicon) | NSIS installer (x64) |

Screen reading is off until Settings → Capture → **Read the screen**. Details
are in [docs/screen-capture.md](docs/screen-capture.md).

## Getting started

### Requirements

- macOS on Apple silicon, or Windows 11 x64.
- [Ollama](https://ollama.com) with the task and memory models, unless you use
  Apple Intelligence for everything on a Mac:

  ```sh
  ollama pull qwen3:4b-instruct-2507-q4_K_M
  ollama pull nomic-embed-text
  ```

- A Google OAuth client of your own, which takes about ten minutes. See
  [Connecting Google](docs/google-setup.md).

<p align="center">
  <img src="docs/screenshots/settings-ai.png" alt="Settings, AI and Models: Apple Intelligence, Ollama, extract and chat models" width="720">
</p>

<p align="center">
  <img src="docs/screenshots/onboarding.png" alt="Onboarding: Meet AmbientMind" width="520">
</p>

### Run from source

Everything the project installs stays inside this folder: the pinned Node
version, npm caches, app data, the Ollama models and build output all live in
`.local/`. The `./dev` wrapper sets that up. Use it for every command on macOS.

```sh
./dev setup              # Node from .node-version into .local/node, then npm ci
./dev ollama start       # a project-only Ollama on 127.0.0.1:11435
./dev ollama pull qwen3:4b-instruct-2507-q4_K_M
./dev ollama pull nomic-embed-text
./dev npm run helper     # Mac only: build the Swift helper
./dev npm run dev        # run the app
```

Windows has no `./dev`. Install the Node version in `.node-version`, then use
`npm ci` and `npm run dev`. App data goes to `%APPDATA%\AmbientMind`.

First launch walks through privacy, sources, permissions, the model, and
shortcuts. Then:

1. Connect Google if you want mail and calendar tasks.
2. Press the Quick Capture shortcut, or turn on Wake word and say **Ambi**.
3. Leave Read the screen off until you want Guide or “what’s on my screen?”.

Useful commands:

| Command | What it does |
| --- | --- |
| `./dev npm test` | Logic, database and UI tests |
| `./dev npm run typecheck` | TypeScript |
| `./dev npm run gallery` | Every screen and state with mock data, at http://localhost:5199/gallery/ |
| `./dev packaged` | Launch the packaged Mac build with its data in `.local/data` |
| `./dev doctor` | Check that nothing was written outside the folder |

### Build for distribution

```sh
./dev npm run dist:release -- --mac    # or --win, on Windows
```

Release builds compile out every developer override, set the Electron fuses
and write to `.local/release-public/`. Only distribute these. `npm run dist`
makes a development build that trusts its launch environment. See
[SECURITY.md](SECURITY.md#release-builds-and-development-builds).

## How it works

An Electron app (React, Tailwind, TypeScript), with SQLite and sqlite-vec for
tasks and learned examples. Models are reached through Ollama's HTTP API or,
on a Mac, through the helper. Extraction is grammar-constrained, so the model
can only answer in the task schema, and code checks every task against the
text it came from.

Spoken lines take this path:

1. Instant grammar for short desktop commands.
2. Device and task-list questions answered in code.
3. Daily reminders and remember/forget stored without a model.
4. Anything else goes to the local model, then code carries the decision out.

[docs/SYSTEM.md](docs/SYSTEM.md) covers the design: the model choices, prompts,
retrieval, data model, pipelines and the failures that shaped them.
[docs/voice.md](docs/voice.md) covers speech, the wake word, and the routes
from one utterance.

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).
The November 2026 audit and its fixes are in
[docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md).

## License

[MIT](LICENSE) © Suraj Singh Shekhawat. Third-party licences are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Opensky, Freefall, and NOCA
licence notes are in [third_party/README.md](third_party/README.md).
