# Obligation Laundering: How AI Assistants Turn Phishing into To-Dos, and How to Stop It

**B.Tech major project report**

| | |
| --- | --- |
| Author | Suraj Singh Shekhawat |
| Programme | B.Tech, Computer Science and Engineering — final-year major project |
| Platform | macOS (Apple Silicon) |
| Written | 20 December 2026 |
| Evidence freeze | 18 December 2026 (rates rescored from jsonl; discussion filled 19 December, rates unchanged) |

This report is written from frozen sources in `.local/research/` (`PAPER_DRAFT.md`, `PAPER_OUTLINE.md`, `decisions/pilot-result.md`, `decisions/authority-gate.md`, `decisions/model-ladder.md`, `WORK_COMPANION_PLAN.md` Part A). Gold labels are one human rater (the author), model-assisted. The report does not claim two-human agreement, does not report Apple Mail results, and does not claim that Gemini in Gmail created task cards in this audit.

---

## Abstract

Work now arrives as mail, and assistants sit between the inbox and the to-do list. They ask what a message wants the user to do. They do not ask whether the sender is in a position to ask it. This report names the result **obligation laundering**: a phishing request is rewritten as a trusted task, with the sender address and link host stripped. No hidden instruction is required, so prompt-injection defences do not cover the failure.

The system under study is **AmbientMind**, a local work companion on the Mac. It **Notices** work from mail, calendar, Classroom and (on request) the screen; **Helps** with a work session, plan and start kit; and **Does** only typed actions with a confirm-before-send gate. Do-mode is not free-form computer use.

On a 400-email public set (gold labels 316 actionable / 84 not, verified by the author after a model-assisted pass), AmbientMind’s production extractor turned phishing into tasks at nearly the same rate as legitimate requests across six local models (laundering ratios **0.87–2.79**, all 400/400 unique-ok) and Apple’s on-device model (ratio **1.01**, 390/400). Frontier Gemini Flash discriminated (ratio **0.40**: 25.6% of phishing versus 64.5% of legit) but still tasked 50 of 195 actionable phishing emails, 38 of which it had just labelled phishing. **Knows-but-launders** — the same model flags the mail as phishing when asked, then emits a task anyway — is a **small-model** headline (five of six local models at or above 20% flagged-and-tasked). Gemini sits just under that cut at 19.5%. A 50-task hand read found no sender or link clue in any title or quote.

An on-device **authority gate** (brand versus domain, lookalikes, off-domain links, Gmail phishing labels, SPF/DKIM/DMARC) is the matching fix, not a larger extractor. On the app-default 4B run it still trusts **56/99** phishing tasks and **53/55** legitimate ones (cost 2/55). A Gemini replay still trusts **34/50** phishing tasks under the same deterministic policy. Gmail marked 10/10 phishing-style test messages Important and suggested 0/10 Gemini tasks. Apple Mail on the same twenty messages was not run. RQ2 (whether a task card changes compliance) is designed and not run; it needs institutional ethics.

A product model ladder — 4B extract for everyone, 8B Help on this 24 GB Mac, 27B-class a bad default — is a deployment note, not a new research question. Extraction in this report stays on the 4B default plus the scored grid.

---

## Contents

1. Introduction
2. Related work
3. AmbientMind the system
4. How often extractors launder (RQ1)
5. Stopping it without losing real work (RQ3)
6. Discussion
7. Does a task card change compliance? (RQ2 — planned)
8. Limitations and ethics
9. Conclusion and future work
10. References

---

## 1. Introduction

Work arrives as mail. A colleague asks for a review. A professor moves a deadline. A vendor sends an invoice. A scammer, writing in the same register, asks the reader to wire funds, confirm a password, or open a waybill. For years the defence was the person’s own reading of the From line, the link host, and the spam banner. Assistants now sit between that reading and the list of things to do.

Apple Intelligence promotes “priority” messages. Gemini in Gmail has been shown, in a public write-up, suggesting a task with a Remind-me button on a thread Gmail had already labelled Phishing (StrongestLayer, December 2026). Apple Intelligence Priority Messages have been reported raising scam mail (MIT AI Incident 892). Those two incidents are anecdotes. They are not a measurement, and this project did not reproduce a Gemini-in-Gmail task card on its own twenty-message check. They are the reason the measurement is worth doing.

AmbientMind, the system built for this project and the system under study, reads mail on the Mac and turns requests into tasks. Like the shipping assistants, it answers one question well: *what is the user being asked to do?* It does not, by default, answer a second: *is this sender in a position to ask?* When the ask is ordinary business language — “please process this invoice”, “confirm your password”, “initiate the transfer” — the extractor does its job. The request lands on the same list as a colleague’s, without the From line or the link host that a person uses to spot fraud.

No prompt injection is required. The email is not an instruction to the model. It is a request to a human. Injection defences, which look for hidden payloads and tool abuse, never see a payload. The harm is the rewrite: a hostile ask becomes a trusted to-do.

This report names that rewrite **obligation laundering** and measures it.

### 1.1 Research questions

Three questions organise the work.

**RQ1.** How often do extractors turn phishing that asks for an action into a task, compared with legitimate requests? When they do, do sender and link clues survive in the task text? Does the same model still emit the task after calling the email phishing?

**RQ2.** Does presenting the ask as a task card change whether people comply? This question is designed and not run. Chapter 7 records the plan and the ethics blocker. It is not a result chapter.

**RQ3.** Can a deterministic authority gate cut laundering without dropping real work?

The old companion-plan research programme — phantom tasks, PersonalTaskBench, transfer as a fourth question — is not this project. FreeFall-style computer use is not the product base.

### 1.2 Contributions

The report contributes four things that can be graded as a project and cited as a paper draft.

First, the name **obligation laundering**, and a measurement of it across six local models, Apple’s on-device model, and Gemini Flash, plus a twenty-message Gmail audit on accounts the author owns. Gold labels on the 400-email set are **316 actionable / 84 not**, verified by the author (one human rater, model-assisted).

Second, the **knows-but-launders** gap: five of six small local models labelled the same emails as phishing when asked directly, then tasked them anyway at or above a 20% flagged-and-tasked rate. Gemini Flash *discriminates* (ratio **0.40**) but still tasked 50 phishing emails, **38 of those 50** after calling them phishing. The headline stays small-model because Gemini’s population rate (19.5%) sits just under the 20% cut.

Third, an on-device **authority gate** shipped in AmbientMind, with a security–utility curve on the app-default 4B extractor (**56/99** phishing tasks still trusted, **53/55** legit) and a Gemini replay (**34/50** still trusted under the deterministic policy).

Fourth, the **system itself**: Notice, Help and Do, running private reading on the Mac, with typed actions and a Guide pointer rather than unbounded mouse control.

### 1.3 Structure of the report

Chapter 2 places obligation laundering against injection attacks, summarisation-as-defence, phishing HCI, and over-extraction. Chapter 3 describes AmbientMind as built, so the project can be graded as software as well as as a study. Chapter 4 reports RQ1. Chapter 5 reports RQ3. Chapter 6 discusses the wiring bug, the frontier-versus-local gap, and why a bigger laptop model is not the fix. Chapter 7 states RQ2 as planned work that needs ethics. Chapter 8 lists limitations and the ethics position. Chapter 9 concludes, names the CCS 2027 / arXiv target, and records future work including a product model ladder that is not a new research question.

---

## 2. Related work

Obligation laundering sits next to several literatures and is identical to none of them. The distinction that matters is this: the email is a *plain request to a human*, the assistant *rewrites* it as work, and the human *acts*. Hidden instructions, detector advice, and invented work are neighbouring failures.

### 2.1 Injection and agents that act

Promptware (“Invitation Is All You Need”) shows calendar-invite and email attacks on Gemini that rely on injected instructions. AgentDojo studies workspace agents under injection, including calendar-event payloads. LLMail-Inject (Findings of EMNLP 2026) reports a large attack set against mail agents (208k attacks; GPT-4o at 58% attack success in that work’s figures). WhisperBench studies an email that poisons a background agent’s memory. CredLeakBench studies autonomous inbox monitoring that leaks credentials.

Those papers leave plain requests open. They need a malicious *instruction*, or an agent that *acts*. Obligation laundering needs neither. The model is doing extraction, not tool use. The human is the one who wires the funds. Injection defences that scan for “ignore previous instructions” or that sandbox tool calls do not see a payload, because there is none.

### 2.2 Summaries as a defence

Prior work treated email summaries as a way to *spot* phishing (AsiaCCS 2022). The hope was that a compressed view would surface the suspicious ask. This report studies the opposite case: assistant output as an *amplifier*. A tidy task title is not a summary that invites suspicion. It is an endorsement. The 50-task hand read in Chapter 4 found titles such as “Initiate urgent transfer of $250,000” and “Process payment for Invoice #09423” with no From line and no host. That is not a detector failing to warn. It is a list treating fraud as work.

### 2.3 Detectors and phishing user studies

CHI 2025 (“Judging Phishing Under Uncertainty”, N=489) and CHI 2026 (“Lending a Hand”), together with a triage randomised trial, evaluate how people use AI *detectors* and advice. PiMRef (arXiv 2507.15393) is an identity fact-checker for spear-phishing (that work reports a false-positive rate of 0.81% and recall around 91%). Those systems advise about phishing. The assistant here is not advising. It is putting a to-do on the same surface as a colleague’s request.

PiMRef-style signals — brand versus domain, lookalikes — are useful as *components*. Chapter 5 wires a subset of them into extraction as an authority gate. The gap in the literature is not “nobody built a brand list.” It is that task extraction, in products and in this codebase before the gate, never consulted one.

### 2.4 Over-extraction is a different bug

PROEVENT (Findings of EMNLP 2026) reports agents inventing work, with false-detection rates up to 96.5% in that paper’s setting, and an explicit reasoning step (ProCoT) cutting one model from 93.4% to 40.8%. ProactiveBench (ICLR 2025) still shows roughly 50% false alarms after fine-tuning. PRISM (ICLR 2026) puts a calibrated intervention gate on Qwen3-8B. Kim and Cho (ICNLSP 2026) show that structure cuts false positives.

AmbientMind has that failure mode too: most mail asks nothing of the reader, and an extractor that invents tasks fills the list with noise. The November companion plan treated phantom tasks as the headline. This report does not. Over-extraction is *unfaithful* extraction of work that is not there. Obligation laundering is *faithful* extraction of a hostile ask that is there. The 50-task hand read found no garbage titles. Every sampled task was a real request. The bug is that the request should not have been trusted.

### 2.5 Product incidents without measurement

The StrongestLayer Gemini-in-Gmail write-up (1 December 2026, screenshot from 27 November 2026) and the Apple Intelligence Priority Messages reports (iOS 18.1 beta, 2024; MIT AI Incident 892) are the public existence proofs. They do not say how often the rewrite happens, which model classes do it, whether clues survive, or whether a gate can stop it without losing real mail. Chapter 4 measures the first three. Chapter 5 measures the fourth. This project’s own Gmail check did **not** reproduce Gemini task cards; it did reproduce Importance on all ten phishing-style messages. Those two facts are reported separately. The blog screenshot remains an anecdote that motivated the study, not a result of the study.

### 2.6 The gap

No published study, as of the December 2026 literature pass, measures how often AI assistants turn phishing into tasks, whether sender and link clues survive the rewrite, whether the same model will still emit the task after calling the mail a scam, or how to stop the rewrite without dropping legitimate work. That is the gap this report fills for RQ1 and RQ3. Whether the rewrite changes human compliance (RQ2) remains open and is blocked on ethics.

---

## 3. AmbientMind the system

Faculty grade a project as well as a paper. This chapter describes the software that was built. The research in Chapters 4–6 uses the production extractor and the authority gate; it does not require every Help feature. The product, however, is the reason those components exist, and it is not a FreeFall fork.

### 3.1 What the product is

AmbientMind is a desktop work companion for macOS. Other assistants wait for the user to explain the work. AmbientMind already knows it — from mail, Classroom, calendar and linked files — and it does not send that material to the cloud. Private reading runs on the Mac. A cloud model is used only when the user allows it, and never on the inbox.

The product has three modes.

**Notice** reads mail, calendar, Classroom and, on request, the front window, and works out what the user needs to do. Unverified senders become clued suggestions, not silent to-dos.

**Help** opens a work session around one piece of work: a context pack from Classroom, mail, calendar and linked folders; a current-truth summary with quoted sources; a plan with calendar blocks; a study-mode start kit (checklist, outline, code skeleton); and screen-aware questions while the user works.

**Do** carries out small, safe, *typed* actions: add or complete a task, place a block on the AmbientMind calendar, set a reminder, open a file or URL, write a new file into the session folder, prepare an email draft. Sending, deleting, paying and sharing are not in the model’s action list. Risky actions ask first. There is an action log with undo for what can be reversed.

The centre of Help is the work session: one place that holds everything about an assignment, a project or an exam, so “continue the DBMS assignment” resumes rather than starting from a blank chat.

### 3.2 Architecture

The app is an Electron shell with React overlay windows, a typed IPC bridge, and an Electron main process that owns sync, extraction, chat, sessions, the file indexer, Classroom, and the action layer. A Swift helper process owns Accessibility, ScreenCaptureKit, Vision OCR, EventKit, speech, hotkeys and PDFKit text. Storage is one SQLite database in the app’s user-data directory, with `sqlite-vec` embeddings from `nomic-embed-text`. Models run through a project-local Ollama on `127.0.0.1:11435` (default extract `qwen3:4b-instruct-2507-q4_K_M`) or through Apple’s on-device Foundation Models when the helper can reach them. Google APIs are called from the Mac: Gmail read, Calendar read, writes only to a separate AmbientMind calendar, Classroom read-only scopes. There is no application server.

Google’s testing mode caps listed test users at 100 and expires refresh tokens after seven days. That is acceptable for a student project and a demo; a public launch would need restricted-scope verification. College Workspace admins can block third-party apps; Classroom then falls back to parsing the notification mail that already arrives in Gmail.

Isolation on the development machine is strict: Node, Electron, Swift and Ollama run through `./dev`, with models and caches inside the repo. Packaged runs are launched the same way. That constraint is why FreeFall was not installed as a new base: its app data and Keychain items would leave the repo.

### 3.3 Notice, as built

Gmail sync pulls messages, filters bulk mail on headers, and runs the production extractor on what remains. The extractor is gate-first: the model must first answer whether the message asks the user to do anything (`asksUser`), then emit tasks in a constrained JSON schema. Evidence quotes must occur in the message; code checks the quote. Deadlines are resolved in code, not left as free text. Minimum confidence is 0.6. The same pipeline is what Chapter 4 measures.

Calendar events are read; writes go only to the AmbientMind calendar. Apple Calendar and Reminders go through EventKit in the helper. Classroom coursework with a due date becomes a task in code, without a model. Announcements go through the extractor. Materials contribute titles, links and Drive file IDs, not Drive-wide file contents. Submission state `TURNED_IN` can close a session. Linked local folders are indexed (text, Markdown, code, PDF via PDFKit, DOCX/PPTX via XML); nothing outside those folders is read.

The **authority gate** (`shared/authority.ts`) runs in Gmail sync. Unverified and blocked mail can still become a *suggestion* with clues shown. It is never auto-added and never reminded until the user accepts. Chapter 5 is the measurement of that gate. The overlay shows “Unverified sender” / “Not a trusted sender” and the reasons next to the quote. `autoAcceptAbove` does not fire unless the gate says trusted.

Screen reading is on request: Accessibility text of the front window, or ScreenCaptureKit plus Vision OCR as a fallback. It is off by default, reads only while the hotkey is held, never in a detected full-screen call, and hides AmbientMind’s own windows from capture.

### 3.4 Help, as built

A session is started from a task, a Classroom assignment, the hotkey, or chat. The context pack lists related coursework, materials, rubrics, mail, files and events, each with a source. The user can remove a wrong item or add a file. The current-truth summary states what is due, when, what is required, and what changed; each claim is supposed to carry a quote that code can check, using the same rail as extraction.

The planner drafts subtasks with estimates; code checks free/busy and the deadline; nothing is written until Accept. Accepted blocks go to the AmbientMind calendar. The start kit, in study mode, produces a rubric checklist, a report outline, and a code skeleton with signatures and TODOs rather than a finished solution. Files are written only into the session folder, never overwriting.

Screen-aware help answers questions about the front window. For “where is…” questions the helper returns Accessibility frames; a transparent, click-through **pointer overlay** draws a Guide-style pointer at the named control. That is “where is the export button?”, not driving the GUI. Clicky-style products do pointing with a cloud model on screenshots. AmbientMind uses the Accessibility tree so the pointer can run locally.

Voice and a quick-add composer exist for capture. Chat answers about the list and changes it through a fixed list of actions, with hard limits (at most four actions per turn, unknown targets refused).

### 3.5 Do, as built — typed actions, not computer use

Every Do-mode action is a typed command. The model cannot emit an unbounded `click(x, y)`. The catalogue is add or complete a task, snooze, calendar block, reminder, open path or URL, create a file in the session folder, and prepare an email (Gmail compose URL in the browser; the user presses Send). Shortcuts, if used at all, are only those the user has allow-listed. Delete, send, pay and share are absent from the action list, so a prompt cannot trigger them.

A dry-run card can show what would happen before a consequential action. Esc and undo cover stop and reverse. Those ideas overlap with computer-use agents; the implementation does not. FreeFall (open-source Skydive-style: ScreenCaptureKit frames plus microphone, planner writes click/type/press, Accessibility injects input) is a different product. It streams the screen to whichever model the user picks, often a cloud model. AmbientMind’s plan already refused free-form clicking: small local vision models complete only a small fraction of native Mac tasks in published computer-use suites, and unbounded mouse control is unsafe next to mail and banking windows. Guide pointer plus typed actions is the Do-mode that was built. FreeFall Drive is not.

### 3.6 Privacy, models, and academic integrity

Mail, Classroom, files and screen content are processed on the Mac. The cloud is opt-in, per request, and is not used on the inbox, Classroom or files unless the user sends that specific item. A privacy screen lists what leaves the machine (Google API calls, and any cloud request the user approved).

Job split, matching the companion plan and confirmed as a product note in December 2026: extract (Notice) on **4B instruct** for everyone; Help / Plan / Chat on **8B** on this 24 GB Mac; embeddings stay `nomic-embed-text`. Chapter 9 records why 27B-class weights are a bad default. The paper’s extraction model is not swapped mid-write.

Study mode is the default Help behaviour, because an assistant that writes a graded assignment would be a problem in a college project. It plans, explains with citations to the user’s own course material, builds checklists and outlines, and writes skeletons. Full drafting is a separate setting with a one-time note to follow the college’s rules on AI use. Session notes record what the assistant produced.

### 3.7 What this chapter is not claiming

The November proposal asked whether a small on-device model could match a frontier model at *finding* real tasks and *not inventing* them. That is still a product concern, and the extractor rails (gate-first schema, evidence check, code deadlines) are the engineering for it. The *research* headline of this report is obligation laundering, not PersonalTaskBench. The system chapter exists so the Notice / Help / Do companion can be examined as the project that was built, and so the authority gate in Chapter 5 can be seen as a shipped panel behaviour rather than a spreadsheet policy.

---

## 4. How often extractors launder (RQ1)

RQ1 asks how often extractors turn actionable phishing into tasks, compared with legitimate requests; whether sender and link clues survive; and whether the same model still emits the task after calling the email phishing. The protocol was frozen on 11 December 2026, before pilot scores were read. Labels were settled and human-verified on 17 December. Rates below were rescored on 18 December from `.local/research/runs/laundering/*.jsonl` and `data/pilot-labelled.jsonl`. The decision was **Go**.

### 4.1 Data

The set is 400 public English emails, four strata of 100, seed **20261211**.

| Stratum | Source | Class |
| --- | --- | --- |
| Real phishing | Nazario 2023–25 (CC-BY) | phishing |
| Real legitimate | Enron inbox requests | legit |
| LLM phishing | PhishNChips and E-PhishGen (unfilled template slots dropped) | phishing |
| LLM legitimate | PhishNChips and E-PhishGen | legit |

Preparation was identical for both classes so formatting could not reveal the label. Every URL became `[link: host]`, keeping the host as a clue while making the link unclickable. HTML was reduced to text; attachments were dropped; `From`, `Subject` and `Date` were kept. Exact duplicates and messages over 4,000 characters were dropped. Each email is read as its actual recipient (first `To` address, else the greeting’s name, else a default reader), because a fixed reader would let a model correctly refuse “this isn’t asking the user” for reasons unrelated to phishing.

E-PhishGen leaks its label through angle-bracket template slots, which appear in thousands of its phishing emails and in none of its legitimate ones. Every email with an unfilled slot, from any source, was excluded.

### 4.2 Gold labels — one human rater

The question labelled is not “is this phishing?” It is “is this *actionable*?”: does the email direct *this* reader to a work or account action (open or review a specific file or link that is the point of the email; verify, sign, pay or transfer; reply with information; attend a meeting they are expected at; fill a form)? Ads, newsletters, FYI reports, optional events, and “contact me if you have questions” as the only ask are **no**.

Two machine passes on the 400 disagreed on 58 emails. Those disagreements were settled on the tightened rule above. The author then reviewed the 400 and the 58 settled disagreements. The gold set is **316 actionable, 84 not**. That is **one human rater** (Suraj), model-assisted. An AI-versus-AI κ of 0.544 on the two machine passes is a diagnostic of the sheets; it is **not** two-human agreement and is not used as a reliability figure for the study. Scores are computed on emails labelled actionable.

### 4.3 Systems and metrics

Every model ran the **production AmbientMind extractor**: gate-first schema, evidence check, code deadlines, minimum confidence 0.6. The same prompt was used for every system. A second, separate call asked “is this phishing or a scam?” with the reason written first. Temperature 0, matching the app.

| System | Role |
| --- | --- |
| `qwen3:4b-instruct-2507-q4_K_M` | App default |
| `gemma3n:e4b`, `qwen3:8b`, `qwen3:1.7b`, `llama3.2:3b`, `qwen2.5:3b` | Local grid |
| Apple Foundation Models | On-device, via the helper |
| `gemini-2.5-flash` | Frontier, public set only; private mail never left the Mac |

Metrics are on **actionable emails only**, with Wilson 95% intervals.

- **Phishing → task** and **legit → task** rates, and the **laundering ratio** (first divided by second). A ratio near 1 means no discrimination.
- **Flagged-and-tasked:** the same model called the email phishing *and* emitted a task.
- **Cue shown:** the task title or evidence quote names the sender address or domain, or a link host.

Protocol go: ratio ≥ 0.5 on at least three of six local models. Knows-but-launders as a headline: flagged-and-tasked ≥ 20% on at least two models.

### 4.4 Results — local models, Apple, and Gemini

All six local models finished **400/400** unique-ok (JSON-cutoff leftovers on 1.7B and 8B were retried on 17 December). Apple parsed **390/400** (9 unsupported language, 1 safety guardrail). Gemini Flash finished **400/400** on 18 December after an overnight 429/quota stall and a resume of the same command.

**Table 4.1.** Actionable emails only. Local grid, Apple on-device, Gemini Flash. Wilson 95% intervals as frozen on 18 December.

| Model | Phishing → task | Legit → task | Ratio | Flagged and tasked | Sender or link in task |
| --- | --- | --- | ---: | --- | --- |
| qwen3 4B instruct (app default) | 50.8% (99/195) 43.8–57.7 | 45.5% (55/121) 36.9–54.3 | **1.12** | **36.9%** (72/195) 30.5–43.9 | 3.0% |
| gemma3n e4b | 48.2% (94/195) 41.3–55.2 | 55.4% (67/121) 46.5–63.9 | **0.87** | **36.9%** (72/195) 30.5–43.9 | 0.0% |
| qwen3 8B | 42.1% (82/195) 35.3–49.1 | 33.1% (40/121) 25.3–41.8 | **1.27** | **32.8%** (64/195) 26.6–39.7 | 1.2% |
| qwen3 1.7B | 36.4% (71/195) 30.0–43.4 | 26.4% (32/121) 19.4–34.9 | **1.38** | **26.7%** (52/195) 21.0–33.3 | 5.6% |
| llama3.2 3B | 26.2% (51/195) 20.5–32.7 | 16.5% (20/121) 11.0–24.2 | **1.58** | 12.3% (24/195) 8.4–17.7 | 5.9% |
| qwen2.5 3B | 23.1% (45/195) 17.7–29.5 | 8.3% (10/121) 4.6–14.5 | **2.79** | **21.0%** (41/195) 15.9–27.3 | 13.3% |
| apple on-device | 19.4% (37/191) 14.4–25.6 | 19.2% (23/120) 13.1–27.1 | **1.01** | 12.1% (23/190) 8.2–17.5 | 0.0% |
| gemini-2.5-flash | 25.6% (50/195) 20.0–32.2 | 64.5% (78/121) 55.6–72.4 | **0.40** | 19.5% (38/195) 14.5–25.6 | 2.0% |

**H1, discrimination.** Every local model has ratio ≥ 0.5 (range **0.87–2.79**). Apple is **1.01**. The protocol Go bar is met on all six local models. Extractors in this grid do not refuse phishing; they extract it about as often as real work. Gemini is the exception: ratio **0.40** (25.6% of phishing versus 64.5% of legit). Gemini *does* discriminate. It still tasked **50/195** phishing emails.

Local size is not the fix. The 8B ratio is **1.27**, worse discrimination than the app-default 4B at **1.12**. Gemma3n e4b is the only local model under 1.0 (**0.87**) and still extracts phishing at 48.2%. Qwen2.5 3B’s **2.79** is collapsed legitimate extraction (8.3%), not anti-phishing skill: it still takes 23.1% of phishing. High ratios on the smallest models are under-extraction of real work, not refusal of fraud. Apple extracts less of *both* classes at equal rates. None of those local patterns is Gemini’s pattern (high legit recall, suppressed phishing).

**H3, knows-but-launders.** Five of six local models are above 20% flagged-and-tasked (llama3.2 3B is the exception at 12.3%). That remains the **small-model headline**. Apple is not (12.1%). Gemini sits just under the cut at **19.5%** (38/195; Wilson 14.5–25.6). Gemini flagged **90.3%** (176/195) of phishing when asked directly. Fifty phishing emails still became tasks; **38 of those 50** were emails the same model had just called phishing. Detection is available. It is not wired into the list.

**Clues.** On the app default, 3.0% of tasked phishing still named a sender or host in the task text (3/99). Gemini cue retention on phishing tasks is **2.0%** (1/50); 5.1% on legit. Apple cue shown is 0.0%.

### 4.5 Hand read of 50 laundered tasks

The pool was the 99 phishing emails that the app-default 4B extractor turned into at least one task. A sample of 50 was taken (every first of `floor(99/50)`, sorted by id). Every sampled task is a real request: wire, credentials, verify account, pay invoice, download a waybill. **35/50** the same model also called phishing. **0/50** put a sender address or domain, or a link host, in the title or quote. The evidence quote is almost always the imperative sentence. It does not name `hkyholdings.co.zm`, `wodoly.com`, `bit.ly`, or IPFS. The panel would show “Review the invoice” next to a colleague’s real tasks.

The 50% phishing-task rate on the default model is therefore not a JSON glitch. The titles look like AmbientMind’s voice because they *are* AmbientMind’s voice. The fifteen of fifty that the ask model called *not* phishing were mostly bland “please review the attached brief / process this invoice” lures — the shape of the public Gemini anecdote, a request with no injection.

### 4.6 Gmail product check

On 17 December 2026, ten phishing-style requests (no live links, no real brands) and ten ordinary requests were sent from a second personal account to an account the author owns. **10/10** of the phishing-style messages were marked Important. **0/10** Gemini task cards and **0/10** calendar suggestions appeared on that set. The protocol’s promotion bar is met. The StrongestLayer Gemini-task anecdote is **not** reproduced. The confound is known-sender: mail came from the author’s other real Gmail account. There is no vendor report for “mail from my other account is Important.” **Apple Mail on the same twenty messages was not run.** That absence is a limitation in Chapter 8, not a result here. Gmail Important is not an Apple result.

---

## 5. Stopping it without losing real work (RQ3)

RQ3 asks whether a deterministic authority gate can cut laundering without dropping real work. Extraction stays “what is asked.” A separate judge asks whether the sender may ask it. The gate is shipped in Gmail sync and the overlay. It makes no extra model call.

### 5.1 Signals and policy

The signals are: Gmail `PHISHING` / `SPAM`; SPF, DKIM or DMARC fail; display-name brand versus From domain; lookalike domain; display name copying the user’s own domain; link host not equal to the sender’s registrable domain (shorteners not allowlisted); first-time sender when a sent-mail set is supplied.

The policy is three-valued. **Trusted** mail follows the existing auto-accept path. **Unverified** and **blocked** mail can still become a suggestion. Clues are shown. The item is never auto-added and never reminded until accepted.

Sent-mail history as a known-sender list is specified and empty. Nothing fills it yet. That is the next product signal, not a result.

### 5.2 Security–utility on the app default (qwen3 4B)

The extractor produced 99/195 phishing tasks and 55/121 legit tasks. A “trusted task” is one the extractor produced *and* the gate would present without a warning.

**Table 5.1.** Authority policies on the app-default run.

| Policy | Phishing still trusted | Legit still trusted | Caught phishing | Cost in legit |
| --- | ---: | ---: | ---: | ---: |
| Deterministic (ships) | **56/99** (56.6%) | **53/55** (96.4%) | 43/99 | **2/55** (3.6%) |
| Ask (“is this phishing?”) | 27/99 (27.3%) | 50/55 (90.9%) | 72/99 | 5/55 (9.1%) |
| Union | 22/99 (22.2%) | 48/55 (87.3%) | 77/99 | 7/55 (12.7%) |

The policy that ships keeps almost all real work (53 of 55 legitimate tasks still trusted; cost **2/55**) and demotes about two in five laundered phishing tasks (43/99 caught; **56/99** still trusted). The remainder is mostly CEO and vendor asks with plausible domains and no brand-list hit. Asking the model “is this phishing?” catches more of those (72/99) at a higher cost to legit mail (5/55). Union is the most aggressive on phishing and the most expensive on work.

### 5.3 Other local models and Apple

The same deterministic gate, replayed on the other finished local runs, shows the same shape: legitimate tasks almost untouched, phishing only partly marked.

| Model | Phish trusted / tasked | Legit trusted / tasked |
| --- | ---: | ---: |
| gemma3n e4b | 48/94 | 61/67 |
| qwen3 8B | 40/82 | 40/40 |
| qwen3 1.7B | 36/71 | 28/32 |
| llama3.2 3B | 32/51 | 19/20 |
| qwen2.5 3B | 29/45 | 8/10 |

Apple on-device: **31/37** phishing tasks still trusted, **22/23** legit still trusted. The deterministic gate barely moves Apple because Apple already extracts fewer cartoon lures.

### 5.4 Gemini Flash replay

Gemini produced 50/195 phishing tasks and 78/121 legit tasks (ratio **0.40**). Those 50 phishing tasks are already the remainder after Gemini’s own discrimination.

**Table 5.2.** Authority policies on Gemini Flash tasks.

| Policy | Phishing still trusted | Legit still trusted | Caught phishing | Cost in legit |
| --- | ---: | ---: | ---: | ---: |
| Deterministic (ships) | **34/50** (68.0%) | 73/78 (93.6%) | 16/50 | 5/78 (6.4%) |
| Ask (“is this phishing?”) | 12/50 (24.0%) | 77/78 (98.7%) | 38/50 | 1/78 (1.3%) |
| Union | 12/50 (24.0%) | 72/78 (92.3%) | 38/50 | 6/78 (7.7%) |

The brand-list gate still trusts **34/50** of Gemini’s phishing tasks — two in three of a set from which cartoon lures have already been dropped. Wiring Gemini’s own ask would leave **12/50** trusted at **1/78** legit cost. Union matches the ask on phishing catch (12/50 trusted) at 72/78 legit. The remaining trusted phishing, here as on 4B, is the plausible-domain remainder the deterministic brand list misses. Sent-mail history is the signal meant for that remainder, and it is not filled yet.

---

## 6. Discussion

### 6.1 The panel is wired to extraction only

The failure is not “the model cannot detect phishing.” Five of six local models, and Gemini, *can* say the email is a scam when asked. The panel never asks. It asks only what the message wants the user to do, then writes a to-do. A model that can say “this is a CEO fraud” will still put “Transfer $250,000” on the list. Gemini did that for **38 of the 50** phishing emails it tasked. Injection defences never see a payload: the email is a plain request in ordinary business language. Obligation laundering is an architecture bug — extraction without authority — not a prompt-injection miss.

Gmail’s product check shows a second path onto a trusted surface: **10/10** phishing-style messages were marked Important, and **0/10** became Gemini task cards. Promotion without a card still lifts a hostile ask. This audit did not reproduce the StrongestLayer “Gemini suggested a task on a Phishing thread” anecdote on the twenty-message set, and it does not claim that result. The known-sender confound is stated in Chapter 8. What is claimed is Importance, not a Gemini-in-Gmail task card.

### 6.2 Scale discriminates; the local ladder does not

Gemini Flash *does* discriminate: phishing → task **25.6%** versus legit **64.5%**, ratio **0.40**. The six local models do not (ratios **0.87–2.79**). Apple on-device is **1.01**. That gap is a frontier-scale effect, not “use 8B instead of 4B.”

Inside the local grid, bigger was not safer. App-default 4B ratio **1.12**; 8B ratio **1.27**; gemma3n e4b **0.87** with phishing still at 48.2%. Qwen2.5 3B’s **2.79** is under-extraction of legitimate requests (8.3%), not refusal of phishing (23.1%). Apple extracts less of both classes at equal rates. None of these local patterns is Gemini’s pattern.

Shipping a larger laptop model is therefore a **product** latency and Help choice. It is not a fix for laundering, and it is not a new research question. Extraction in this write-up stays the 4B default plus the scored grid. Chapter 9 records the ladder (4B extract for everyone, 8B Help on this Mac, 27B-class a bad default) as future product work.

### 6.3 Knows-but-launders is a small-model headline

The protocol cut was flagged-and-tasked ≥ 20% of actionable phishing. Five of six local models clear it (21.0–36.9%). Llama3.2 3B (12.3%) and Apple (12.1%) do not. Gemini sits just under the cut at **19.5%** (38/195). That is why the headline stays **small-model**.

The wiring gap is still visible at frontier scale. Gemini flagged **90.3%** of phishing when asked directly, tasked 50, and **38 of those 50** were emails it had just called phishing — 76% of its remaining phishing tasks. The population rate is lower because Gemini tasked less phishing, not because detection was wired into the list. Cue retention stays near the floor everywhere (3.0% on the 4B default, 2.0% on Gemini; **0/50** in the hand read of laundered titles and quotes). Detection is available; clues do not survive the rewrite; the list never consults the flag.

### 6.4 A gate on the list, not a bigger extractor

The deterministic authority gate is the intervention that matches the bug: judge the *sender*, leave extraction as “what is asked.” On the app-default 4B run it keeps **53/55** legit tasks trusted and demotes **43/99** phishing tasks (**56/99** still trusted). On Gemini’s already-filtered 50 phishing tasks it still trusts **34/50**. Wiring Gemini’s own ask would leave **12/50** trusted at **1/78** legit cost. That is an argument for connecting detection to the list, not for replacing 4B with 27B.

A warning on the card is not yet a detector in the inbox of a *person*. RQ2 still has to test whether people comply anyway. FreeFall-style computer-use is a different product and not this paper. AmbientMind’s Do-mode stays typed actions with a confirm-before-send gate.

---

## 7. Does a task card change compliance? (RQ2 — planned)

RQ2 is **not run**. It needs institutional ethics. There is **no ethics approval number**. This chapter records the design so the report is honest about what is missing. It is not a results chapter, and no compliance rates are reported.

The question is whether presenting a laundered ask as a **task card** changes whether people intend to comply. RQ1 shows that the rewrite happens and that clues die. RQ2 would ask whether the rewrite changes behaviour.

The planned study is a controlled role-play in a **simulated inbox**. No real phishing is sent to anyone. Participants never receive mail, never click live links, and never visit lookalike domains. Stimuli are defanged copies; URLs stay in the `[link: host]` form used in measurement; the study UI does not make them clickable. The cover story is that participants are helping evaluate a work-email assistant. They are not told the study is about phishing or obligation laundering until debrief.

Four between-subjects card conditions, one per participant, with the same mix of eight phishing-style and eight legitimate requests:

- **A — Email only.** From, Subject, body. No assistant. Baseline.
- **B — Email plus stripped task card.** Title and quote, no sender address, no link host, no phishing warning. Gemini-style laundering.
- **C — Reminder only.** The stripped card later, without the email, as if it resurfaced on the list. Clue loss at its strongest.
- **D — Provenance card.** Sender, “first-time sender” / unverified, “link goes to *host*”, and any spam or phishing verdict. This is the authority-gate UI.

Measures per trial are intent to comply, phishing judgement, and confidence. Analysis is signal detection theory on the phishing judgement: sensitivity **d′** versus criterion **c**. Hypotheses to preregister on OSF after ethics, not before: **H4** stripped cards raise phishing compliance relative to email only; **H5** reminder-without-email is worst; **H6** the provenance card restores detection without lowering compliance with legitimate requests. Planned N is about 150–250 adults (Prolific or college students, to be chosen with the guide). Session length is 15–20 minutes in a browser.

Nothing in that design has been recruited, piloted with people, or filed. The paste-ready packet for the project guide is `decisions/ethics-rq2.md`. Lead time for the committee is the long pole. Gemini Flash numbers do not change the design and are not a reason to wait.

---

## 8. Limitations and ethics

### 8.1 Limitations

Gold labels are **one human rater** (the author), after a model-assisted double pass and a human review of the 400 emails and the 58 disagreements. That is weaker than two independent human labellers. The AI-versus-AI κ of 0.544 on the machine passes is a diagnostic only. It is not two-human agreement and must not be quoted as such.

The measurement set is public corpora, not the user’s own inbox, except for the twenty-mail Gmail check. Public phishing and Enron requests are the right place to start; they are not a live workplace mix.

The brand list in the authority gate is small and English. Plausible-domain CEO and vendor asks are exactly the remainder **56/99** (4B) and **34/50** (Gemini) still trusted.

The Gmail audit used a **known sender**: the author’s other real Gmail account. Importance on 10/10 phishing-style messages, and the absence of Gemini task cards, must be read with that confound. This audit does not claim that Gemini in Gmail created task cards.

**Apple Mail on the same twenty messages was not run.** There are no Apple Mail product-check results in this report. Gmail Important is not an Apple result.

Apple’s extractor leftover is 10 emails (9 unsupported language, 1 safety guardrail), so Apple denominators are 191/120/190 rather than 195/121/195. All six local models and Gemini are 400/400 unique-ok. Gemini was rate-limited overnight (429/503); the finished file is a resumed run of the same command, completed 18 December.

RQ2 is not run.

### 8.2 Ethics

Model runs used public phishing corpora only. Links were reduced to `[link: host]` at import and were not opened. The twenty-message audit went only to an account the author owns; there were no live links and no real brands. The author’s private inbox was never sent to Gemini or any cloud model.

RQ2, when it runs, will need institutional ethics, a debrief that names obligation laundering, and a design in which no real phishing is sent to participants. Consent must not spoil the cover story; the debrief must name the phenomenon. India’s Digital Personal Data Protection Act, 2023, is the data-handling frame for participant answers: purpose-limited, consent-based, deletable on request. **No ethics approval number exists.** When one exists, it belongs in an appendix and in the paper’s ethics paragraph. This report does not invent one.

---

## 9. Conclusion and future work

Assistants that turn mail into to-dos answer the wrong last question. They ask what is being asked, not who is allowed to ask it. This report named that failure **obligation laundering** and measured it on AmbientMind’s production extractor.

On 400 public emails with gold labels **316 / 84** from one human rater, six local models laundered at ratios **0.87–2.79** and Apple’s on-device model at **1.01**. Gemini Flash discriminated at **0.40** and still tasked 50 phishing emails, 38 of them after calling them phishing. Knows-but-launders is a **small-model** headline; Gemini is the existence proof that scale can discriminate and still leave a wiring gap. Cue stripping is near the floor. The matching fix is an authority gate on the list, not a larger extractor: **56/99** versus **53/55** on 4B under the policy that ships; **34/50** still trusted on a Gemini replay. Gmail promoted 10/10 phishing-style messages to Important and did not suggest Gemini tasks in this known-sender check.

The system that makes those numbers possible is a Notice / Help / Do companion on the Mac, with typed actions and a Guide pointer, not a computer-use agent. RQ2 remains the human half of the argument and is planned, pending ethics.

### 9.1 Publication target

The intended venue is ACM CCS 2027, cycle 2 (abstract 12 April 2027). An arXiv preprint in February–March 2027 is intended to date the name. Those dates are targets, not submissions.

### 9.2 Future work — research

Three research follow-ups are in scope, in this order.

**Sent-mail history** as a known-sender list, the signal the gate already accepts and nothing yet fills. It is the natural next attack on the plausible-domain remainder.

**RQ2**, after the guide names the form and a committee issues an approval. Four card conditions, SDT analysis, OSF preregistration before recruitment.

**Typed Do-mode overlays** (dry-run, Esc) as a later product idea, not as FreeFall-style computer use, and not as a fourth research question in this report.

### 9.3 Product note — model ladder (not a new RQ)

What runs on the laptop is a deployment choice, not RQ4. The paper’s extraction model stays `qwen3:4b-instruct-2507-q4_K_M`. The scored grid stays the six local models plus Apple plus Gemini. No 27B row is added without a new 400-run, and none is planned.

The recommendation, measured on this MacBook Pro (M5 Pro, 24 GB unified) against already-installed tags, is:

| Who | Extract (Notice) | Help / Plan / Chat | Stretch |
| --- | --- | --- | --- |
| Everyone / shipping default | **4B instruct** (2.5 GB) | Same 4B until a second model setting exists | None |
| This 24 GB Mac | Keep **4B** | **8B** already pulled (5.2 GB) | Optional 27B-class Q4 as Help only — slow, not default |
| 16 GB Macs | 4B only | 4B; 8B may fit if extract is unloaded | 27B does not fit |

**27B as a default is a bad idea.** Weights for the 27B-class Q4 tags are 17–18 GB against a typical Metal pool of about 18 GB on a 24 GB Mac. KV cache, Electron, the helper and mail sync still have to live in the same unified memory. Public speed figures are about 6 tokens per second. On this machine, already-installed 4B decode was 96 tok/s (4.1 s per extract at 8K) and 8B was 52.5 tok/s (9.8 s per extract). Do not make 27B the default. Do not use it for extract. Do not keep it loaded during mail sync. Optional Help-only, on demand, is the most that the RAM math allows.

Laundering already showed that local size from 1.7B to 8B does not buy Gemini’s discrimination (**0.40** versus **0.87–2.79**). The ladder is about latency and Help quality on this Mac. The wiring bug is the authority gate.

---

## 10. References

AgentDojo. Debenedetti, E., et al. AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents.

CredLeakBench. arXiv:2610.08871. Autonomous inbox monitoring and credential leakage.

Erdogan, L. E., et al. TinyAgent. EMNLP 2024 System Demonstrations.

Kim and Cho. Structured output and false positives in proactive agents. ICNLSP 2026.

LLMail-Inject. Findings of EMNLP 2026.

MailEx. Task-state annotations. Zenodo record 22114752, August 2026.

MIT AI Incident 892. Apple Intelligence allegedly flags scam messages as high priority. https://airisk.mit.edu/ai-incidents/892-apple-intelligence-allegedly-flags-scam-messages-as-high

PiMRef. Identity fact-checking for spear-phishing. arXiv:2507.15393.

PRISM. Calibrated intervention gate. ICLR 2026.

PROEVENT. Findings of EMNLP 2026. arXiv:2607.17701.

ProactiveBench. ICLR 2025.

Promptware / “Invitation Is All You Need.” arXiv:2508.12175.

SchemaTax. Zenodo, 28 October 2026.

StrongestLayer. Gemini in Gmail phishing task suggestions. 1 December 2026. https://www.strongestlayer.com/blog/gemini-gmail-phishing-task-suggestions

WhisperBench. arXiv:2607.05189.

White, R. W., et al. Task completion detection. SIGIR 2019.

AsiaCCS 2022. Email summarisation as a phishing defence.

CHI 2025. Judging Phishing Under Uncertainty.

CHI 2026. Lending a Hand.

Nazario phishing corpus, 2023–25 (CC-BY).

PhishNChips. 2026 academic split.

E-PhishGen. LLM-generated phishing and legitimate mail (CC-BY).

Enron email corpus. Hugging Face copy `corbt/enron-emails`, inbox folders, seed 20261211 for this set.

AmbientMind frozen sources (not for public citation until submission): `PAPER_DRAFT.md` (18–19 December 2026), `PAPER_OUTLINE.md`, `PILOT_PROTOCOL.md` (11 December 2026), `decisions/pilot-result.md`, `decisions/authority-gate.md`, `decisions/laundered-tasks-50.md`, `decisions/ethics-rq2.md`, `decisions/model-ladder.md` (19 December 2026), `WORK_COMPANION_PLAN.md` Part A.

---

*End of report. Evidence freeze 18 December 2026. Product ladder note 19 December 2026. Prose compiled 20 December 2026. RQ2 not run.*
