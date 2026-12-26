# Voice input

Press **⌃⌥Space** on a Mac (**Ctrl+Shift+A** on Windows) to open Quick Capture,
then click the mic or press **⌘L** (**Ctrl+L**). Speak a task; it stops on its
own after 2.5 seconds of silence, or press ⌘L again. AmbientMind transcribes
locally and submits.

On a Mac with the helper running, you can also **hold** the shortcut: the mic starts as soon as the
hold is recognised (300 ms), keeps listening through pauses, and stops when you let go. A short tap
still opens Quick Capture, or toggles the mic if it is already open.

Turn on Settings → Capture → **Wake word** to start the same path by saying **Ambi**.
A notch drops from the top of the screen, shows the words as they are heard, then the reply,
and reads that reply aloud. The conversation stays open for the next thing, including
follow-ups like “how do I do that?”. Silence does not close it. Say “that’s all”,
or click the notch, to close it. The phrase alone opens listening; “Ambi, buy milk tomorrow”
runs in one breath. Speech without the wake phrase is ignored. The mic stays open while Wake word
is on; audio is not stored. Hold-to-talk still works.

In Quick Capture, **Enter** adds the task and closes the window; **⌘Enter**
(**Ctrl+Enter**) adds it and keeps the window open for the next one. Tasks
added by voice show "Voice" as their source in the panel.

## Routes from one utterance

Short lines such as “scroll down” or “open Safari” run from a small grammar with
no model. Anything else goes to a planner that writes one command per line.
You pick Dry-run, Background, Drive, or Guide in Settings → Capture. Guide
points and never clicks.

Tasks, mail, and ordinary talk still go to the local model after the grammar
misses. Typed Quick Capture uses the same grammar first.

Spoken examples of what the model is asked to decide:

| You say | What happens |
| --- | --- |
| "buy milk tomorrow" / "add a task, call my friend in 20 minutes" | Adds a short task title. Wrapper words stay out. Time is kept. |
| "Hi" / "How are you?" / "What is AmbientMind?" | Replies. Does not add a task. |
| "remove the task" / garbled remove lines | Deletes the named or last task. Does not add a task. |
| "open Safari" / "scroll down" | Instant grammar. No model. |
| "what is the time?" / "what is my charge?" / "what model are you running?" / "what do you know about me?" | Answered from this computer. No model. |
| "how many tasks?" / "what tasks are overdue?" / "what's due today?" | Answered from the open task list. No model. |
| "remind me to brush my teeth at 10 PM every day" | Saves a daily reminder. Not a one-off task. |
| "remember that I like tea" / "forget tea" / "I'm a student" | Stores or drops a fact about you. |
| "turn on Bluetooth" / "turn off Wi-Fi" | Turns the radio on or off. |
| "open a new window in Cursor" | Planner or model, then one command per line. |
| "minimize Cursor" / "close yourself" / "stop" | Minimizes, closes the conversation, or stops. |
| "where is that button?" / "what's on my screen?" | Screen help (arrow or explain). Never clicks. Needs Read the screen. |
| "check my mail" / "open settings" / "search the web for X" | Mail, settings, or a web search after you approve. |
| "add what's on my screen" | Same pipeline as **⌃⌥S** on a Mac (**Ctrl+Shift+S** on Windows) |

Reading the screen is off until you turn on Settings → Capture → **Read the screen**.
Spoken replies (macOS on-device voice) are off until **Speak replies**.

## Two engines

**Apple live speech (Mac, macOS 26).** The Swift helper runs SpeechAnalyzer
with volatile results, so words appear in the field while you talk and the
final text lands within a moment of stopping. Hints (your name, people and
short task titles) are passed as contextual strings, so names are spelled the
way your tasks spell them. The language model is a system asset that macOS
keeps with Dictation's, outside the app, so it is downloaded only when you
press **Download** in Settings → Capture.

**Whisper (everywhere else, and the fallback).** Native whisper.cpp bindings
need rebuilding for Electron's Node ABI. This project already hit that cost
with `better-sqlite3`. `@xenova/transformers` runs Whisper as ONNX with no
compile step. It is warmed in the background when Quick Capture opens, but
only when it will be used: with Apple's model installed it is never loaded.

Settings → Capture → **Voice model** (**Fallback voice model** when Apple's
is installed) picks the Whisper size; `Xenova/whisper-base.en` is the default.
The model downloads once, on first use, into `whisper/` in the app data folder
(`.local/data/whisper/` when run from the repo).

## Audio path

Apple live speech:

1. The helper captures the mic with AVAudioEngine, converts to the analyzer's
   format and streams it to SpeechAnalyzer.
2. It pushes `speech.partial` (shown in the field) and `speech.level` (the
   meter, and pause detection in toggle mode) to Quick Capture through main.
3. Stopping finalizes and returns the full text.

Whisper:

1. Quick Capture requests the mic (`getUserMedia`).
2. `PcmRecorder` captures mono float32 and resamples to 16 kHz in the renderer.
3. Main process runs Whisper and returns a transcript.

Either way, submit follows the intent table above. Pause detection is
`shared/silence.ts` (2.5 s of quiet after speech); the tap-versus-hold rule is
`electron/holdGesture.ts`. Audio is never written to disk.

The Quick Capture window does not dismiss on blur while recording, because granting
the mic can briefly steal focus. While you're recording, quiet mode doesn't
count AmbientMind's own mic use as "in a call".

## Not in v1

- Continuous dictation into the overlay.
- Gemini Live, or streaming the microphone to a cloud model.
