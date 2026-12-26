# FreeFall vs AmbientMind (checked 17 Dec 2026)

> **26 Dec 2026:** Computer-use is now **in scope** as a curated AmbientMind Drive layer (named AX press, on-device, always confirm). We still do **not** install Freefall. See [computer-use-plan.md](computer-use-plan.md).

**Repo:** https://github.com/walidboulanouar/freefall (MIT, v0.3.0 the same day).  
**Pitch:** open-source OpenAI Skydive. Voice + live screen → click, type, scroll. Any model (OpenAI / Anthropic / Gemini / Ollama). Safety gate in code; Esc twice stops it.

## What it actually is

A **computer-use** agent: ScreenCaptureKit frames + microphone → planner writes `click` / `type` / `press` → Accessibility injects input. Screen is streamed to whichever model you pick (often cloud). It writes `~/Library/Application Support/Freefall` and keys in the login Keychain.

That is “talk, it clicks.” It is not “read my mail locally and keep a work session.”

## What AmbientMind already decided to be

From `WORK_COMPANION_PLAN.md` A3: **Notice / Help / Do**.

- Notice = extract tasks from mail/calendar/Classroom (built).
- Help = work session, context pack, plan, start kit (the “overall” product).
- Do = **typed** actions (calendar, reminders, open a file, draft an email). Risky ones ask first.

The research paper is **obligation laundering** (RQ1–RQ3). FreeFall does not measure that and does not implement an authority gate on mail.

## Do not replace AmbientMind with FreeFall as the new base

| | FreeFall | AmbientMind |
| --- | --- | --- |
| Job | Drive the GUI like a user | Know your work from mail/Classroom and help *that* |
| Privacy | Frames go to the planner model | Inbox stays on the Mac; `./dev` isolation |
| Thesis | Another Skydive clone | Measured laundering + a gate |
| This work Mac | App data + Keychain **outside** `~/AmbientMind` | Forbidden by isolation rules |

Installing the DMG / `install.sh` on this machine would leak traces outside the repo (`./dev doctor` would fail). A reference clone, if any, belongs in `.local/` only, never as the app you ship to faculty.

## What is worth stealing later (product track, not the paper)

Map onto D0.8 (action layer), not a fork:

- **Dry-run overlay** before an action (show where it would click / what it would send).
- **Risk confirmation in code** before send / delete / pay / password, not left to the model.
- **Esc / undo** as a hard stop.
- **Guide mode:** point at a control via Accessibility (AmbientMind’s helper already reads the front window). That is “where is the export button?”, not free-form clicking across the desktop.

Do **not** add unbounded mouse control. The plan already refused free-form clicking; FreeFall is exactly that product.

## Recommendation

Keep AmbientMind as the base. Finish the laundering paper and the authority gate. If the demo needs “help me on this screen,” add **one** hotkey path: read this window + typed actions, optionally a dry-run pointer. Treat FreeFall as a reading list, not a rewrite.
