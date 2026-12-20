# AmbientMind

## A Private, Proactive Work Companion for the Desktop — and a Study of Whether Small On-Device Language Models Can Reliably Understand Personal Communication

**Project proposal**

| | |
| --- | --- |
| Proposer | Suraj Singh Shekhawat |
| Programme | B.Tech, Computer Science and Engineering — final-year major project |
| Guide | *(to be filled)* |
| Platform | macOS (Apple Silicon) first |
| Document date | 5 November 2026 |
| Status | Proposal. Confidential until publication; not for the public repository. |

---

## Abstract

People's work arrives through messages: an assignment in Google Classroom, a deadline change in an email, a meeting invite, a request from a manager, a revision from a client. Keeping track of what each message asks, gathering what is needed to do it, and following it through is a large, invisible share of everyday work. AI assistants can help, but today's capable assistants run in the cloud. They require people to upload exactly the data that is most private (their mail, coursework, files and screen), and they wait to be told what to do instead of noticing.

This project proposes **AmbientMind**, a desktop work companion that will:

1. **Notice** what a person needs to do by reading their mail, calendar, Google Classroom and (on request) their screen.
2. **Help** them do it: gather everything related to a piece of work into one place, explain the current requirements and deadlines with quoted sources, build a plan in their calendar, prepare a start (checklists, outlines, code skeletons), answer questions about the screen while they work, and handle follow-ups.
3. **Do** small, safe actions on their behalf, with risky actions always requiring approval.

All private reading will run **on the user's own Mac** with small open-source language models.

Running locally creates the project's central research problem. Small models are private but less reliable than large cloud models, and the most damaging error for an assistant that reads unprompted is **inventing work that does not exist**, because most messages ask nothing of the reader. The research component asks:

> **Can a small language model running entirely on a laptop be made as reliable as a large cloud model at reading a person's messages and working out what they need to do — and what does it take?**

To answer it, the project will:

1. Build **PersonalTaskBench**, a human-labelled benchmark of real workplace email, student email, Classroom announcements and code-mixed (Hinglish) messages, preserving the natural rarity of real tasks.
2. Measure the gap between laptop-sized models (0.6B–12B parameters) and a frontier cloud model.
3. Test, one at a time and with proper statistics, which techniques close it: output design, verification against quoted evidence, code-computed deadlines, worked-example selection, and fine-tuning a small model using a large model as teacher.
4. Test whether the improvements transfer to new kinds of messages.

The expected outputs are:

- a working, open-source desktop application;
- a public benchmark;
- a research paper aimed at ACL Rolling Review;
- a system-demonstration paper.

---

## Table of contents

1. Introduction
2. Background and literature survey
3. Problem statement, aims and objectives
4. The proposed system: AmbientMind
5. Use cases and user scenarios
6. System architecture and design
7. Integrations, permissions and requirements
8. Safety, privacy, ethics and academic integrity
9. The research component
10. Evaluation of the system
11. Feasibility, risks and mitigations
12. Work plan and deliverables
13. Expected outcomes and publications
14. Conclusion
15. References

---

# 1. Introduction

## 1.1 The problem

Much of modern work is coordination that arrives as messages. A student's week is defined by assignments posted in Google Classroom, corrections and extensions sent by email, lab schedules and exam notices. An office worker's week is defined by requests in email and chat, meeting follow-ups and shared documents. Freelancers, researchers, job seekers and small-business owners live the same pattern.

Three things make this hard.

1. **The requests are buried.** Most messages ask nothing of the reader: newsletters, notifications, FYIs, replies to others. The few that do ask for something are mixed in with them, phrased indirectly, and often changed later by another message.
2. **The context is scattered.** Doing a piece of work means collecting its brief, its rubric or requirements, related emails, files and dates from several places.
3. **Follow-through is manual.** Plans, reminders, follow-up emails and checking that something was actually handed in are left to the person.

Research on email and personal information management has documented this burden for decades: email used as a task manager (Whittaker and Sidner, 1996), the difficulty of keeping to-do lists in sync with reality (Bellotti et al., 2004), and the cost of interruptions to work (Mark et al., 2008; Iqbal and Horvitz, 2007).

## 1.2 Why existing AI assistants do not solve it

Since 2025, AI assistants that act for the user have become mainstream, but they leave a clear gap.

- **They run in the cloud.** Claude Cowork (Anthropic; preview January 2026, generally available April 2026), Microsoft Copilot Cowork (released June 2026) and ChatGPT Work (OpenAI, July 2026) send the user's files and context to the provider's servers. Many people, colleges and employers cannot or will not do that with mail, grades, client data or internal documents.
- **They wait to be told.** Delegated agents need the user to describe the goal and supply the context. Voice-and-screen assistants such as HeyClicky and Atticus act only when the user presses a hotkey. None of them notices, on its own, that a new assignment or a changed deadline has arrived.
- **Reliable personal assistants are hard even for the largest companies.** Apple delayed its personal-context Siri in March 2025. Its software chief, Craig Federighi, said the first version "didn't converge… quality-wise," and that "when it comes to automating capabilities on devices in a reliable way, no one's doing it really well right now." When Siri AI shipped in the iOS 27 beta on 14 September 2026, much of its processing ran on Apple's cloud, and early users reported reliability problems.

## 1.3 The proposed solution

AmbientMind will be a desktop work companion that sits quietly in a corner of the screen and works in three modes.

| Mode | What AmbientMind will do |
| --- | --- |
| **Notice** | Read mail, calendar and Classroom continuously, and the screen when asked; work out exactly what the user personally needs to do and by when; show each item with the sentence it came from |
| **Help** | When the user starts a piece of work ("help me with the DBMS assignment"), gather everything related into a *work session*, summarise the current requirements with sources, build a plan in the calendar, prepare a start, answer questions about the screen, and track follow-ups until the work is handed in |
| **Do** | Carry out small, typed, reversible actions (calendar blocks, reminders, opening files, preparing email drafts) with risky actions always requiring approval and dangerous ones not possible at all |

Three principles distinguish it:

1. **Private by architecture.** Mail, coursework, files and screen content will be processed on the user's Mac. A cloud model will only be used when the user explicitly sends a specific item to it.
2. **Proactive, not just reactive.** It notices work before being asked.
3. **Measured, not guessed.** Every decision to act unprompted will rest on reliability measured in the research component.

## 1.4 The research problem

Running locally means using **small language models**, roughly 1 to 12 billion parameters, the size that fits in a laptop's memory. Small models are private, fast and free to run, but less capable than frontier cloud models. For an assistant that reads unprompted, three kinds of error matter:

1. **Missing** a real request.
2. **Inventing** a request that is not there. For example, turning "I sent the report yesterday" into "send the report", or "Register now!" in a newsletter into a task.
3. **Getting the deadline wrong.**

The second error is the critical one. Because most messages ask nothing of the reader, even a small rate of invented tasks fills the user's list with noise and destroys trust. Recent benchmarks confirm that AI agents tend to "overact" when no action is needed (PROEVENT, 2026; ProVoice-Bench, 2026). No study has established whether laptop-sized models can be made reliable at this job, or which techniques achieve it. That is the research question of this project (Section 9).

## 1.5 Contributions

The project will contribute:

1. **A working system:** AmbientMind, an open-source, local-first desktop work companion with Gmail, Google Calendar, Apple Calendar and Reminders, Google Classroom, local files, voice and screen awareness, work sessions and a safe action layer.
2. **A benchmark:** PersonalTaskBench, human-labelled, preserving the natural rarity of tasks, across workplace and student communication, with evidence spans and trap categories.
3. **A measurement:** the first systematic comparison of laptop-sized models against a frontier cloud model on unprompted task understanding from personal messages.
4. **A set of tested techniques:** which output designs, verification steps, example choices and training recipes close the gap, and how their effect depends on model size.
5. **A deployment result:** a measured policy for when an assistant may act automatically, built into the product.
6. **Publications:** a research paper (ACL Rolling Review) and a system-demonstration paper.

---

# 2. Background and literature survey

This survey covers eight areas. For each, it states what is known and what remains open for this project.

## 2.1 Email, tasks and personal information management

- **Email as a task manager.** Whittaker and Sidner (CHI 1996) showed that people use their inboxes to manage tasks, not only to communicate, and that this leads to overload. Dabbish and Kraut (CSCW 2006) linked email overload to the volume and handling of work-related mail.
- **To-do lists drift from reality.** Bellotti et al. (*What a To-Do*, CHI 2004) found that people's difficulty is less in prioritising than in keeping lists in step with obligations that keep changing.
- **Requests in email can be identified, with care.** Lampert, Dale and Paris (2007) showed that human annotators agree well on whether an email contains a *request for action* (κ = 0.78) and less on *commitments to act* (κ = 0.54). Their NAACL 2010 work showed that classifying only the relevant parts of an email cut request-detection errors by 41%. Cohen, Carvalho and Mitchell (EMNLP 2004) classified emails into speech acts such as request, propose and commit.
- **Summarising email around tasks.** Corston-Oliver et al. (2004) proposed task-focused summarisation of email.

**Open:** this work predates modern language models, and its methods (annotation from the recipient's point of view) are directly reusable for evaluation.

## 2.2 Task and event extraction with language models

- **Smart To-Do** (Mukherjee et al., ACL 2020) generates to-do items from emails already known to contain a commitment. Because positives are pre-selected, a model can never be penalised for inventing tasks.
- **MailEx** (Srivastava et al., EMNLP 2023) is an event and argument extraction dataset of about 1.5k email threads from enterprise mail. It is dense in events and does not evaluate at the natural rate at which tasks occur.
- **Kim and Cho** (ICNLSP 2026) showed that preserving email thread structure reduces false positives in action-item extraction by 40–51%, and that smaller models benefit about twice as much as larger ones. Their evaluation used 80 synthetic Korean enterprise cases and models of 7B parameters and above.
- **Hallucination in extraction** is documented in other domains: language models over-generate entities in medical and biological information extraction, and fewer examples in the prompt can mean more fabrication (ALTA 2024). Ji et al. (ACM Computing Surveys, 2023) survey hallucination in text generation generally.

**Open:** no study evaluates small models on real personal messages at their natural task rate, where invented tasks are the dominant error.

## 2.3 Proactive assistants: when to act

- **Mixed-initiative principles.** Horvitz (CHI 1999) set out principles for interfaces that take initiative: weigh the expected value of acting against the cost of interrupting, and let the user stay in control.
- **Modern proactive-agent benchmarks:**
  - **ProactiveBench** (Lu et al., 2025) evaluates agents that anticipate user needs.
  - **ProAgentBench** (arXiv 2602.04482) splits proactivity into *when* to assist and *how*, scored with precision and recall on real-world activity data; low precision is framed as alert fatigue.
  - **Pare / Pare-Bench** (arXiv 2604.00842) simulates active users across 143 tasks in communication, productivity and scheduling apps.
  - **ProVoice-Bench** (arXiv 2604.15037; 1,182 samples) finds widespread **over-triggering** in voice agents.
  - **PROEVENT** (Findings of EMNLP 2026) evaluates agents that maintain a user's timetable from instant-messaging chats. It finds that agents "frequently overact when no response is expected", that even GPT-5.1 achieves full correctness in only 26.7% of scenarios, and that the Qwen-3 models confuse dates and weekdays. Its chats are synthesised and its smallest model has 8B parameters.
- **Personalising proactivity.** *After Talking with 1,000 Personas* (arXiv 2602.04000) adapts proactive assistants to individual users on-device from accept/reject feedback, with a 30-person study. EOPA (arXiv 2608.04416) adapts interaction timing online. PAHF (arXiv 2602.16173) learns per-user preference memory from feedback.

**Open:** over-acting is established, but no work tests *which design choices cause or prevent it* for small on-device models on real personal messages, or with real side effects such as calendar writes.

## 2.4 Desktop agents and assistant products

| System | What it is | Relevance |
| --- | --- | --- |
| **Claude Cowork** (Anthropic, 2026) | Delegated agent that works on granted folders, produces documents, runs in the background and cloud; computer use in beta | Strong capability; cloud; user must supply the goal |
| **Copilot Cowork** (Microsoft, 2026); **ChatGPT Work** (OpenAI, 2026) | Similar delegated agents with cloud and local modes | Enterprise focus; cloud |
| **Siri AI** (Apple, iOS 27 beta, 2026) | Personal context across messages, mail and photos; app actions | Much processing on Apple's cloud; reported reliability issues |
| **HeyClicky / Clicky** (Farza Majeed; MIT-licensed original) | Hold a hotkey, ask about the screen by voice; points at UI elements; agent mode | Reactive; cloud model; no personal-data pipeline |
| **Atticus** (open source, macOS 26) | Hold-to-talk agent; replays learned routines without AI; background agents; asks before risky actions | Reactive; runs on the user's Claude plan |
| **TinyAgent** (Erdogan et al., EMNLP 2024 demo) | A 1.1B on-device model turns spoken commands into calls to 16 Mac functions, matching GPT-4-Turbo (80.06% vs 79.08%) | Shows small models can match large ones at *commands*; never decides whether to act |

**Computer-use agents.** OSWorld (Xie et al., NeurIPS 2024) introduced 369 real desktop tasks. At release, the best model succeeded on 12.24% against a human 72.36%. By mid-2026, top entries on OSWorld-Verified exceeded the human baseline (best 90.19%). On the harder OSWorld 2.0, the best full completion was 44.33%. On macOS specifically, **MacArena** (arXiv 2606.06560; 421 tasks, 50 apps) reports that small open vision models struggle: Qwen3-VL 4B reaches 24.23% overall and 12.24% on macOS-native tasks; UI-TARS-1.5 7B reaches 21.14%; OpenAI's computer-use agent reaches 31.83%.

**Learned routines.** AgentRR (arXiv 2505.17716), SkillDroid (arXiv 2604.14872; 85.3% success with 49% fewer model calls), AppAgent-Claw (arXiv 2606.05171), Salesforce GPA (macOS, local replay) and Work2Skill (arXiv 2610.12984) compile successful agent runs into reusable skills.

**Open:** no product combines proactive understanding of personal messages, local processing, and a measured policy for acting unprompted. Free-form screen control by small local models is not yet reliable, so this project will use typed actions instead.

## 2.5 On-device and small language models

- **Small models can match large ones on narrow tasks.** TinyAgent (above) is the clearest demonstration for function calling. *Personal AI, On Personal Devices* (arXiv 2605.17172) reports that the best local model tested (Qwen3.5-122B) comes within 3.2 points of Claude Opus 4.6 on average over eight agent benchmarks, using very large models on strong hardware. **AgBench** (arXiv 2609.38652) compares local, hybrid and cloud execution for success, latency, cost and data exposure.
- **Open model families relevant to laptops:** Qwen3 (0.6B–8B and up), Gemma 3 (1B–12B and up), Llama 3.2 and 3.1 (1B–8B), Phi-4-mini (3.8B), and Apple's on-device foundation model.
- **Running locally:** runtimes such as Ollama serve quantised models; Apple's MLX framework supports inference and fine-tuning on Apple Silicon.

**Open:** no study measures laptop-sized models on the specific, high-stakes job of unprompted task understanding, or how to close their gap with cloud models there.

## 2.6 Reliability techniques for structured extraction

- **Constrained (grammar-guided) decoding** forces model output to follow a schema (Willard and Louf, 2023; Geng et al., EMNLP 2023).
- **Does structure help or hurt?** The evidence conflicts:
  - Tam et al. (*Let Me Speak Freely?*, EMNLP Industry 2024) report that format restrictions can degrade reasoning.
  - JSONSchemaBench (Geng et al., arXiv 2501.10868) benchmarks structured-output engines.
  - A causal analysis (arXiv 2509.21791) finds no causal effect of output format in 43 of 48 GPT-4o settings.

  Practitioners report large effects from field order. None of this work studies small models, inputs where the right answer is empty, or a yes/no "gate" field placed first.
- **Grounding in evidence.** SafePassage (arXiv 2510.00276) checks extractions against source passages and reduces hallucinations by up to 85%. Google's LangExtract (2025) aligns extractions to source text. Neither measures items that quote real text but are still wrong.
- **Bias from worked examples.** Zhao et al. (*Calibrate Before Use*, ICML 2021) showed that examples in a prompt bias models toward the most frequent answer among them. This has not been tested for extraction tasks where the right answer is often "nothing".
- **Abstention and calibration.** Wen et al. (*Know Your Limits*, TACL 2025) survey abstention and name task-specific abstention as open. Calibration of model confidence (Guo et al., ICML 2017; Tian et al., EMNLP 2023) and selective prediction (Geifman and El-Yaniv, NeurIPS 2017) underpin decisions about when to act automatically.

## 2.7 Teaching small models from large ones

- Knowledge distillation (Hinton et al., 2015) trains a small model on a large model's outputs.
- *Distilling Step-by-Step* (Hsieh et al., Findings of ACL 2023) adds the teacher's short rationales and lets small models outperform much larger ones with less data.
- LoRA (Hu et al., ICLR 2022) and QLoRA (Dettmers et al., NeurIPS 2023) make fine-tuning cheap enough for a laptop.
- Synthetic training data works least well for subjective labels (Li et al., EMNLP 2023), and "is this a task *for me*?" is partly subjective.

**Open:** distillation has not been studied for empty-answer extraction, nor for how the share of "nothing to do" examples affects invented items.

## 2.8 Evaluation pitfalls

- **Models favour their own outputs.** LLM evaluators recognise and prefer their own generations (Panickssery et al., NeurIPS 2024), and benchmarks generated by a model favour it (arXiv 2509.26600).
- **AI labels distort results at low prevalence.** At 10% prevalence, a labeller with 95% specificity makes a perfect model appear about 53% sensitive (arXiv 2506.07273).

**Consequence for this project:** test data must be real, human-written, and human-labelled.

## 2.9 Privacy and security of agents

- **Privacy:**
  - **Contextual integrity** (Nissenbaum) defines privacy as appropriate information flow.
  - **PrivacyLens** (NeurIPS 2024) shows that strong models leak sensitive information in agent actions (GPT-4 in 25.68% and Llama-3-70B in 38.69% of cases) even when instructed not to.
  - **PAAC** (arXiv 2605.08646), **DelegateCI-Bench** (EMNLP 2026) and **PrivacyFlow** (arXiv 2610.40714) minimise what is sent to cloud models.

  This project avoids the problem by design: private data does not leave the device.
- **Prompt injection.** Indirect prompt injection (Greshake et al., 2023) hides instructions in content an agent reads. Relevant work:
  - **AgentDojo** (NeurIPS 2024) and **LLMail-Inject** (Findings of EMNLP 2026; 208,095 unique attack emails from 839 participants) benchmark it.
  - **EchoLeak** (CVE-2025-32711) was a zero-click exploit of a production assistant through a single email.
  - **MemGhost** (2026) found attacks more successful against agents processing mail in the background (87.5%) than in the foreground (75%).
  - **CaMeL** (Debenedetti et al., 2025) defends by planning only from the trusted user request; it solves 77% of AgentDojo tasks with provable security versus 84% undefended.
- **Agent safety:** OS-Harm (NeurIPS 2025; 150 tasks) and OSGuard (arXiv 2606.15034) evaluate unsafe actions by computer-use agents.

**Consequence for the design:** the action layer will contain no send, share, delete or payment actions, and text read from messages will never be treated as instructions to the system.

## 2.10 Summary of the gap

| Area | Established | Not yet established |
| --- | --- | --- |
| Email tasks | Humans can label requests reliably; extraction works on task-dense data | Performance at the **natural** task rate, with **small** models |
| Proactive agents | Agents over-act when nothing is needed | **What causes and what fixes** over-acting for on-device models, on real messages |
| On-device models | Small models can match large ones at **commands** | Whether they can match large ones at **unprompted understanding** |
| Reliability techniques | Grounding helps; structured output effects are disputed | Effects for small models and empty-answer inputs; the **limit** of grounding |
| Distillation | Works for many tasks | Its effect on **invented items**, and the role of "nothing to do" examples |
| Products | Strong cloud and reactive assistants | A **private, proactive** work companion with **measured** autonomy |

---

# 3. Problem statement, aims and objectives

## 3.1 Problem statement

People need an assistant that knows their work as it arrives, helps them carry it out, and keeps it private. Building one requires small on-device language models to understand personal messages reliably, above all without inventing work, and no evidence yet shows that they can or how to make them do so.

## 3.2 Aim

To design, build and evaluate a private, proactive desktop work companion, and to determine through controlled experiments whether, and how, small on-device language models can match a frontier cloud model at understanding what a person needs to do from their messages.

## 3.3 Objectives

**System objectives**
- **S1.** Build the Notice mode for Gmail, Google Calendar, Apple Calendar and Reminders, Google Classroom and on-request screen reading, with every extracted item linked to its source sentence.
- **S2.** Build work sessions: context gathering, a current-requirements summary with sources, planning into the calendar, a start kit, screen-aware help, follow-ups and closure.
- **S3.** Build a typed action layer with risk tiers, an action log with undo, and no access to dangerous actions.
- **S4.** Keep all private processing on the device, with an auditable privacy screen.
- **S5.** Evaluate the system with real users.

**Research objectives**
- **R1.** Build PersonalTaskBench, a human-labelled benchmark that preserves natural task rates.
- **R2.** Measure the reliability gap between laptop-sized models and a frontier cloud model.
- **R3.** Determine which techniques, without training, reduce the gap, and how their effects depend on model size.
- **R4.** Determine how much teacher-guided fine-tuning adds, and what data it requires.
- **R5.** Test whether improvements transfer to new kinds of messages.
- **R6.** Derive and deploy a measured policy for automatic action.

## 3.4 Scope

**In scope:**
- macOS on Apple Silicon;
- English plus naturally occurring Hinglish;
- Google services (Gmail, Calendar, Classroom, Tasks), Apple Calendar and Reminders;
- local folders the user links;
- typed actions.

**Out of scope:**
- free-form control of arbitrary applications;
- automatic sending of email;
- background reading of WhatsApp (no API exists for personal accounts);
- broad Google Drive access;
- server-side processing;
- Windows feature parity.

---

# 4. The proposed system: AmbientMind

## 4.1 Design principles

1. **Local by default.** Language models, speech recognition, text recognition and search will run on the Mac.
2. **Ambient, not demanding.** A small orb in a screen corner that never steals focus, expanding into a panel when clicked.
3. **Never lie.** Every item shows where it came from; an empty list explains why it is empty; a wrong action is treated as worse than no action.
4. **The user stays in control.** Suggestions before automation; approval for anything consequential; undo for everything reversible.
5. **Measured autonomy.** Automatic actions will be enabled only where research shows they are reliable.
6. **Learning, not ghostwriting.** For coursework, the system helps students understand and organise their work rather than producing graded answers (Section 8.4).

## 4.2 Interaction surfaces

| Surface | How it is opened | Purpose |
| --- | --- | --- |
| **Orb and list panel** | Always present in a corner | The urgency-sorted list of what is due; suggestions awaiting review |
| **Quick capture** | Global hotkey | Type or speak a task ("submit the lab report Thursday 5 pm") |
| **Chat** | Hotkey or panel | Ask about your work; change tasks; start sessions |
| **Work session panel** | From a task, an assignment, chat or the hotkey | Everything about one piece of work |
| **Screen help** | Hold a hotkey on any window | Ask about what is on screen; get pointed to controls |
| **Daily briefing** | Morning, or on demand | What is due, what changed, what clashes |
| **Settings and privacy screen** | Menu bar | Sources, models, permissions, what leaves the machine |

## 4.3 Mode 1 — Notice

**What it does.** Continuously reads new messages and events and produces a short list of what the user personally needs to do.

**How it will work:**
1. **Bulk-mail filtering by headers** (mailing lists, unsubscribe headers, automated senders) removes most mail before any model is involved.
2. **Structured extraction by a local model.** The model's output is constrained to a schema. It first answers whether the message asks the recipient for anything; only then may it list tasks. For each task it must copy the exact sentence that shows it.
3. **Verification in code.** The quoted sentence must be found in the message, or the task is dropped or marked as low confidence.
4. **Deadlines computed by code** from the quoted sentence and the message's sent date, never invented by the model.
5. **Suggestions versus automatic additions.** Items below a measured confidence threshold appear as suggestions that the user accepts or dismisses; the threshold comes from the research (Section 9.9).
6. **Learning from decisions.** Accept, dismiss, complete and snooze decisions are stored locally and used to avoid repeating unwanted suggestions.

**Sources:**

| Source | What becomes a task |
| --- | --- |
| Gmail | Requests addressed to the user, with quoted evidence |
| Google Calendar and Apple Calendar | Events needing preparation; clashes |
| Google Classroom | Coursework with due dates (directly from the API, without a model); announcements (through the extractor); submission status |
| Apple Reminders | Two-way sync with a dedicated list |
| Screen (on request) | Tasks from the window the user is looking at |
| Voice and typing | Quick capture in natural language, including Hinglish |

## 4.4 Mode 2 — Help: work sessions

A **work session** holds everything about one piece of work: an assignment, project, exam, application or client job.

### 4.4.1 Starting a session

From a task, a Classroom assignment, chat ("help me with the DBMS assignment") or the hotkey. If several items match, AmbientMind asks which one instead of guessing.

### 4.4.2 The context pack

AmbientMind gathers, and shows with sources:
- the brief, due date and points from Classroom;
- the rubric, if attached;
- teacher-posted materials for the topic (slides, readings, links);
- emails from the teacher or teaching assistant mentioning the work (for example a deadline extension);
- the user's own files in the folder linked to that course;
- related calendar events (classes, labs, the deadline).

**How:**
- **Rules first:** same course, same teacher (teacher emails come from Classroom), and title mentions.
- **Then semantic search:** embeddings stored in a local vector index over synced mail and indexed files.
- The user can remove wrong items and add missing ones; these corrections are remembered.

### 4.4.3 The current-truth summary

A short summary of *what is due, when, what is required and what changed*. Each line carries a quote and a link to its source. When a later message overrides an earlier one (a new deadline), the summary shows the change and cites both. The same "quote, then verify the quote" rule used in Notice applies here.

### 4.4.4 The plan

The local model drafts subtasks with time estimates and dependencies. Code then:
- reads free time from the user's calendars;
- places proposed blocks only in free slots, within working hours, before the deadline.

Nothing is written until the user accepts. Accepted blocks go to a dedicated AmbientMind calendar (never the user's primary calendar); subtasks go to the list. If a block passes with its subtask unfinished, or a deadline changes, AmbientMind proposes a re-plan.

### 4.4.5 The start kit

In the default **study mode**:
- a checklist generated from the rubric;
- an outline with headings and the points each should cover;
- for programming work, a project skeleton with function signatures and TODO comments rather than a finished solution;
- explanations of concepts that cite the user's own course materials;
- the right files opened (slides in a viewer, the project folder in the editor).

New files are written only into the session's folder and never overwrite existing files.

### 4.4.6 Help while working

While the user holds the screen-help hotkey, AmbientMind can answer questions about the front window ("what does this error mean?", "is this table in third normal form?", "where is the export button?").

- It reads the window's text through macOS Accessibility, or captures the window and applies on-device text recognition; an optional local vision model handles diagrams.
- For "where is…" questions it points at the control using the element's on-screen position from Accessibility.
- It never reads the screen continuously.

### 4.4.7 Follow-ups and closure

- **Email drafts:** "Ask the professor whether PostgreSQL is allowed" opens a prepared email in Gmail's compose window for the user to review and send.
- **Reminders** before the deadline.
- **Closure:** when Classroom reports the work as turned in, the session closes and its tasks are marked done.

AmbientMind will not submit work itself. Google's Classroom API only allows an application to turn in assignments that the same application created, and teacher-created assignments are outside that.

### 4.4.8 Resuming

Sessions persist. "Continue the DBMS assignment" restores the context pack, plan, progress and notes.

## 4.5 Mode 3 — Do: the action layer

Every action will be a **typed command** with a fixed format, never free-form screen control.

| Action | Mechanism | Risk tier |
| --- | --- | --- |
| Add, complete or snooze a task | Local database | Automatic when user-initiated; suggestion when unprompted, until research justifies automation |
| Calendar block | Dedicated AmbientMind calendar (Google) or Apple Calendar | Approve once per plan |
| Reminder | Apple Reminders through EventKit | Automatic inside an approved plan |
| Open a file, folder, link or app | Operating-system open commands | Automatic when requested |
| Create a new file in a session folder | File system; never overwrite | Approve |
| Prepare an email | Gmail compose link or Apple Mail; the user presses Send | Approve; sending is always the user's |
| Run one of the user's own Apple Shortcuts | `shortcuts` command-line tool, allow-listed Shortcuts only | Approve the first time |
| Delete, send, pay, share | **Not available** to the model | Never |

**Rails:**
- an action log with undo;
- a quoted reason attached to every unprompted action;
- at most a few actions per request;
- unresolved targets are refused rather than guessed;
- dangerous actions are absent from the model's action list, so no prompt or message can trigger them.

## 4.6 Supporting features

- **Daily briefing:** due today, new suggestions, changes and clashes.
- **Google Tasks sync:** the same list on the phone.
- **"Why didn't you add this?"** Messages the system judged as needing nothing, with its reason.
- **Learned rules:** recurring tasks detected from patterns, proposed once and never nagged.
- **Separate models per job:** extraction, chat and planning use different models, so tuning one cannot degrade another.
- **Privacy screen:** an exact list of what leaves the device.

---

# 5. Use cases and user scenarios

## 5.1 Who it serves

The core capability is general: **handling work that arrives through messages**. Students are the first audience; the same engine serves others with different connectors and templates.

| User | What arrives | Example request | Sources |
| --- | --- | --- | --- |
| **Students** | Assignments, deadline changes, lab and exam notices | "Help me with the DBMS assignment" | Gmail, Calendar, Classroom, course folders |
| **Job and internship seekers** | Interview invites, take-home tasks, document requests, offers | "Prepare me for Thursday's interview" | Gmail, Calendar, files |
| **Freelancers and consultants** | Client requests, revisions, invoices, contract dates | "Help me with the client's logo revisions" | Gmail, files, optionally Slack |
| **Office and knowledge workers** | Requests, meeting follow-ups, reports | "Prepare me for Monday's review" | Gmail or Outlook, Calendar, Teams or Slack |
| **Researchers and PhD students** | Reviewer comments, co-author requests, deadlines | "Help me with the camera-ready version" | Gmail, Calendar, files |
| **Teachers and faculty** | Student emails, circulars, grading deadlines | "Help me with internal marks submission" | Gmail, Classroom (teacher side) |
| **Small-business owners** | Supplier and customer requests, compliance dates | "Help me with this month's GST filing" | Gmail, files |
| **Personal administration** | Bills, school notices, visa steps, renewals | "Help me with the visa application" | Gmail, Calendar, files |

**Strongest fit:** people who cannot or will not send their data to cloud AI. That includes employees on work machines where cloud AI is restricted (Samsung, for example, restricted employee use of ChatGPT in 2023 after an internal data leak), confidential professions (law, accounting, human resources), and students and teachers whose data includes grades.

**Weaker fit:** large-company teams already served by built-in suites, and long-form creative writing where cloud models are stronger.

## 5.2 Scenario A — "What's my French homework?"

1. **Find.** AmbientMind answers from Classroom and email: *"Exercises 3 and 4 on page 42, passé composé, due Friday 11:59 pm. Madame Roy's email on Tuesday added Exercise 4. Worksheet: 'Unité 5.pdf'."* Every part links to its source.
2. **Understand.** It reads the worksheet from the linked folder; scanned pages go through on-device text recognition, which reads French.
3. **Plan.** It proposes a 40-minute block on Thursday evening.
4. **Help.** It explains when the passé composé takes *avoir* or *être*, works through one example with the student, quizzes vocabulary, and **checks the student's answers**, explaining each mistake.
5. **Close.** When Classroom shows the work as turned in, the task closes.

In study mode it does not write the answers; a separate full-drafting setting must be turned on deliberately and carries a reminder about college rules.

## 5.3 Scenario B — "Help me with the DBMS assignment"

1. **Context pack:** brief, rubric, ER-diagram slides, the TA's email allowing PostgreSQL, the linked course folder, lab times.
2. **Current truth:** "Due Monday 10 Nov (extended from Friday — TA email, 3 Nov). Deliverables: ER diagram, schema in 3NF, ten SQL queries, a two-page report."
3. **Plan:** five subtasks, blocks in free slots.
4. **Start kit:** a rubric checklist, a report outline, and a SQL file skeleton with ten commented query stubs.
5. **While working:** "Is this table in 3NF?" while the schema is on screen; it explains the partial dependency it sees.
6. **Follow-up:** a prepared email to the TA about query count; a reminder the evening before.
7. **Close:** turned in, so the session archives.

## 5.4 Scenario C — Job seeker

An email invites the user to a technical interview on Thursday and asks for a portfolio link by Wednesday.

- **Notice** creates two tasks with quotes: "send portfolio link — Wednesday" and "interview — Thursday 3 pm".
- **"Prepare me for the interview"** opens a session with the job description (from the email), prior emails with the recruiter, and the user's résumé from a linked folder. It plans preparation blocks and lists likely topics from the job description.
- **Afterwards,** it prepares a thank-you email for the user to send.

## 5.5 Scenario D — Office worker on a restricted laptop

The company forbids sending documents to cloud AI. AmbientMind runs entirely locally:
- it extracts requests from the manager's emails;
- it gathers last week's notes and the relevant thread for Monday's review;
- it drafts an agenda outline.

The privacy screen shows that nothing but the mail provider's own API calls left the machine.

## 5.6 Scenario E — The quiet inbox

On a day of newsletters, receipts and notifications, AmbientMind adds nothing. The "why didn't you add this?" view lists each message with the reason ("a newsletter's call to action, not a request to you"). This is the behaviour the research is designed to guarantee.

---

# 6. System architecture and design

## 6.1 Overview

```
┌────────────────────────────────────────────────────────────────────────┐
│ User interface (Chromium renderers, isolated, no system access)          │
│  orb & list · quick capture · chat · work session panel · settings       │
│  pointer overlay (transparent, click-through) · onboarding               │
└──────────────┬─────────────────────────────────────────────────────────┘
               │ typed, validated messages through a single bridge
┌──────────────▼─────────────────────────────────────────────────────────┐
│ Core (Electron main process, Node.js)                                    │
│  Notice: sync scheduler · bulk filter · extractor · verifier · deadlines │
│  Help:   session manager · context assembler · summariser · planner ·    │
│          drafter · screen-help service                                   │
│  Do:     action layer (typed commands, risk tiers, action log, undo)     │
│  Shared: task store · decision memory · file indexer · model router      │
└───┬──────────────┬───────────────┬─────────────────┬───────────────────┘
    ▼              ▼               ▼                 ▼
 SQLite +       Local model      Google APIs        Native macOS helper (Swift)
 vector index   runtime          Gmail, Calendar,   Accessibility (text, element
 (one file)     (Ollama, MLX,    Classroom, Tasks   positions), window capture,
                Apple on-device                     text recognition, PDF text,
                model)                              speech, EventKit, hotkeys
```

## 6.2 Components

| Component | Responsibility |
| --- | --- |
| **Sync scheduler** | Polls each source on its own interval, keeps per-source cursors, retries failures with backoff, records why anything was skipped |
| **Bulk filter** | Header-based removal of mailing lists and automated mail before any model runs |
| **Extractor** | Constrained structured output: gate field, then quoted evidence, then task fields |
| **Verifier** | Checks quotes against source text; adjusts or drops items |
| **Deadline resolver** | Computes dates from quoted phrases and sent dates in code |
| **Session manager** | Creates, stores, resumes and closes work sessions |
| **Context assembler** | Rule-based matching (course, teacher, title) plus semantic search; user corrections |
| **Summariser** | Current-requirements summary with verified quotes and change tracking |
| **Planner** | Model-drafted subtasks; code-checked scheduling against free/busy time |
| **Drafter** | Checklists, outlines, code skeletons, email drafts, in study or full mode |
| **Screen-help service** | Front-window text, capture and recognition, optional vision model, pointing |
| **Action layer** | The only path to side effects; risk tiers; log and undo |
| **File indexer** | Linked folders only; text, PDF (through PDFKit), DOCX and PPTX; re-indexing on change |
| **Model router** | Chooses the model per job; loads models on demand; routes to the cloud only with consent |
| **Decision memory** | Accept, dismiss, complete and snooze history, used to avoid repeated mistakes |

## 6.3 Data model (local SQLite)

| Table | Contents |
| --- | --- |
| `tasks` | title, deadline, priority, status, source, source ID, quoted evidence, confidence, links |
| `suggestions` | proposed tasks awaiting review, with evidence |
| `decisions` | every accept, dismiss, complete and snooze, with a normalised subject |
| `processed_messages` | per-source outcome and retry count |
| `courses` | Classroom course, teacher and assistant emails, linked folder |
| `workspaces` | sessions: title, kind, course, coursework ID, folder, status |
| `workspace_items` | items in a context pack: kind, source reference, snippet, added by system or user |
| `plan_steps` | subtasks: estimate, dependencies, due, status, linked task and calendar event |
| `file_chunks`, `file_vectors` | indexed text chunks and their embeddings |
| `action_log` | every action: kind, tier, payload, reason, status, undo data |
| `recurrence_rules`, `recurrence_suggestions` | learned recurring tasks |

All data stays in the application's local data folder, and secrets are stored in the macOS Keychain through the operating system's secure storage.

## 6.4 The Notice pipeline

```mermaid
flowchart LR
  A[New message] --> B{Bulk mail?}
  B -- yes --> Z[Skip, record reason]
  B -- no --> C[Local model: does this ask the recipient for anything?]
  C -- no --> Z
  C -- yes --> D[Model lists tasks, each with exact quote]
  D --> E{Quote found in message?}
  E -- no --> F[Drop or mark low confidence]
  E -- yes --> G[Deadline computed by code from quote]
  G --> H{Confidence above measured threshold?}
  H -- yes --> I[Add to list]
  H -- no --> J[Suggest for review]
```

## 6.5 Model routing

| Job | Default | Rationale |
| --- | --- | --- |
| Task extraction | The best small model from the research (4B class), possibly fine-tuned | Small, fast, measured |
| Chat, summaries, planning | An 8B-class model | More reasoning needed |
| Code skeletons | A code-specialised 7B model (optional) | Better at code |
| Images on screen | A small vision-capable model (optional) | Diagrams, non-text UIs |
| Embeddings | A compact embedding model | Local semantic search |
| Apple on-device model | When available | Free and fast on supported Macs |
| Cloud model | Only on explicit request for a specific item | Long-form drafting quality |

**Memory budget on a 24 GB Mac.** Approximate sizes of 4-bit models: 4B ≈ 2.5 GB, 8B ≈ 5 GB, code 7B ≈ 4.7 GB, vision 4B ≈ 3.3 GB, embeddings ≈ 0.3 GB. The router will load models on demand and unload idle ones, so the extraction model, one larger model and the application fit comfortably.

## 6.6 Privacy architecture

- **No server.** There is no AmbientMind backend; the only network calls go to Google's APIs (and to a cloud model when the user explicitly sends something).
- **Least privilege:** read-only Google scopes wherever possible; calendar writes limited to the app's own calendar; no Drive-wide or Gmail-compose scopes.
- **Opt-in screen reading:** active only while a hotkey is held; disabled during full-screen calls; AmbientMind's own windows excluded from captures.
- **Linked folders only** for file indexing.
- **A privacy screen** listing every category of outbound request.
- **One-click data erasure.**

## 6.7 Technology stack

| Layer | Technology |
| --- | --- |
| Application shell | Electron (TypeScript), React, Tailwind CSS |
| Native integration | Swift helper using Accessibility, ScreenCaptureKit, Vision, PDFKit, EventKit, speech APIs |
| Storage | SQLite with a vector-search extension (`sqlite-vec`) |
| Local models | Ollama (serving), MLX (fine-tuning and inference), Apple Foundation Models (where available) |
| Speech | Apple on-device speech, Whisper as fallback |
| Text recognition | Apple Vision, Tesseract as fallback |
| Evaluation and research | TypeScript evaluation harness; Python statistics in an isolated project environment |
| Testing | Unit tests (Vitest), end-to-end tests (Playwright) |

---

# 7. Integrations, permissions and requirements

## 7.1 Google permissions

| Scope | Purpose | Google's classification |
| --- | --- | --- |
| `gmail.readonly` | Read mail | Restricted |
| `calendar.readonly` | Read events | Sensitive |
| `calendar.app.created` | Write only to the AmbientMind calendar | Sensitive |
| `classroom.courses.readonly` | Courses | Classroom scope |
| `classroom.coursework.me.readonly` | The user's coursework, due dates, rubrics | Classroom scope |
| `classroom.announcements.readonly` | Announcements | Classroom scope |
| `classroom.courseworkmaterials.readonly` | Materials (titles, links, Drive IDs; not file contents) | Classroom scope |
| `classroom.student-submissions.me.readonly` | Submission status | Classroom scope |
| `tasks` (optional) | Google Tasks sync | Sensitive |
| `drive.file` (optional) | Only files the user picks | Non-sensitive |

**Deliberately not requested:** `drive.readonly` (restricted; all Drive files) and `gmail.compose` (restricted). Email drafts will open in Gmail's compose window for the user to send.

**Operational facts:**
- **Testing mode.** During the project, the Google Cloud project will remain in testing mode. That allows up to 100 listed test users, whose authorisations expire after seven days, so users reconnect weekly.
- **Public release.** Restricted scopes require Google's restricted-scope verification. Google's security assessment applies to apps that access restricted data from or through a third-party server; AmbientMind has none.
- **College accounts.** A college Workspace administrator can block third-party apps. The fallback is to read Classroom's notification emails from Gmail.

## 7.2 macOS permissions

- Accessibility (window text, element positions);
- Screen Recording (single-window capture);
- Microphone;
- Calendars and Reminders;
- Automation, only if Apple Mail drafts are used.

Linked folders are accessed after the user selects them.

## 7.3 Hardware and software

| Item | Requirement |
| --- | --- |
| Development machine | Apple Silicon Mac, 24 GB unified memory |
| Minimum for users | Apple Silicon, 16 GB (4B models); 8 GB with Apple's on-device model |
| Operating system | A recent macOS release (exact minimum set by the speech and model APIs used) |
| Storage | About 10–15 GB for models |

## 7.4 People and resources

- **Developer and researcher:** the proposer.
- **Second annotator:** a classmate, for benchmark agreement.
- **Data donors:** 15–25 students, providing redacted messages.
- **User-study participants:** 10–15 students, using the app for one to two weeks.
- **Guide:** supervision, ethics sign-off, and settling labelling disagreements.
- **Cloud model API:** only for synthetic and public data in the research.

## 7.5 Cost

All software is open source or free. The only paid item is cloud model API usage for generating synthetic training data and for the cloud reference on public data.

---

# 8. Safety, privacy, ethics and academic integrity

## 8.1 Privacy

**Rules:**
1. Personal data (mail, Classroom, files, screen) is processed only on the device.
2. The cloud is used only for items the user explicitly sends.
3. Only linked folders are indexed.
4. The screen is read only on a held hotkey.
5. Everything outbound is listed on the privacy screen.

India's Digital Personal Data Protection Act, 2023 will guide consent, purpose limitation and deletion for research participants.

## 8.2 Action safety

- **No dangerous actions:** the model has no delete, send, pay or share actions.
- **Risk tiers and approvals:** every action has a tier, and consequential ones need approval.
- **Accountability:** a quoted reason for every unprompted action, an action log, and undo.

## 8.3 Resistance to manipulative content

Emails and documents can contain text written to manipulate AI systems (Section 2.9).

- **Data, never instructions:** text read from sources is treated as data, never as commands to the system.
- **Unprompted outputs are only suggestions** until research justifies automation.
- **Limited damage:** the action layer's restrictions bound what a successful manipulation could do.

## 8.4 Academic integrity

An assistant that writes students' graded work would undermine learning and breach college rules. AmbientMind will therefore:
- default to **study mode**: planning, explaining with citations to the student's own materials, rubric checklists, outlines, skeletons with TODOs, and checking the student's own answers;
- keep **full drafting** behind a deliberate setting with a one-time reminder to follow institutional rules on AI use;
- record in session notes what the assistant produced, so students can demonstrate their own work.

## 8.5 Research ethics

- Informed consent for data donors and user-study participants, with the right to withdraw.
- Redaction on the donor's own machine; donors review every replacement.
- No donor data to any cloud model.
- Guide approval documented in the thesis appendix.

---

# 9. The research component

## 9.1 Research question

> **Can a small language model running entirely on a laptop be made as reliable as a large cloud model at reading a person's messages and working out what they need to do — and what does it take?**

"Reliable" is defined by three measurable properties:
1. **Finding** the real tasks.
2. **Not inventing** tasks.
3. **Resolving deadlines** correctly.

## 9.2 Why this question

- **It decides whether private proactive assistants are possible.** If laptop-sized models can be made reliable at understanding messages, assistants need not upload personal data.
- **It targets the critical failure.** Because most messages require nothing, a proactive assistant's usefulness depends on its rate of invented tasks more than on any other metric.
- **It addresses an acknowledged industry problem.** Apple's delay and Federighi's comments describe exactly this reliability gap.
- **It is open.** Small models have matched large ones at following commands (TinyAgent) but not at deciding, unprompted, whether anything needs doing (Section 2.10).

## 9.3 Sub-questions and hypotheses

Each hypothesis can be confirmed or refuted, and each outcome is informative.

### RQ1 — How large is the gap, and what is it made of?

**H1. Task-dense test sets hide the gap.** Rankings of models and configurations on task-dense test sets (the norm in prior work) will differ from rankings at natural task rates.
- *Test:* rank all configurations on both benchmark layers (Section 9.4); compare rankings with Kendall's τ; report precision at natural and enriched rates.
- *Significance:* if confirmed, much prior evaluation overstates real-world usefulness.

**Error taxonomy.** Errors will be categorised by kind:
- missed tasks;
- invented tasks, by trap type: FYI, completed action, request to another person, promotional call to action, templated deadline, polite sign-off;
- wrong owner;
- wrong deadline.

### RQ2 — How much can be fixed without training?

**H2. Worked examples cause invented tasks.** The invented-task rate will rise with the share of in-prompt examples that contain tasks, reflecting majority-label bias (Zhao et al., 2021).
- *Test:* five examples containing 0%, 20%, 40%, 60%, 80% or 100% task-bearing messages; random versus similarity-retrieved examples; a content-free calibration variant.

**H3. A gate-first output acts as a reasoning step, most strongly for small models.** Under constrained output, requiring a yes/no "does this ask the recipient for anything?" field before any task, and the quoted evidence before the task title, will reduce invented tasks. The effect will shrink with model size.
- *Test:* six output formats × constrained or free output × model size.
- *Why uncertain:* a causal study found no effect of format for GPT-4o in most settings (arXiv 2509.21791), while thread-structure results suggest larger effects for small models (Kim and Cho, 2026).

**H4. Evidence verification has a ceiling.** Checking quotes against the source will remove invented tasks whose quotes do not exist, but not *grounded phantoms*: tasks that quote real sentences which are not requests.
- *Test:* no check, exact match, fuzzy alignment, and a small trained verifier; report the share of invented tasks surviving each.

**H4b. Code-computed deadlines beat model-written deadlines,** and the advantage is largest for the smallest models.

### RQ3 — How much does teacher-guided fine-tuning add?

**H5. Fine-tuning with enough "nothing to do" examples will outperform the best prompting, and data quality will matter more than quantity.**
- *Test:* LoRA fine-tuning of a 4B model (repeated on 1.7B), varying:
  - the share of "nothing to do" examples (0%, 20%, 40%, 60%);
  - a quote-verification filter on teacher labels (on, off);
  - short teacher rationales (with, without);
  - training-set size (500, 1,000, 2,000, 5,000 examples).
- *Comparison:* the best prompt-only configuration from RQ2, on the same human-labelled test set.

### RQ4 — Do improvements transfer?

**H6. The gap will partly reopen on new kinds of messages, less so for models trained with more "nothing to do" examples.**
- *Test:* train using public workplace and synthetic data; evaluate on student email, Classroom announcements and Hinglish messages.

### Applied analysis — when may an assistant act automatically?

Using model confidence and verification signals, plot **risk–coverage curves**: the share of real tasks that can be added automatically while invented tasks remain below a target (for example one per hundred task-free messages). Compare:
- raw model confidence;
- verbalised confidence (Tian et al., 2023);
- a small calibrated combiner over confidence, quote verification and the gate field.

The chosen operating point will be deployed in AmbientMind (Section 4.3).

## 9.4 PersonalTaskBench

**Purpose.** A benchmark that reflects real personal communication: mostly messages that need nothing, labelled by people, from the recipient's point of view.

**Design rules:**
1. **Real messages only in test sets.** No model-generated messages, to avoid self-preference bias (Section 2.8).
2. **Human labels.** Models may pre-suggest; people decide.
3. **Two layers, always reported separately:**
   - **natural** — each source's real task rate;
   - **enriched** — added task-bearing messages, so recall can be measured precisely.
4. **Recipient-centred labelling** (Lampert et al., 2007): "Does *this person* need to do something?" A request to someone else is a negative.
5. **Labels per message:**
   - whether the message asks the recipient for anything;
   - for each task: the exact quote, a normalised title, the deadline resolved against the sent date, and the owner;
   - trap tags.

**Sources:**

| Source | Content | Target size | Rights |
| --- | --- | --- | --- |
| Enron corpus, natural sample | Random sample of the public corpus | 600–800 | Public |
| Enron, enriched | Request-like messages | 200–300 | Public |
| MailEx | Threads relabelled for recipient tasks | 150–300 | Public; licence checked before redistribution |
| Student donations | Recent non-bulk messages, redacted on the donor's machine | 600–1,000 from 15–25 donors | Consent; never uploaded |
| Classroom announcements | From the proposer and consenting donors | 200–400 | As donations |
| Hinglish slice | Naturally occurring code-mixed messages | As available; reported separately | As donations |

Expected total: about 2,000–3,000 labelled messages.

**Annotation protocol:**
- A written guideline with worked examples.
- At least 25% double-annotated; Cohen's κ for the yes/no label; span-overlap F1 for quotes.
- Adjudication by the guide.
- A development split for configuration work; test sets frozen before experiments.

**Tooling:**
- an in-app labelling mode, run on donors' own machines;
- on-device redaction of names, emails, phone numbers and roll numbers, with donor review.

**Release:**
- the public-data portions in full;
- donated portions only with every donor's consent and a second redaction check, otherwise statistics and guideline only.

## 9.5 Interventions

### 9.5.1 Output formats (H3)

| Format | Field order |
| --- | --- |
| F0 Plain | `tasks: [{title, deadline, …}]` |
| F1 Quote last | `tasks: [{title, …, quote}]` |
| F2 Quote first | `tasks: [{quote, title, …}]` |
| F3 Gate last | `tasks: [...], asksRecipient` |
| F4 Gate first | `asksRecipient, tasks: [{quote, title, …}]` |
| F5 Gate and reason | `asksRecipient, reason, tasks: [...]` |

Each format will be run with constrained decoding and with free output.

### 9.5.2 Worked examples (H2)

Five examples with varied task shares; random or retrieved; with and without content-free calibration.

### 9.5.3 Verification and deadlines (H4, H4b)

- **Quote checks:** none, exact substring, fuzzy alignment, or a trained verifier (message and quote → "genuine request?").
- **Deadlines:** model-written versus code-resolved.

### 9.5.4 Teacher-guided fine-tuning (H5)

- **Teacher:** a frontier cloud model (for example Gemini 3.1 Pro; exact version and date recorded).
- **Training data:**
  - synthetic messages generated from templates spanning student life, clubs, internships, family, work and Classroom, rich in trap cases;
  - plus public Enron messages;
  - all labelled by the teacher in the production schema.
- **Quality control:** quote-verification filter; 10% re-labelled by a second cloud model, with agreement reported.
- **Training:** LoRA with MLX on the Mac:
  - rank 16, alpha 32;
  - loss on the answer only;
  - production prompt unchanged;
  - two to three epochs.
- **Isolation:** no training message appears in any test set; no personal data is ever sent to the teacher.

## 9.6 Models

| Family | Sizes |
| --- | --- |
| Qwen3 | 0.6B, 1.7B, 4B, 8B |
| Gemma 3 | 1B, 4B, 12B |
| Llama 3.2 / 3.1 | 1B, 3B, 8B |
| Phi-4-mini | 3.8B |
| Apple on-device foundation model | Through the native helper |
| Cloud reference | Frontier model, public data only |

Newer small releases available at the time the test sets are frozen will be added; exact model tags and quantisation will be recorded.

## 9.7 Metrics

| Metric | Meaning |
| --- | --- |
| **Invented-task rate** (headline) | Tasks produced per 100 messages that need nothing |
| Message-level sensitivity and specificity | For "does this ask the recipient for anything?" |
| Task-level precision, recall, F1 | Matched on title similarity and deadline day |
| Precision at natural prevalence | Alongside precision on the enriched layer |
| Grounded-phantom share | Invented tasks whose quote is real |
| Deadline accuracy | Correct calendar day |
| Risk–coverage, AUPRC | For automatic-action policies |
| Latency (median, 95th percentile) and peak memory | On the laptop |

## 9.8 Defining "closing the gap"

This will be fixed with the guide before the main experiments and, ideally, pre-registered. Proposed definition: a small-model configuration **closes the gap** on a test layer if both hold:
1. its task F1 is within **5 points** of the cloud reference;
2. its invented-task rate is **no higher** than the cloud reference's.

It **partly closes** the gap if it meets one condition.

## 9.9 Statistical analysis

- **Uncertainty:** paired bootstrap 95% confidence intervals for all headline numbers.
- **Paired tests:** McNemar's test for paired message-level comparisons.
- **Size interaction:** mixed-effects logistic regression for H3 — invented ~ format × log(model size) + output mode + random effects for message and model family. This tests the claim that the effect depends on size.
- **Multiple comparisons:** Holm correction across the hypothesis family.
- **Pre-registration:** optional pre-registration of hypotheses and the gap definition on the Open Science Framework.

## 9.10 Experimental plan

| Experiment | Design | Approximate scale |
| --- | --- | --- |
| RQ1 and H3 | 6 formats × 2 output modes × ~12 models × ~2,500 messages | ~360,000 local model calls; about 2–3 days of unattended Mac time, split over nights |
| H2 | 6 example ratios × random or retrieved × 3 models | ~90,000 calls |
| H4, H4b | Verification on saved outputs | Negligible extra calls |
| RQ3 (H5) | Grid of negative share, filter, rationale and data size on 4B; best setting repeated on 1.7B | ~20 LoRA runs on the Mac |
| RQ4 (H6) | Best configurations on transfer layers | Small |
| Cloud reference | Public portions only | ~1,500 calls per configuration |

Temperature 0 throughout the main grid; three seeds wherever sampling is required.

## 9.11 Validation pilot (before the full study)

1. **Literature check.** Systematic search of Google Scholar, Semantic Scholar, the ACL Anthology and arXiv for action-item extraction, request detection, over-extraction by small models, proactive over-triggering, and small-versus-cloud comparisons for personal assistants. Citation-chain from PROEVENT, TinyAgent, ProAgentBench and Kim and Cho.
2. **Agreement check.** About 400 natural-rate Enron messages; two annotators label 150 each against a one-page guideline; κ ≥ 0.6 required, with one guideline revision allowed.
3. **Signal check.** Five small models plus the cloud reference, three configurations (plain, gate-first, gate-first with all-task examples), about 6,000 calls; 50 invented tasks read and categorised by hand.

| Pilot result | Decision |
| --- | --- |
| A clear gap, and at least one technique halves the invented-task rate | Proceed with the full study |
| A gap but no size trend | Proceed; drop the size claim from H3 |
| No meaningful gap | Reframe around transfer (RQ4) and deployment cost |
| Agreement stays low | Reframe around human disagreement on what counts as a task |
| Prior work already answers the question | Choose a follow-up study (Section 13.3) as the main paper |

With about 250 task-free messages, a 95% interval on a 5% invented-task rate is about ±2.7 points, and on 15% about ±4.4 points, which is enough to detect twofold differences.

## 9.12 Expected outcomes and their meaning

| Outcome | Meaning |
| --- | --- |
| The gap closes with prompting alone | A practical recipe: no training needed; identifies which techniques matter |
| Training is needed | A training recipe with measured data requirements |
| The gap does not close | A documented limit for on-device proactive assistants, with error analysis |
| H1 confirmed | A finding about how the field evaluates extraction |
| H3 refuted | Direct evidence in the structured-output debate |
| Many grounded phantoms | A measured ceiling for grounding methods |
| Transfer fails | Guidance on what data real deployments require |

## 9.13 Novelty and positioning

| Prior work | What it established | What this project adds |
| --- | --- | --- |
| TinyAgent | Small models can match GPT-4 at **commands** | The **unprompted** case, where the key skill is knowing when nothing is needed |
| PROEVENT, ProVoice-Bench | Agents over-act | **Causes and fixes**, on **real** messages, with **laptop-sized** models |
| Smart To-Do, MailEx, Kim and Cho | Extraction on task-dense or synthetic data | Evaluation at **natural** task rates, with human labels |
| SafePassage, LangExtract | Grounding reduces hallucination | The **ceiling** of grounding (grounded phantoms) |
| Structured-output studies | Disputed effects on large models | Evidence for **small** models and **empty-answer** inputs |
| *Personal AI, On Personal Devices* | 100B-class local models near cloud on general benchmarks | **Laptop-sized** models on the job a personal assistant actually performs |

**In one sentence:** this will be the first study to measure, and attempt to close, the reliability gap between laptop-sized and frontier models at understanding what people need to do from their real messages, with a public benchmark and a deployed result.

## 9.14 Where the research sits

**Field:** Natural Language Processing.

**Areas,** in ACL Rolling Review terms:
- Information Extraction (primary);
- Efficient / Low-Resource Methods for NLP;
- Resources and Evaluation;
- NLP Applications.

**Adjacent fields:** human–computer interaction (proactive assistance, trust) and privacy-preserving on-device machine learning.

---

# 10. Evaluation of the system

Beyond the research benchmark, the system itself will be evaluated on four fronts.

## 10.1 Component accuracy

| Component | Evaluation |
| --- | --- |
| Notice (extraction) | PersonalTaskBench results for the deployed configuration |
| Context pack | For 30–50 real assignments and work items from donors and the proposer, label which items belong; report precision and recall of gathered items |
| Current-truth summary | Correctness of due date and requirements against Classroom and human judgement; share of lines with verified quotes |
| Planner | Share of plans that fit free time and finish before the deadline (checked by code); user ratings of usefulness |
| Screen pointing | Success rate on a fixed set of "where is…" questions across common applications |
| Classroom closure | Agreement between session closure and Classroom's `TURNED_IN` state |

## 10.2 Performance

- Latency (median and 95th percentile) for extraction, summaries, plans and screen answers.
- Peak memory, and model load and unload behaviour, on 16 GB and 24 GB Macs.
- Idle CPU and energy use.

## 10.3 User study

- **Participants:** 10–15 students for one to two weeks.
- **Measures:**
  - accept, dismiss and edit rates for suggestions (aggregated from local logs);
  - sessions started and completed;
  - the System Usability Scale (Brooke, 1996);
  - questions on trust, perceived privacy and usefulness;
  - short interviews.
- **Privacy of the study:** participants' data stays on their machines; only aggregates are shared.

## 10.4 Comparison

A structured comparison with Claude Cowork, ChatGPT Work, Siri AI, HeyClicky, Atticus and TinyAgent on:
- where data is processed;
- whether the assistant is proactive;
- personal-context sources;
- action safety;
- openness.

---

# 11. Feasibility, risks and mitigations

## 11.1 Feasibility

- **Technology:** every component uses established, documented technology: Google's REST APIs, macOS frameworks, open models, local runtimes and LoRA fine-tuning on Apple Silicon.
- **Compute:** the research grid fits in a few days of unattended time on a 24 GB Mac. The only cloud use is small and limited to public and synthetic data.
- **Data:** the public Enron and MailEx corpora guarantee a usable benchmark even if donations fall short.

## 11.2 Technical difficulty by component

| Component | Difficulty | Notes |
| --- | --- | --- |
| Classroom, calendar, reminders, file opening, email compose links | Low | Standard APIs |
| File indexing (PDF, DOCX, PPTX) | Low–medium | PDFKit and text recognition on-device |
| Work session storage and panel | Medium | New tables and interface |
| Planner | Medium | Model drafts; code enforces constraints |
| Study-mode drafting | Medium | Short structured outputs suit small models |
| Context assembly | High | Selecting the right items among many; mitigated by rules and user correction |
| Long-form drafting quality | High (for local models) | Outlines by default; optional cloud |
| Screen pointing | Medium–high | Depends on applications exposing Accessibility information; falls back to verbal directions |

## 11.3 Risks

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Too few data donors | Medium | Public layers carry RQ1–RQ3; donations become a smaller in-domain check |
| Low annotator agreement | Low–medium | Guideline revision; report disagreement categories |
| College blocks Classroom access | Medium | Read Classroom notification emails from Gmail |
| Testing-mode token expiry disrupts the study | High (certain) | Weekly reconnect prompts; documented in the protocol |
| Local model quality limits drafting | High | Study-mode outputs; optional cloud with consent |
| Closely related paper appears | Medium | Monthly literature checks; differentiate by natural-rate benchmark and small-model focus |
| Scope too large for one person | Medium–high | Core and extension split (Section 12) |
| Experiments slower than planned | Low–medium | Reduce the model grid while preserving the size range |

---

# 12. Work plan and deliverables

The plan is organised by dependency rather than calendar.

## 12.1 Core (required)

| Stage | Work | Exit criterion |
| --- | --- | --- |
| C1. Foundations | Model separation per job; action layer with tiers, log and undo; evaluation harness with experiment flags | All side effects pass through the action layer; harness runs configurations reproducibly |
| C2. Research pilot | Literature check, agreement check, signal check | Go / no-go decision recorded |
| C3. Classroom and courses | Classroom sync; courses; linked folders; file indexing | Assignments appear without a model; course files searchable |
| C4. Benchmark | Guideline, consent, labelling mode, redaction; public and donated layers; agreement | Test sets frozen |
| C5. Work sessions | Context pack, current-truth summary, plan with calendar blocks | Scenario B works through planning on a real course |
| C6. Main experiments | RQ1–RQ2 grid; verification analysis | Results with confidence intervals |
| C7. Fine-tuning and transfer | Synthetic data, LoRA grid, transfer tests | RQ3 and RQ4 results |
| C8. Deployment and paper | Measured auto-add threshold deployed; Paper 1 written | Submission-ready paper |

## 12.2 Extensions (if time allows)

| Stage | Work |
| --- | --- |
| E1 | Start kit (checklists, outlines, skeletons) and follow-ups (email compose, reminders, closure) |
| E2 | Screen help with pointing; optional vision model |
| E3 | Daily briefing, Google Tasks sync, "why didn't you add this?", Shortcuts runner |
| E4 | User study and system-demonstration paper |
| E5 | Follow-up research (Section 13.3) |

## 12.3 Deliverables

1. The AmbientMind application (open source, with a licence) and an installable build.
2. PersonalTaskBench (public portions), annotation guideline and tools.
3. Experiment code, configurations and statistical analysis.
4. Research paper (Paper 1).
5. System-demonstration paper and screencast (Paper 2).
6. Thesis report.
7. A viva demonstration.

---

# 13. Expected outcomes and publications

## 13.1 Paper 1 — the research

**Working title:** *Can Small Models Read Your Messages? Closing the Reliability Gap Between On-Device and Cloud Language Models for Proactive Task Understanding.*

**Venue:** ACL Rolling Review (next deadline 4 January 2027, feeding ACL 2027, held 20–22 August 2027; about five review cycles a year). Alternatively, the ACL Student Research Workshop, which requires a student first author, accepts undergraduates, offers pre-submission mentorship and welcomes negative results. All ARR submissions complete the Responsible NLP checklist.

## 13.2 Paper 2 — the system

**Venue:** ACL, EMNLP or NAACL System Demonstrations. These require a six-page paper, a screencast of up to 2.5 minutes, and a live demo or installable package. Submissions without evaluation may be desk-rejected. The ACL 2025 demonstration track accepted 34.22% of submissions.

## 13.3 Possible follow-up studies

| Study | Question | Basis |
| --- | --- | --- |
| Keeping the picture current | When later messages modify, complete or cancel a task, do small models update it correctly? | MailEx task-state annotations (create, modify, complete, cancel); Classroom submission states as labels |
| Assembling context | Can a small model gather the right context for a piece of work across mail, Classroom, files and calendar? | Work-session logs and labelled context packs |
| Manipulative messages | Do the same techniques prevent emails crafted to trick an assistant into creating tasks or actions? | LLMail-Inject (208,095 unique attack emails; MIT licence) |

## 13.4 Viva demonstration

1. **Privacy screen:** what leaves the machine.
2. **Classroom:** a new assignment appears with its due date; an announcement yields suggestions with quotes.
3. **A newsletter full of calls to action:** nothing is added, and the reason is shown.
4. **A research flag switches to the plain output format:** the same newsletter now produces an invented task. Switching back removes it. This is the paper's result, live.
5. **Scenario B,** end to end.
6. **Results:** invented-task rate by model size and technique, with confidence intervals; the small-versus-cloud comparison.
7. **The benchmark:** size, agreement, consent.

---

# 14. Conclusion

AmbientMind proposes a different kind of assistant: one that already knows a person's work because it reads the messages where work arrives, helps them carry that work through from gathering to hand-in, and does so without sending their private data anywhere. The system is ambitious but built from established components, and its riskiest capabilities (free-form screen control, automatic sending, broad data access) are deliberately excluded.

The research component addresses the question on which the whole idea depends: whether small on-device models can be made as reliable as cloud models at understanding what people need to do, especially at recognising when nothing needs doing. It will answer that question with:

- a human-labelled benchmark that reflects real communication;
- controlled experiments across model families and sizes;
- tested techniques, from output design to teacher-guided fine-tuning;
- a measured policy deployed in the product.

Whatever the outcome — the gap closes, partly closes, or does not — the result will be useful to anyone building private, proactive assistants, and the benchmark will remain for others to build on.

---

# 15. References

## Personal information management and email

1. Whittaker, S., and Sidner, C. *Email overload: exploring personal information management of email.* CHI 1996.
2. Dabbish, L., and Kraut, R. *Email overload at work: an analysis of factors associated with email strain.* CSCW 2006.
3. Bellotti, V., et al. *What a To-Do: Studies of Task Management Towards the Design of a Personal Task List Manager.* CHI 2004.
4. Lampert, A., Dale, R., and Paris, C. *Can Requests-for-Action and Commitments-to-Act be Reliably Identified in Email Messages?* 2007.
5. Lampert, A., Dale, R., and Paris, C. *Detecting Emails Containing Requests for Action.* NAACL 2010.
6. Cohen, W., Carvalho, V., and Mitchell, T. *Learning to Classify Email into "Speech Acts".* EMNLP 2004.
7. Corston-Oliver, S., et al. *Task-focused Summarization of Email.* 2004.
8. Mark, G., Gudith, D., and Klocke, U. *The Cost of Interrupted Work: More Speed and Stress.* CHI 2008.
9. Iqbal, S., and Horvitz, E. *Disruption and Recovery of Computing Tasks.* CHI 2007.
10. Horvitz, E. *Principles of Mixed-Initiative User Interfaces.* CHI 1999.

## Task and event extraction

11. Mukherjee, S., et al. *Smart To-Do: Automatic Generation of To-Do Items from Emails.* ACL 2020.
12. Srivastava, S., et al. *MailEx: Email Event and Argument Extraction.* EMNLP 2023.
13. Kim and Cho. *Thread-Preserving Chunking for LLM-Based Action Item Extraction from Enterprise Email.* ICNLSP 2026.
14. Ji, Z., et al. *Survey of Hallucination in Natural Language Generation.* ACM Computing Surveys, 2023.
15. *Lesser the Shots, Higher the Hallucinations.* ALTA 2024.

## Proactive assistants

16. Lu, et al. *Proactive Agent / ProactiveBench.* 2025.
17. *ProAgentBench: Evaluating LLM Agents for Proactive Assistance with Real-World Data.* arXiv 2602.04482.
18. *Proactive Agent Research Environment (Pare) and Pare-Bench.* arXiv 2604.00842.
19. *From Reactive to Proactive: Assessing the Proactivity of Voice Agents via ProVoice-Bench.* arXiv 2604.15037.
20. *PROEVENT: An Event-centric Benchmark for Proactive Agents.* Findings of EMNLP 2026.
21. *After Talking with 1,000 Personas: Learning Preference-Aligned Proactive Assistants.* arXiv 2602.04000.
22. *Preference-Driven Online Adaptation for Personalized Interaction Initiation in Proactive AI Assistants (EOPA).* arXiv 2608.04416.
23. *Learning Personalized Agents from Human Feedback (PAHF).* arXiv 2602.16173.

## Agents, desktop control and products

24. Erdogan, L., et al. *TinyAgent: Function Calling at the Edge.* EMNLP 2024 System Demonstrations.
25. Xie, T., et al. *OSWorld: Benchmarking Multimodal Agents for Open-Ended Tasks in Real Computer Environments.* NeurIPS 2024.
26. *MacArena: Benchmarking Computer Use Agents on an Online macOS Environment.* arXiv 2606.06560.
27. *Get Experience from Practice: LLM Agents with Record & Replay (AgentRR).* arXiv 2505.17716.
28. *SkillDroid: Compile Once, Reuse Forever.* arXiv 2604.14872.
29. *AppAgent-Claw: CLI Is All You Need for GUI Automation.* arXiv 2606.05171.
30. *Work2Skill: Capturing Human GUI Experience for Reusable Agent Skill Induction.* arXiv 2610.12984.
31. Salesforce AI Research. *GPA: GUI Process Automation.*
32. Anthropic. *Claude Cowork* documentation and architecture overview, 2026.
33. TechTarget. *Agents on the desktop: Claude Cowork and its equivalents*, 2026.
34. Apple. *Siri AI, a profoundly more capable and personal assistant, is here.* Apple Newsroom, September 2026.
35. The Verge. *Craig Federighi confirms Apple's first attempt at an AI Siri wasn't good enough*, June 2025.
36. 9to5Mac. *Five ways that the new Siri AI is frustrating iPhone and Apple Watch users*, 20 September 2026.
37. HeyClicky (heyclicky.com); Clicky source (github.com/farzaa/clicky).
38. Atticus (github.com/SaarthurR/atticus-mac).

## On-device models

39. *Personal AI, On Personal Devices.* arXiv 2605.17172.
40. *AgBench: Agentic AI Benchmarks for Personal AI Devices.* arXiv 2609.38652.
41. Qwen Team. *Qwen3 Technical Report.* 2025.
42. Gemma Team. *Gemma 3 Technical Report.* 2025.
43. Apple. *Apple Intelligence Foundation Language Models Tech Report.* 2025.

## Reliability, structure and calibration

44. Willard, B., and Louf, R. *Efficient Guided Generation for Large Language Models.* arXiv 2307.09702, 2023.
45. Geng, S., et al. *Grammar-Constrained Decoding for Structured NLP Tasks without Finetuning.* EMNLP 2023.
46. Tam, Z. R., et al. *Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of Large Language Models.* EMNLP Industry 2024.
47. Geng, S., et al. *JSONSchemaBench: A Rigorous Benchmark of Structured Outputs for Language Models.* arXiv 2501.10868.
48. *Quantifying the Impact of Structured Output Format on LLMs through Causal Inference.* arXiv 2509.21791.
49. *SafePassage: High-Fidelity Information Extraction with Black Box LLMs.* arXiv 2510.00276.
50. Google. *LangExtract.* 2025.
51. Zhao, Z., Wallace, E., Feng, S., Klein, D., and Singh, S. *Calibrate Before Use: Improving Few-Shot Performance of Language Models.* ICML 2021.
52. Wen, B., et al. *Know Your Limits: A Survey of Abstention in Large Language Models.* TACL 2025.
53. Guo, C., Pleiss, G., Sun, Y., and Weinberger, K. *On Calibration of Modern Neural Networks.* ICML 2017.
54. Tian, K., et al. *Just Ask for Calibration.* EMNLP 2023.
55. Geifman, Y., and El-Yaniv, R. *Selective Classification for Deep Neural Networks.* NeurIPS 2017.
56. Lewis, P., et al. *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks.* NeurIPS 2020.

## Training

57. Hinton, G., Vinyals, O., and Dean, J. *Distilling the Knowledge in a Neural Network.* 2015.
58. Hsieh, C.-Y., et al. *Distilling Step-by-Step!* Findings of ACL 2023.
59. Hu, E., et al. *LoRA: Low-Rank Adaptation of Large Language Models.* ICLR 2022.
60. Dettmers, T., et al. *QLoRA: Efficient Finetuning of Quantized LLMs.* NeurIPS 2023.
61. Li, Z., et al. *Synthetic Data Generation with Large Language Models for Text Classification.* EMNLP 2023.

## Evaluation

62. Panickssery, A., et al. *LLM Evaluators Recognize and Favor Their Own Generations.* NeurIPS 2024.
63. *When LLMs Benchmark Themselves: Deconstructing Self-Bias in Automated Evaluation.* arXiv 2509.26600.
64. *Impact of Label Noise from LLM-Generated Annotations on Evaluation of Diagnostic Model Performance.* arXiv 2506.07273.
65. Brooke, J. *SUS: A "quick and dirty" usability scale.* 1996.

## Privacy and security

66. Nissenbaum, H. *Privacy in Context.* 2010.
67. *PrivacyLens: Evaluating Privacy Norm Awareness of Language Models in Action.* NeurIPS 2024.
68. *PAAC: Privacy-Aware Agentic Device-Cloud Collaboration.* arXiv 2605.08646.
69. *Need to Know: Contextual-Integrity-Grounded Query Rewriting for Privacy-Conscious LLM Delegation (DelegateCI-Bench).* EMNLP 2026.
70. *PrivacyFlow.* arXiv 2610.40714.
71. Greshake, K., et al. *Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection.* AISec 2023.
72. Debenedetti, E., et al. *AgentDojo.* NeurIPS 2024 Datasets and Benchmarks.
73. Abdelnabi, S., et al. *LLMail-Inject: A Dataset from a Realistic Adaptive Prompt Injection Challenge.* Findings of EMNLP 2026.
74. *EchoLeak: The First Real-World Zero-Click Prompt Injection Exploit in a Production LLM System.* arXiv 2509.10540.
75. Cloud Security Alliance. *MemGhost: Persistent Memory Poisoning via a Single Email.* Research note, 2026.
76. Debenedetti, E., et al. *Defeating Prompt Injections by Design (CaMeL).* arXiv 2503.18813.
77. Kuntz, T., et al. *OS-Harm: A Benchmark for Measuring Safety of Computer Use Agents.* NeurIPS 2025.
78. *OSGuard: A Benchmark for Safety in Computer-Use Agents.* arXiv 2606.15034.

## Platforms, policies and venues

79. Google for Developers. Classroom API scopes and methods (`courseWorkMaterials`, `courseWork.rubrics`, `studentSubmissions.turnIn`); Gmail and Drive scope classifications; restricted-scope verification; OAuth testing-mode limits.
80. Government of India. *Digital Personal Data Protection Act, 2023.*
81. ACL Rolling Review dates (aclrollingreview.org/dates); ACL 2027 call for papers; ACL 2026 System Demonstrations call; ACL 2026 Student Research Workshop.
