# Computer-use survey: NOCA, Opensky, Freefall

**Date:** 26 December 2026  
**Job:** Primary-source analysis of three GitHub computer-use projects, for a student macOS overlay (AmbientMind) that already has Notice / Help / Do, dry-run, Esc, a Guide pointer that never clicks, typed actions with risk `auto` / `ask` / `never`, inbox never to cloud, and `./dev` isolation.  
**Clones (shallow, this machine only):** `.local/refs/NOCA`, `.local/refs/opensky`, `.local/refs/freefall`. Do not install any of them.  
**Not this note:** obligation-laundering RQs, a new product base, or a fork.

AmbientMind stays the product. This file is the cited source survey. The **product decision** (bounded on-device Drive, not a fork) is [computer-use-plan.md](computer-use-plan.md). An earlier Freefall-only check is [freefall-vs-ambientmind.md](freefall-vs-ambientmind.md) (17 Dec 2026).

Checked SHAs (shallow clones, 26 Dec 2026):

| Repo | SHA | Tag / version in tree |
| --- | --- | --- |
| [NVIDIA/NOCA](https://github.com/NVIDIA/NOCA) | `0807956d52a0da2664259973ceb5d1e9122dd00f` (23 Dec 2026) | Apache-2.0 toolkit, no app version |
| [saadkamal/opensky](https://github.com/saadkamal/opensky) | `76b63c743c322db1438a0385146a4b235feeb33e` (26 Dec 2026) | `package.json` **0.9.17** |
| [walidboulanouar/freefall](https://github.com/walidboulanouar/freefall) | `855d3eeb535fd69f07bb223c2dac695e5e71addf` (26 Dec 2026) | `pyproject.toml` **0.3.1** |

---

## What AmbientMind already is (the comparison frame)

From `research/WORK_COMPANION_PLAN.md` A3:

| Mode | Meaning |
| --- | --- |
| **Notice** | Extract tasks from mail / calendar / Classroom / (on request) screen |
| **Help** | Work session, context pack, plan, start kit; questions about the front window |
| **Do** | **Typed** actions (calendar, reminders, open a file, draft mail). Risky ones ask first |

Do-layer risk from the same plan: calendar block = ask once per plan; reminder = auto inside an accepted plan; open file/URL = auto when asked; new file = ask; email draft = ask (sending is always yours); delete / send / pay / share = **never** available to the model.

Privacy (shipping policy, `PRIVACY.md`): no AmbientMind server; mail and chat are read by project Ollama on loopback (`127.0.0.1` / `::1`) or Apple on-device; **no prompt is sent to a cloud AI**. Screen reading (`docs/screen-capture.md`) is on-request, Accessibility first, then one-window ScreenCaptureKit + Vision; password-manager bundles are refused before capture. Isolation: clones, caches, models stay under `~/AmbientMind`; `./dev doctor` must report nothing outside the repo. Freefall’s DMG / `install.sh` and Opensky’s “Open at login” would fail that rule.

OpenAI Skydive (official, not a clone): ChatGPT desktop computer-use. “Just tell it what you want, by speaking or typing,” it “click[s], type[s], and navigate[s] through your apps.” Rolled out in the ChatGPT desktop app on macOS to Pro users outside EEA / Switzerland / UK, and Business Premium globally; Windows added 18 Dec 2026. Source: [Meet Skydive](https://openai.com/index/meet-skydive/) (OpenAI, accessed 26 Dec 2026). Access guide: [learn.chatgpt.com/docs/features/skydive](https://learn.chatgpt.com/docs/features/skydive). Freefall and Opensky both market themselves as Skydive alternatives; that claim is theirs, not OpenAI’s.

---

## 1. NOCA (NVIDIA-Labs Open Computer Agent)

### What it actually is

A **research harness** for running computer-use agents against isolated target machines, not a student overlay and not a voice “talk, it clicks” app.

README (opening): “experimental toolkit for researchers studying secure computer use by AI agents across desktop applications, browsers and terminals.” You run a task on an isolated target, vary planning vs execution models, and inspect tool approvals, recorded actions and outcomes. NVIDIA OpenShell is the sandbox; the target is a separate machine; controllers act through the target user’s session.

Paper (arXiv:2612.29645, [abs](https://arxiv.org/abs/2612.29645), [HTML](https://arxiv.org/html/2612.29645)): “NOCA separates proposal from authority: models propose plans, actions, and completion assessments, while a task runtime outside the model decides which proposals take effect.” Authority is split across **host / agent sandbox / target**. Cite as Li et al., *NVIDIA-Labs Open Computer Agent (NOCA): Secure, Scalable Computer Use*, arXiv:2612.29645, 2026 (bibtex in NOCA `README.md`).

In-tree preview PDF: `whitepaper/noca-whitepaper-preview.pdf`. NVIDIA blog: [Five controls help keep computer-use agents within scope](https://research.nvidia.com/ai-security/five-controls-help-keep-computer-use-agents-within-scope).

Repo layout (`README.md` “What is in this repository”): Go **CLI** (VMs, sandboxes, router, tasks); Python **agent** in `agent/` (Pydantic AI; image `ghcr.io/nvidia/noca`); **VM services** (HTTPS computer / browser / terminal controllers); Fern docs in `hosted_docs/`. No model weights are bundled.

Benchmark table in the README is cloud-frontier, not laptop-local: OSWorld 1.0 Claude Opus 5.5 88.1% full success, etc. That is a research claim about the harness + those models, not a product default for AmbientMind.

### Architecture (capture → plan → act → stop)

```
operator CLI
    → OpenShell sandbox (agent: planner / executor / assessor)
    → host router :8090 (aliases → upstream models; credentials stay on host)
    → target VM HTTPS controllers (computer / browser / terminal)
    → recorded task state, approvals, events
```

Paper §3 (HTML): three model roles propose; a **deterministic orchestrator** holds authority. “No model output changes the task record until the orchestrator has checked it.” Planner → requirements + plan; executors choose tool calls; assessor judges requirements.

**Capture (macOS target).** Fail-closed ScreenCaptureKit + Quartz. Docs: `controllers/computer_controller/docs/macos-visual-adapter.md` lines 1–6: does not import the semantic provider, does not write screenshot files, does not fall back to PyAutoGUI. One-shot `SCScreenshotManager`; PNG/JPEG encoded in memory (same file, “Capture and cursor”). Native bindings: `controllers/computer_controller/platforms/macos/native.py` ~273–277 import Quartz, AppKit, ApplicationServices, **ScreenCaptureKit**. Coordinate spaces `capture_px` / `desktop_px` are a first-class contract (`agent/src/noca_agent/interaction_models.py`; paper visual-observations section).

**Act.** Specialized executor builds mouse / drag / scroll / key / Unicode `CGEvent` objects and posts **only** to `kCGHIDEventTap` (macos-visual-adapter.md, “Input evidence”). Accessibility is used narrowly to **prove keyboard focus** (`AXFocusedWindow` / `AXWindowNumber`), not to infer click targets. Ambiguous surfaces fail closed.

**Stop / control.** CLI task verbs: pause / stop / inject / respond / destroy (`docs/architecture.md` command table). There is no Esc-twice overlay kill switch: the operator is a researcher at a terminal, not a student sharing a laptop with the agent.

**Model routing.** Host-local OpenAI-compatible proxy on port 8090. Aliases such as `noca/planning` and `noca/general` map to NVIDIA / OpenAI / other providers (`docs/architecture.md` “NOCA Model Router”). Optional NeMo Guardrails on user text (`docs/router-guardrails.md`): the router does not forward the inference provider’s API key to the guardrail server. Optional OmniParser for labeled boxes (paper §5.2). Lite mode: direct controller requests **without a model** (`agent/docs/guides/lite.md`, README “Tool access”).

Targets (`arxiv` HTML Appendix A.3): host itself, Multipass Ubuntu 24.04 desktop VMs, or an existing machine over SSH. Controllers exist for Linux, macOS, Windows.

### Safety

NVIDIA’s five controls (blog, “Five controls for secure computer use”; each **outside the model**):

1. **Separation of authority** — host credentials (model keys, tool creds, SSH) never enter the sandbox; sandbox can call only its linked target; egress allowlisted.
2. **Observation-bound actions** — act only on the interface state the action was chosen from (TOCTOU).
3. **Reconciliation instead of replay** — uncertain in-flight steps are resolved from fresh observations, not replayed.
4. **Exact-call approvals** — a human approval is bound to the exact call and arguments, including the observation; stale approvals die if the target changed.
5. **Evidence-gated completion** — success only if every requirement cites an eligible recorded observation.

These apply fully to NOCA’s **native runtime**. The blog is explicit that Codex-in-sandbox, Lite mode, and direct controller requests **do not** get native-runtime approvals / reconciliation / evidence-gated completion.

Repo `SECURITY.md` is a PSIRT reporting page (`psirt@nvidia.com`), not a product safety gate.

There is no student-facing confirm-before-send UI. Approvals are a researcher control on tool calls.

### License / install / data leaving the machine

- **License:** Apache-2.0 (`LICENSE`, README badge). NOTICE: NVIDIA CORPORATION & AFFILIATES, 2026. Agent Python tree is also Apache-2.0 (`agent/LICENSE`). Third-party inventory: `THIRD_PARTY_NOTICES.md`, `THIRD_PARTY_DEPENDENCIES.csv`.
- **Install footprint:** Go 1.26 CLI, container agent image (Cosign-verified per paper P6), Multipass VMs or SSH targets, controller packages on the target (Screen Recording + Accessibility required on a Mac target: `internal/vm/local_services.go` macOS permissions notice). This is a lab, not an overlay. Running it on the student Mac as **host-as-target** would install controller services onto the same machine the student uses — out of scope for AmbientMind isolation.
- **Data leaving:** screenshots and tool transcripts go to whatever upstream the router is configured for (NVIDIA integrate API, OpenAI, etc.). Credentials stay on the host; the sandbox never holds them. No “inbox stays local” guarantee: the target desktop **is** the data.

### Pros / cons vs AmbientMind

**Pros (ideas, not a base):** proposal vs authority as a design slogan; bind an action to an observation identity so a click cannot land on a window that changed; do not replay uncertain effects; human approval attached to exact arguments; completion that cites evidence rather than trusting the model’s “done.” Fail-closed capture (no PyAutoGUI fallback) matches AmbientMind’s password-manager refuse-before-capture habit.

**Cons:** wrong job (multi-VM research harness). Wrong models (Opus / GPT-5.6-sol cloud). Wrong install (containers, Multipass, host controllers). No Notice/Help/Do, no mail gate, no `./dev` isolation. Lite mode **strips** the interesting controls. Using the student Mac as the target would be unbounded GUI drive plus cloud vision of the whole desktop.

---

## 2. Opensky

### What it actually is

A **cross-platform Electron desktop computer-use app** (macOS, Windows, Linux): voice or typed bar → screenshots-on-demand or live Gemini/OpenAI conversation → click / type / scroll in the foreground (and, on Mac/Windows, named controls via Accessibility).

`package.json`: `"description": "Control your desktop by voice or text"`, `productName` Opensky, version **0.9.17**, MIT. Author: Saad Kamal and contributors.

README comparison table (“Opensky vs. OpenAI Skydive”): Skydive = ChatGPT desktop, macOS 26+, Pro / Business Premium, live screen video + mic, OpenAI models only. Opensky = MIT, choose the model, local speech + screenshots on demand **or** a live conversation with Gemini/OpenAI.

ANNOUNCEMENT.md is honest that Skydive watches **live video**; Opensky, like most open clones, does **screenshots on demand** unless you turn on a live conversation.

Built-in navigation commands (`scroll down`, etc.) can run **without a model**. Complex requests go to ChatGPT / Gemini / OpenRouter / TrustedRouter / a local OpenAI-compatible server (Ollama, LM Studio, vLLM). Local vision default on Mac/Windows: Qwen3-VL 2B + Whisper, **1.9 GB** one-time download (`README.md` connection table; `docs/local.md`).

### Architecture (capture → plan → act → stop)

```
menu-bar / tray bar  (Ctrl+Space)
    → local Whisper (Mac/Windows default) or cloud audio (live / Linux default)
    → if transcript matches a built-in command: run locally
    → else: screenshot (Electron desktopCapturer / screencapture / grim)
         + optional Accessibility control names
         → chosen model
    → click / type via CGEvent (Mac), Win32, xdotool / GNOME portal (Linux)
    → Stop in the bar, Esc, or spoken "Stop"
```

**Capture (Mac).** Electron `desktopCapturer` (`app/main.js` import). Headless path mentions `screencapture` (`app/headless/capture.js`). Permissions: Screen Recording (`app/permissions.js` `screen: "ScreenCapture"`). Accessibility reads button names / roles / locations in the foreground window (`SECURITY.md`; `PRODUCT.md` platform table: Accessibility / UI Automation / AT-SPI).

**Act (Mac).** `app/native.js` binds Quartz through **koffi** (no helper process on the input path, file comment line 1): `CGEventCreateMouseEvent` (line 56), `CGEventCreateScrollWheelEvent` (65), `CGEventCreateKeyboardEvent` (68), **`CGEventPost`** (77), `click(p, button, count)` (98). Linux: `xdotool` / GNOME portal (`app/linux.js`, `app/gnome-portal.py`). Windows: `app/input-guard.js` + user32.

**Stop.** DESIGN.md principle 6: “Stop is always one step away.” README: Press **Stop**; with local speech, say **Stop** on its own. “Where global shortcuts work, press Esc during a task to stop. Press it again within a second to hide the bar.” If the **model** presses Escape to close a search bar, that key goes to the app and does not stop Opensky (`PRODUCT.md`). `input-guard.js` exists so a Stop during a wait cannot let a later click through (`SECURITY.md` table; `test/input-guard.test.js`).

**Plan.** Not a separate planner/decider pair. One model (or a built-in command matcher) returns actions. Local exact commands bypass the model (`SECURITY.md` “What leaves your computer?”).

### Safety

- **Before you let it act** (`SECURITY.md`): a model can misread, pick the wrong window, or follow page instructions. “Keep private windows closed, watch each action.” Stop cannot undo a click that already landed.
- **Local approval checks** for model actions (`SECURITY.md`). DESIGN.md: “Asking only when it matters.” Not the same as AmbientMind’s typed `auto`/`ask`/`never` table: Opensky still **clicks**.
- **Allowlist:** app-launcher allowlist (`app/headless/open.js`), not a general action allowlist.
- **Stale screen:** if a requested crop changed, discard it and resend the whole shared screen (`SECURITY.md` “Screen detail and stale actions”).
- **Esc / Stop:** yes. Not Esc-twice-as-hard-kill with held-key release as a documented invariant the way Freefall’s `KillSwitch` is.
- **Cloud vs local:** first-class fork. Local Qwen3-VL + Whisper keeps speech and (for built-in commands) the screen on-device. ChatGPT via Codex sends prompts and screenshots to ChatGPT. **Gemini Live sends microphone audio and selected-screen updates for the whole listening session** (`SECURITY.md` table). README warning: “A live conversation shares your mic and the selected screen with your AI provider while listening, even when you’re silent.”
- **Audit:** no public “runs/*.jsonl” story like Freefall. Keys via Electron `safeStorage`; preferences in Electron `userData` (`SECURITY.md` “Where keys and settings live”). Update checks hit GitHub (IP only, after an in-bar notice).

Mac permissions: Screen Recording, Accessibility, Microphone (`app/permissions.js`). `tccutil reset` at most once per permission to repair a stale TCC entry — never grants access.

### License / install / data leaving the machine

- **License:** MIT, Copyright 2026 Saad Kamal and Opensky contributors (`LICENSE`).
- **Install:** Electron app (`electron ^45.7.0`). `npm run pack` / `dist`. “Open at login” is a product setting (README). That is a **login item** — forbidden on the AmbientMind work Mac (`./dev doctor`). Data: Electron `app.getPath("userData")` → typically `~/Library/Application Support/Opensky` (`app/main.js` `preferences.json`, `models/`). Local models under that folder (`main.js` ~4295). GitHub update checks.
- **Data leaving:** documented per connection in `SECURITY.md` “What leaves your computer?”. Local Ollama: text + screenshots to the local vision server; Whisper on-box. ChatGPT: prompts + screenshots (and voice clips if local STT is off). Gemini Live: continuous mic + screen to Google. Custom OpenAI-compatible: transcript + screenshots. Exact built-in commands stay local.

### Pros / cons vs AmbientMind

**Pros:** honest local-vs-cloud split; Whisper-on-box by default on Mac; built-in commands that never call a model; Stop always visible; input-guard so Stop actually cancels in-flight clicks; Accessibility names instead of pixels-only; `safeStorage` for keys. Same Electron+Mac stack family as AmbientMind, so ideas are portable **as patterns**, not as a merge.

**Cons:** it is still “drive the GUI.” Default ChatGPT path uploads screenshots of whatever is on screen. Gemini Live is Skydive-shaped (continuous screen + mic to a lab). Open-at-login and `~/Library/Application Support/Opensky` sit outside `~/AmbientMind`. 1.9 GB extra vision model fights the 24 GB ladder already decided in `model-ladder.md`. No mail/Classroom Notice, no obligation gate, no typed-only Do.

---

## 3. Freefall

### What it actually is

A **native macOS (Swift) + Python “brain”** voice-and-screen agent: continuous ScreenCaptureKit frames + microphone → planner writes one command per line → safety gate → executor clicks / types. Windows and Linux clients are preview. README pitch: “The #1 open-source alternative to OpenAI Skydive. Talk, it clicks.” Official site they claim: [freefall.run](https://freefall.run); they warn about look-alike domains.

`pyproject.toml` 0.3.1: “Open-source, model-agnostic voice-and-screen computer-use agent for macOS.” Planner: OpenAI / Anthropic / Gemini / OpenRouter / **Ollama on this Mac**. Optional fast **decision** model for yes/no and risk. Optional pointer lane talks to Dexter-1 0.8B (Apache-2.0, not bundled).

Four modes (README table): **Dry-run** (plan, show companion, post nothing); **Background** (AX to one app, real pointer never moves); **Drive** (HID mouse/keyboard, opt-in); **Guide** (“how do I…?”, overlay ink, **never clicks or types**).

This is the closest *product shape* to Skydive, and the farthest from AmbientMind’s job.

### Architecture (capture → plan → act → stop)

README mermaid (How it works):

```
Screen stream (change-gated, timestamped) → Planner (one command per line)
Voice partials → Decision model (for me? done? risky?) → Safety gate → Executor
You: Esc twice / mouse / keyboard → stop or pause
Fresh frames loop back
```

**Capture.** Continuous ScreenCaptureKit, not screenshot turns. `app/Sources/FreefallClient/Capture.swift`: `import ScreenCaptureKit`; `ScreenCapturer: NSObject, SCStreamOutput, SCStreamDelegate`; change-gated by `SCFrameStatus` plus luma diff; JPEG; session-clock timestamps. Private mode: one app’s windows, rest black. Password fields blacked out before JPEG (`SECURITY.md`; `SecureFieldMask.swift`). Password-manager windows blacked out by default. Python CLI has a ScreenCaptureKit path and an `mss` fallback that **does not** apply the same exclusions (`SECURITY.md`).

**Plan.** Planner streams lines; first click can run while the model is still writing the next line. Decision model for cheap judgments. Command grammar in the README (`click X Y`, `type "text"`, `press #N`, `point X Y` in Guide, etc.). Instant commands skip the model but still go through the same gate.

**Act.** `Executor.swift` (lines 47–52): dry-run plans OS events and posts nothing; background = AX first else `CGEventPostToPid`; drive = `CGEventPost` to the HID stream. Init (line 340): **dry-run and Guide get `RecordingPoster()`, never a poster that can reach the OS.** `EventPoster.swift`: `CGEventPoster` tags events with `Freefall.eventTag`, posts `.cghidEventTap` or `postToPid`; `canPost` is `CGPreflightPostEventAccess()`. AX path: `AX.swift` / `src/freefall/act/ax.py`.

**Stop.** `Safety.swift` `KillSwitch` (lines 24–48): Esc twice within 1.0 s. `InputArbiter` (80–153): agent-tagged events ignored; Esc twice → `.killAll`; other real keys/buttons/scroll while busy → `.interrupt`; small pointer jitter ignored. `--live` refuses to start if the listen-only tap cannot be installed (`SECURITY.md`). Held keys released on stop.

### Safety

Coded, not left to the model:

| Control | Where |
| --- | --- |
| Confirm before send / delete / pay / credentials / quit / close tab | README; `src/freefall/safety/gate.py` `Verdict` (`allow` / `confirm` / `deny`), `always_ask` for credentials, signatures, payments (`force: true` even if the user turned confirmations off) |
| Settings can turn some confirms off; logins / signatures / payments / Cmd+Q / Cmd+W still always ask | README; shipped v0.3.1 (23 Dec 2026) |
| Dry-run / Guide cannot post | `Executor.swift:340`, `RecordingPoster` in `EventPoster.swift:29–34` |
| Guide refuses acting commands | `Executor.swift:389`, `:1301` `guideRefusal` |
| Esc twice + user-input pause | `Safety.swift` |
| Passwords never read; AX-uncertain ⇒ **no frame sent** | `SECURITY.md` |
| No remote telemetry; timing logs local JSONL under `runs/` | `SECURITY.md` |
| Keys not on disk in the Python CLI (env vars); Mac app keys in login Keychain | below |

**Cloud vs local:** default is “stream your screen to the model you pick.” First-run copy: “Freefall sends your screen, your voice and the text of the app you are using to \<provider\>, while it is running.” Menu bar shows `Screen → OpenAI` etc. (`README.md` “What leaves your computer”). Local `ollama:` / `lmstudio:` is an option, not the default. Demo / fake provider never acts except in Dry-run and Guide.

**Audit:** `runs/*.jsonl` has prompts and model output; typed secrets are redacted to `[typed N chars: password]`. A password **in the user’s request text** is kept (task replay). Keep logs private.

Look-alike warning and unsigned installers are themselves a safety fact: ad-hoc signed Mac app, not notarized; Windows MSI unsigned (`SECURITY.md`, README “Check a download”).

### License / install / data leaving the machine

- **License:** MIT (`LICENSE`). Dexter pointer model Apache-2.0, not bundled.
- **Install footprint (do not run on this Mac):** `curl …/install.sh | sh` or DMG → `Freefall.app` in `/Applications`; writes `~/Library/Application Support/Freefall/` (`readiness.json`, `brain.json`, optional speech models); API keys as generic passwords in the **login Keychain**, service `ai.freefall.app` (`KeychainWrite.swift` lines 12–17, `SecItemAdd`). Isolation rules: that path and Keychain items are **outside** `~/AmbientMind`; `./dev doctor` would fail. Prior note already forbade the DMG/`install.sh`.
- **Data leaving:** whole-screen frames + voice + AX text of the front app to the chosen provider, continuously while connected (README table: whole screen vs Private one-app). Decision provider also receives frames for risk checks (`SECURITY.md`). Nothing else (no telemetry). Inbox is not in scope — the **screen** is the corpus.

### Pros / cons vs AmbientMind

**Pros (steal as patterns onto D0.8, not a fork):** dry-run that cannot post (`RecordingPoster`); Guide that refuses acting commands in code; Esc-twice `KillSwitch` as pure logic; confirm-in-code with `always_ask` that the user cannot disable for pay/login; password-field fail-closed (no frame if AX is unsure); user-priority arbiter (your key beats the agent); change-gated frames so you do not upload identical stills every tick; disclosure-before-first-frame.

**Cons:** unbounded mouse in Drive is exactly the product AmbientMind refused. Default cloud screen stream contradicts inbox-never-to-cloud. Keychain + Application Support leak isolation. Python brain + Swift app is a second runtime to keep alive on a 24 GB Mac. Safety gate is for GUI commands (`click`/`type`/`press`), not for mail-derived obligations. Installing it on the work Mac is out of bounds.

---

## Side-by-side (capture → plan → act → stop)

| | NOCA | Opensky | Freefall | AmbientMind (today / plan) |
| --- | --- | --- | --- | --- |
| Job | Research harness on a **target VM** | Voice/text **desktop driver** | Voice/screen **Skydive-like driver** | Notice / Help / **typed** Do |
| Capture | SCK one-shot, in-memory, fail-closed | Screenshots on demand (`desktopCapturer`); live only if you pick Gemini/OpenAI live | Continuous SCK stream, change-gated | On-request; AX text first; one window; PM bundles refused |
| Plan | Planner + executors + assessor; orchestrator has authority | One model or built-in command | Planner stream + decision model | Local extract / plan models; no pixel planner |
| Act | `kCGHIDEventTap` on the **target** | `CGEventPost` on **this** Mac | AX / `postToPid` / HID Drive | Typed APIs; Guide pointer **never clicks** |
| Stop | CLI pause/stop | Stop + Esc | Esc twice in 1 s; tap required for `--live` | Esc / overlay; plan already has hard stop |
| Confirm | Exact-call tool approvals (native runtime only) | “Ask when it matters”; still clicks | `gate.py` allow/confirm/deny; always-ask pay/login | Risk `auto`/`ask`/`never`; send/pay/delete = never |
| Default model path | Cloud via host router | ChatGPT or local Qwen3-VL | Hosted provider; Ollama optional | Loopback Ollama only |
| Data off-box | Target desktop frames → configured API | Screenshots (or live A/V) → chosen lab | Screen + voice + AX text → chosen lab | Inbox stays; Google mail API only |
| License | Apache-2.0 | MIT | MIT | MIT |
| Footprint on this Mac | Controllers / VMs / containers | Electron userData + login item + 1.9 GB | `/Applications`, Keychain, `~/Library/Application Support/Freefall` | `./dev` + `.local/` |

---

## What is worth stealing vs what must not be copied

Map onto AmbientMind’s existing Do / Help overlay. Do **not** fork any of these as the new base.

### Worth stealing (patterns)

From **NOCA** (paper + native runtime, not Lite):

- Treat the model as a **proposer**. Code decides whether a step takes effect.
- Bind a would-be action to an **observation identity** (window id + generation). If the front window changed, refuse.
- Do not **replay** an action whose effect is unknown.
- Completion is not “the model said done”; it needs **cited evidence** (for Help/Do: a typed result you can show, not a pixel guess).
- Fail-closed capture: no silent fallback that screenshots a password manager.

From **Opensky**:

- Built-in commands that never leave the machine (`scroll`, stop, local open).
- Stop control that **cancels pending input**, not just hides UI (`input-guard.js` idea).
- Local STT by default so voice is not a cloud leak.
- Per-connection “what leaves” copy, in the user’s face.
- `safeStorage` / env isolation so renderer and child processes do not inherit API keys.

From **Freefall** (already partly listed in the 17 Dec note):

- Dry-run poster that **cannot** reach the OS (`RecordingPoster`).
- Guide mode that **refuses every acting command in code** (`guideRefusal`), not by prompt.
- Esc-twice `KillSwitch` as testable pure logic (`Safety.swift` 24–48).
- Confirm table in code, with a **non-disableable** rung for pay / login / signature.
- Fail-closed password frames (no AX ⇒ no frame).
- Disclosure **before** the first frame, and a menu-bar “Screen → X” while connected — if Help ever shows the front window to a **local** model, still say so.

### Must not be copied

- **Forking any of them as the app.** AmbientMind’s thesis and product are obligation-aware work from mail, not GUI driving.
- **Unbounded mouse / HID Drive** (Freefall Drive, Opensky click/type, NOCA target HID). Plan already refused free-form clicking; Guide may **point**.
- **Streaming the screen to a cloud planner** (Freefall default; Opensky Gemini Live / ChatGPT screenshots; NOCA router → NVIDIA/OpenAI). Inbox-never-to-cloud extends to “the mail is on screen.”
- **Installers and extra homes:** Freefall DMG/`install.sh`, Keychain `ai.freefall.app`, `~/Library/Application Support/Freefall`; Opensky Open-at-login and Electron userData outside the repo; NOCA Multipass / host controllers / `ghcr.io/nvidia/noca` on the student Mac.
- **Lite / “just hit the controller” paths** that skip the safety story (NOCA Lite; Freefall `--live` without the tap is correctly refused — do not invent a weaker path).
- **Look-alike install culture.** Freefall’s own README is a warning: unsigned bits and fake domains. Do not pipe `install.sh` on this machine.
- **Second always-on vision model** (Opensky 1.9 GB Qwen3-VL, Freefall Dexter pointer) as a default on the 24 GB ladder. Extract stays 4B; Help stays 8B (`model-ladder.md`).
- **Their marketing** (“#1 Skydive alternative”, OSWorld percentages) in the AmbientMind paper. The paper is obligation laundering, not computer-use SOTA.

### What each is not

| Project | Is not |
| --- | --- |
| NOCA | A Mac overlay, a mail reader, or a local-first student app |
| Opensky | A live-video Skydive clone (unless you opt into Gemini/OpenAI live); not local-only unless you pick that connection |
| Freefall | A work companion; not local-only by default; not installable under `./dev` isolation |
| Skydive (OpenAI) | Open source; not available on this work setup; screen + actions go to OpenAI |

---

## Citations

### Official pages (fetched 26 Dec 2026)

- NVIDIA NOCA paper: https://arxiv.org/abs/2612.29645 and https://arxiv.org/html/2612.29645 (Li et al., 2026).
- NVIDIA blog, five controls: https://research.nvidia.com/ai-security/five-controls-help-keep-computer-use-agents-within-scope
- In-tree whitepaper preview: `.local/refs/NOCA/whitepaper/noca-whitepaper-preview.pdf` (same file on GitHub `whitepaper/noca-whitepaper-preview.pdf`)
- OpenAI, Meet Skydive: https://openai.com/index/meet-skydive/
- OpenAI, Skydive access guide: https://learn.chatgpt.com/docs/features/skydive
- NVIDIA OpenShell (sandbox NOCA uses): https://github.com/NVIDIA/OpenShell

### Repo files (clone paths)

**NOCA** (`.local/refs/NOCA`, SHA `0807956d`):

- `README.md` — what it is, architecture summary, roles, license badge, citation
- `LICENSE`, `NOTICE` — Apache-2.0
- `docs/architecture.md` — CLI, sandbox, router aliases, host credentials
- `docs/router-guardrails.md` — optional NeMo Guardrails; keys not forwarded
- `docs/controllers.md`, `controllers/docs/computer-architecture.md`
- `controllers/computer_controller/docs/macos-visual-adapter.md` — SCK/Quartz fail-closed, `kCGHIDEventTap`
- `controllers/computer_controller/platforms/macos/native.py` ~277 — `import ScreenCaptureKit`
- `controllers/computer_controller/platforms/macos/visual.py` line 1 — adapter docstring
- `agent/docs/architecture.md`, `agent/README.md` — planner / executor / assessor
- `SECURITY.md` — PSIRT only
- `internal/vm/local_services.go` — macOS Screen Recording + Accessibility notice

**Opensky** (`.local/refs/opensky`, SHA `76b63c74`):

- `README.md` — product, vs Skydive, local vs cloud, Esc/Stop, Open at login
- `LICENSE` — MIT
- `ANNOUNCEMENT.md` — screenshots vs Skydive live video
- `DESIGN.md` — Stop always one step away
- `SECURITY.md` — what leaves, per provider; keys in `safeStorage`; Mac permissions
- `docs/local.md` — Whisper + local vision
- `package.json` — 0.9.17, Electron, MIT
- `app/native.js` 1–98 — koffi `CGEventCreate*` / `CGEventPost` / `click`
- `app/permissions.js` — ScreenCapture, Accessibility, Microphone
- `app/input-guard.js` — pending-input cancel
- `app/main.js` — `desktopCapturer`, `userData` preferences/models
- `app/headless/capture.js` — `screencapture`

**Freefall** (`.local/refs/freefall`, SHA `855d3eeb`):

- `README.md` — how it works, modes, Esc twice, what leaves, install.sh/DMG warning
- `LICENSE` — MIT
- `SECURITY.md` — disclosure, kill switch, confirms, password fail-closed, no telemetry, Keychain/logs
- `pyproject.toml` — 0.3.1, MIT, pinned deps
- `app/Sources/FreefallClient/Capture.swift` — `ScreenCapturer` + ScreenCaptureKit
- `app/Sources/FreefallClient/EventPoster.swift` — `CGEventPoster` / `RecordingPoster`
- `app/Sources/FreefallClient/Executor.swift` 47–52, 340, 389, 1301 — modes, Guide refuse
- `app/Sources/FreefallCore/Safety.swift` 24–153 — `KillSwitch`, `InputArbiter`
- `app/Sources/FreefallClient/KeychainWrite.swift` 12–27 — service `ai.freefall.app`, `SecItemAdd`
- `src/freefall/safety/gate.py` — `Verdict`, `always_ask`

**AmbientMind (this repo):**

- `research/WORK_COMPANION_PLAN.md` A3 — Notice / Help / Do; risk table
- `PRIVACY.md` — local AI, no cloud prompts, what leaves (Google mail only)
- `docs/screen-capture.md` — AX then one-window SCK; password-manager refuse
- `research/decisions/model-ladder.md` — 4B extract, 8B Help, no 27B default
- `research/decisions/freefall-vs-ambientmind.md` — earlier Freefall-only note
- `.cursor/rules/isolation.mdc` — no writes outside `~/AmbientMind`; no Freefall install

---

## Out of scope (this note)

- No application code, no overlay changes, no Freefall/Opensky/NOCA install or DMG.
- No recommendation to fork. No new AmbientMind base.
- No conclusion of the obligation-laundering paper. These projects do not measure lost marks, authority gates, or Enron-style extract energy.
- Tokenstrom and other third-party “Skydive alternatives” roundups were not used as sources.
