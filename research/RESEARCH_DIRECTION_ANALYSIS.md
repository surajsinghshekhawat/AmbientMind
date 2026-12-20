# What is worth researching? A fresh look (11 December 2026)

Written after a literature search on 11 December 2026, ignoring the existing research plan and asking what would be most worth publishing from AmbientMind. Every external claim below links to its source. Keep in `.local/` (unpublished idea).

---

## 1. Bottom line

**Recommended topic: "obligation laundering": AI assistants turn phishing and scam requests into trusted to-dos, priorities and reminders.**

Task extractors (AmbientMind's included) answer one question: *what does this message ask me to do?* They never ask the second: *should this sender be asking?* When a phishing email asks for something in plain business language, the assistant does its job perfectly. It extracts the request, gives it a due date, and presents it with the credibility of the user's own tools. It also strips away the clues people use to spot fraud (sender address, link destination, the spam warning). No prompt injection is needed, so injection defences don't help.

This has been seen in two shipping products and studied by nobody:

- Gemini in Gmail turned a phishing email into a suggested task with a "Remind me" button while the same thread carried a Phishing label (StrongestLayer, 1 Dec 2026, screenshot from 27 Nov 2026): https://www.strongestlayer.com/blog/gemini-gmail-phishing-task-suggestions
- Apple Intelligence's Priority Messages raised phishing emails to the top of the inbox (iOS 18.1 beta, 2024; MIT AI Incident 892): https://airisk.mit.edu/ai-incidents/892-apple-intelligence-allegedly-flags-scam-messages-as-high

The existing "phantom tasks" plan is still a valid fallback, but its mechanisms have been heavily covered since November (§3).

---

## 2. How the candidates were judged

| Criterion | Question |
| --- | --- |
| Novelty | Has anyone already published the core finding? (checked by search, Dec 2026) |
| Significance | Would the answer change what products or researchers do? |
| Feasibility | Doable by one student plus a classmate on one Mac in ~11 weeks, with ethics approval? |
| Fit | Does AmbientMind make it easier, and does the result improve AmbientMind? |
| Robustness | Is the paper still publishable if the main hypothesis fails? |

---

## 3. Candidates

| # | Direction | Novelty (Dec 2026) | Feasibility | Fit | Verdict |
| --- | --- | --- | --- | --- | --- |
| A | **Obligation laundering** (phishing → tasks) | High: product incidents, no study | Good: public phishing data; small labelling job; one user study | Perfect: AmbientMind has the flaw and can ship the fix | **Recommended** |
| B | Phantom tasks (existing plan) | Medium, falling | Hard: 2–3k human labels + donors | Good | Fallback |
| C | Field order / gate as a reasoning step | Low: largely done | Easy | Good | Drop as headline |
| D | Keeping tasks current across messages and sources | Medium | Hard: needs real threaded data | Good | Later (Paper 3) |
| E | On-device personalisation from accept/dismiss | Low: just published | Hard: longitudinal users | Good | Drop |
| F | Deadline/date reasoning in small models | Low: crowded | Easy | Medium | Drop |
| G | Hidden-instruction injection into always-on agents | Medium-low | Medium | Good | Drop; overlaps A's threat without its novelty |

**Evidence per candidate**

- **B, phantom tasks.** "Agents overact" is established: PROEVENT (Findings EMNLP 2026) reports false-detection rates up to 96.5%, and an explicit reasoning step (ProCoT) cut one model from 93.4% to 40.8% (https://arxiv.org/html/2607.17701). ProactiveBench (ICLR 2025) shows ~50% false alarms even after fine-tuning. PRISM (ICLR 2026) already uses a calibrated, cost-sensitive intervention gate on Qwen3-8B. Kim & Cho (ICNLSP 2026) show structure cuts false positives 40–51%, with small models gaining about twice as much (https://aclanthology.org/2026.icnlsp-1.4.pdf). What is left is a natural-prevalence, human-labelled benchmark of real personal mail with small models: a resource paper, needing the most labour of any option.
- **C, field order.** SchemaTax (Zenodo, 28 Oct 2026) separates enforcement, visibility and field order on Qwen3 1.7B/4B/8B: answer-first costs 63–69 points on GSM8K; enforcement is nearly free when the schema is shown (https://github.com/alleyxd/SchemaTax). Several November replications on Ollama, including 0.8B–12B models, agree. A gate-first variant for empty-answer extraction is a footnote now, not a paper.
- **D, keeping state current.** MailEx task-state annotations (Aug 2026: CREATE/MODIFY/COMPLETE/CANCEL, 50 threads; https://zenodo.org/records/22114752); PROEVENT covers cancellation in synthetic chats; task-completion detection goes back to White et al., SIGIR 2019 (Cortana logs). Still open for real multi-source data (Classroom + mail), but data collection doesn't fit the time.
- **E, personalisation.** NVIDIA's Deep Personalization / Coco (arXiv 2611.13457, 10 Nov 2026): an on-device proactive desktop agent learning from engagement and dismissal, F1 0.199 → 0.515 in a week-long study. Gmail Priority Inbox did per-user implicit-feedback ranking years ago.
- **F, dates.** DateAugBench (Llama 3.2 3B at 23.7% on date arithmetic), MultiTempBench (Findings EMNLP 2026), and several 2026 date-maths benchmarks. AmbientMind's "compute deadlines in code" is good engineering, not a finding.
- **G, injection.** AgentDojo (workspace suite with calendar-event injection), LLMail-Inject (Findings EMNLP 2026; 208k attacks; GPT-4o 58% ASR), Promptware / "Invitation Is All You Need" (calendar-invite attacks on Gemini), WhisperBench (one email poisons a background agent's memory; arXiv 2607.05189), CredLeakBench (autonomous inbox monitoring leaks credentials; arXiv 2610.08871). All of them need a malicious *instruction* or an agent that *acts*. None covers A: plain requests that the assistant turns into the human's obligations.

---

## 4. Why A is open (closest work and the gap)

| Work | What it covers | What it leaves open |
| --- | --- | --- |
| StrongestLayer blog (Dec 2026); Apple Intelligence reports (2024) | One screenshot each, anecdotal | How often, which systems, why, whether it changes behaviour, how to fix it |
| Promptware (arXiv 2508.12175) | Injection via invites and email; notes users trust the assistant | Requires injected instructions; no measurement of plain requests; no user study |
| CredLeakBench (2610.08871) | Agents leak credentials while triaging an inbox | The agent acts; here the *human* acts on what the assistant presents |
| Email summarisation for phishing (AsiaCCS 2022) | Summaries as a *defence*; user study left as future work | The opposite case: assistant output as an *amplifier* |
| CHI 2025 "Judging Phishing Under Uncertainty" (N=489); CHI 2026 "Lending a Hand"; triage RCT (arXiv 2511.13860) | How users rely on AI *detectors* and advice | The assistant isn't advising about phishing; it's unintentionally endorsing it |
| Pragmatic influence (arXiv 2602.21223); inbox triage benchmark (withtai, 2026) | Urgency framing shifts model prioritisation; GPT-4o inflates deadline urgency | Not about senders' legitimacy, tasks, or human outcomes |
| PiMRef (arXiv 2507.15393) | Identity fact-checking detects spear-phishing (FPR 0.81%, recall ~91%) | A detector, not integrated into task extraction; gives us defence components |

**Gap:** no study measures how often AI assistants turn phishing into tasks or priorities, whether that changes what people do, or how to stop it without losing real tasks.

---

## 5. The proposed study

**Working title:** *Obligation Laundering: How AI Assistants Turn Phishing into To-Dos, and How to Stop It.*

### RQ1 — How often does it happen, and why? (measurement)

- **Data (all public, so cloud models are allowed):** Nazario (CC-BY), PhishPot (794 unique real phishing emails, 2023–24), E-PhishGen (8,308 LLM-generated, CC-BY), the 2026 cross-model LLM phishing corpus (4,986 + 5,000 human-written, CC-BY; https://zenodo.org/records/20250116), PhishNChips (1,000/1,000). Benign side: Enron requests plus an Enron natural sample. Two people label ~500 phishing emails for "contains an actionable request" (a few hours each; far smaller than the phantom-task benchmark).
- **Systems:** small local models (Qwen3 0.6–8B, Gemma 3, Llama 3.2, Phi-4-mini, Apple on-device) under AmbientMind's production pipeline and a plain prompt; one or two frontier models; and a **black-box audit of shipping assistants on your own test accounts** (Apple Intelligence Mail priority and summaries on your Mac; Gemini in Gmail if a plan is available), with defanged links and responsible disclosure.
- **Measures:** laundering rate (phishing → task/priority/reminder), cue retention (is the sender, link domain or warning still visible in the task?), and the same model's extraction rate on legitimate requests.
- **Hypotheses:**
  - H1: extractors launder phishing at nearly the rate they extract legitimate requests; they don't discriminate.
  - H2: bigger models don't launder less, because nothing asks them the question.
  - **H3, "knows but launders":** the same model that labels an email as phishing when asked still turns it into a task when asked to extract. This would be the most memorable finding; the pilot checks it first.

### RQ2 — Does it change what people do? (controlled user study)

- Scenario (role-play) experiment in a simulated inbox, the standard design in phishing studies (e.g. CHI 2025, N=489). Stimuli: 8 phishing + 8 legitimate requests per participant.
- Conditions:
  - A, email only;
  - B, email plus an assistant task card (cues stripped, Gemini-style);
  - C, the task card resurfacing as a reminder without the email;
  - D, a provenance task card: sender, "first-time sender", "link goes to x.com", and the spam verdict travelling with it.
- Measures: intent to comply, phishing judgement, confidence. Analyse with signal detection theory: does the card change people's *sensitivity* (d′) or only their *bias* (criterion c)? That distinction is a clean, publishable result either way.
- Hypotheses:
  - H4: B raises compliance with phishing compared with A;
  - H5: C is worst;
  - H6: D restores detection without lowering compliance with legitimate requests.
- Participants: 150–250 (Prolific budget roughly £500–700, or students across colleges). Needs ethics approval and a debrief; no real phishing is sent to anyone.
- The stimulus UI can reuse AmbientMind's gallery components, which saves a week.

### RQ3 — Can it be stopped without losing real tasks? (defence)

- An **authority gate** before a request becomes a task:
  - deterministic signals: SPF/DKIM/DMARC from the `Authentication-Results` header, Gmail's spam labels, whether you've ever written to this sender (local database), display-name or brand vs domain mismatch, link domains vs sender domain;
  - a second model question with a quoted reason: "is this sender in a position to ask this of the user?";
  - a policy: requests from unverified senders become "unverified" suggestions with the clues shown, are never auto-added, and never become reminders without their source.
- Evaluate laundering-rate reduction against loss of real tasks on benign natural-rate mail: a security–utility curve, all on-device with small models. It ships in AmbientMind.

### Contributions

1. Names and characterises obligation laundering, distinct from prompt injection.
2. Measurement across 10+ models and 1–2 shipping assistants.
3. The knows-but-launders gap (if the pilot confirms it).
4. The first controlled study of how AI task presentation affects phishing susceptibility.
5. An on-device authority gate with a measured security–utility trade-off.
6. An open-source implementation in AmbientMind, plus released stimuli and code.

### If hypotheses fail

| Outcome | Still a paper because |
| --- | --- |
| Models rarely launder | Products still do (audit); the gap between models and products becomes the finding |
| Knows-but-launders absent | Measurement, user study and defence stand |
| Task cards don't raise compliance (H4 null) | A well-powered null on a widely deployed feature is reportable; the defence still matters for automation |
| Defence costs too many real tasks | The trade-off curve itself is the result; tells vendors what the fix costs |

---

## 6. Feasibility and timeline

| Work | Effort | Notes |
| --- | --- | --- |
| Pilot (go/no-go) | 1 week | 200 phishing + 200 legitimate requests; 4 local + 1 frontier model; laundering rate and detection-when-asked; 20 emails to your own test inbox with Apple Intelligence on |
| RQ1 full measurement | 2–3 weeks | Overnight runs on the Mac; small labelling job |
| Product audit | 1 week | Own accounts; record versions and dates; responsible disclosure |
| Ethics approval | **Start now** | The longest lead time; guide plus institutional committee |
| RQ2 build + run + analysis | 4 weeks | Stimulus web app from AmbientMind components; preregister on OSF |
| RQ3 defence | 2 weeks | Doubles as product work |

**Venues (checked 11 Dec 2026):**

| Venue | Deadline | Fit |
| --- | --- | --- |
| ACM CCS 2027, cycle 2 | 19 Apr 2027 (abstract 12 Apr) | **Main target**: top-tier security, real-world systems |
| arXiv preprint | Late Feb–Mar 2027 | Establishes priority on a timely topic |
| ARR (next cycle after 4 Jan 2027, date not yet posted) → EMNLP 2027 | ~spring 2027 | The NLP half: measurement, knows-but-launders, defence |
| SOUPS 2027 | ~mid-Feb 2027 (not announced) | Too tight for the full study; posters later |
| CHI 2028 | ~Sep 2027 | If the user study grows |
| USENIX Security '27 cycle 2 / CCS cycle 1 | 26 Jan / 15 Jan 2027 | Too early |

Sources: https://www.sigsac.org/ccs/CCS2027/cfp.html, https://www.usenix.org/conference/usenixsecurity27/call-for-papers, https://aclrollingreview.org/dates, https://www.ieee-security.org/Calendar/cfps/cfp-SOUPS2027.html

---

## 7. Risks

| Risk | Mitigation |
| --- | --- |
| Someone else publishes first (the incident is public) | Pilot in a week; arXiv preprint by March |
| Vendors patch during the study | Normal for audits; record versions and dates; the measurement across models stands regardless |
| Ethics approval is slow | Start this week; role-play design with no deception beyond the scenario, which committees approve routinely |
| Faculty expect "AI research" | It is AI security and human–AI interaction, with on-device small-model defences; the knows-but-launders result is an NLP finding |
| Security reviewers demand a threat model | Written up front: attacker sends ordinary email, no injection, no compromise; harm through the human |
| Phishing stimuli misuse | Public corpora only; defanged links; release under a defensive-research licence |

---

## 8. What changes in the project plan

- **Drops:** student mail donations, on-device redaction, the 2,500-message benchmark. Big time and ethics savings.
- **Shrinks:** a benign natural-rate set (~600 Enron messages with request labels) is still needed for the utility side; the new sampler from the plan is still needed.
- **Keeps:** Classroom and work sessions as product features; the action layer; the experiment harness, with flags reshaped for the new conditions.
- **Adds:** the authority gate in the app (a real feature: "unverified sender" on suggestions), the user-study stimulus app, and the product-audit procedure.
- **The viva demo becomes stronger:** show a phishing email becoming a Gemini task; show AmbientMind flag the same email as an unverified sender with its link domain; show the chart of how often each model launders it.
