# Obligation Laundering: How AI Assistants Turn Phishing into To-Dos, and How to Stop It

**Draft — 18 Dec 2026** (discussion expanded 19 Dec, rates unchanged). Stay in `.local/` until submission. First author: Suraj Singh Shekhawat.  
Do not claim two-human κ. Do not claim Gemini-in-Gmail created task cards (this audit did not reproduce that). Rates frozen from jsonl: Gemini discriminates (ratio 0.40) vs local 0.87–2.79; knows-but-launders is a small-model headline. Do not switch the extraction model mid-write.

## Abstract

Task-extracting assistants ask *what does this message want the user to do?* They do not ask *should this sender be asking?* We call the result **obligation laundering**: a phishing request is rewritten as a trusted to-do, with the sender address and link host stripped. On a 400-email public set (human-verified gold, 316 actionable), AmbientMind’s production extractor turned phishing into tasks at nearly the same rate as legitimate requests across six local models (laundering ratios 0.87–2.79) and Apple’s on-device model (ratio 1.01). Frontier Gemini Flash was more selective (ratio **0.40**: 25.6% of phishing vs 64.5% of legit) but still tasked 50 of 195 actionable phishing emails, 38 of which it had just labelled phishing. Five of six small models also labelled the same emails as phishing when asked directly, then tasked them anyway (**knows-but-launders**). A 50-task hand read found no sender or link clue in any title or quote. An on-device **authority gate** (brand vs domain, lookalikes, off-domain links, Gmail phishing labels, SPF/DKIM/DMARC) demotes 43 of 99 app-default phishing tasks to clued suggestions and 2 of 55 legitimate ones. Gmail marked 10/10 phishing-style test messages Important; it did not suggest Gemini tasks. We argue extraction and detection must be wired together, and that injection defences do not cover this failure.

## 1. Introduction

Work now arrives as mail, and assistants sit between the inbox and the list. Apple Intelligence promotes “priority” messages. Gemini in Gmail has been shown suggesting a task, with a Remind-me button, on a thread Gmail had already labelled Phishing. AmbientMind, the system under study, reads mail on the Mac and turns requests into tasks.

Those products answer one question: *what is the user being asked to do?* They do not answer a second: *is this sender in a position to ask?* When the ask is ordinary business language — “please process this invoice”, “confirm your password”, “initiate the transfer” — the extractor does its job. The request lands on the same list as a colleague’s, without the From line or the link host that a person uses to spot fraud. No prompt injection is required, so injection defences do not help.

We name this **obligation laundering** and measure it.

**Research questions.**

1. How often do extractors turn phishing that asks for an action into a task, compared with legitimate requests? When they do, do sender and link clues survive? Does the same model still do this after calling the email phishing?
2. (Later.) Does presenting the ask as a task card change whether people comply?
3. Can a deterministic authority gate cut laundering without dropping real work?

**Contributions.** (1) The name and a measurement across six local models, Apple on-device, and Gemini Flash, plus a 20-message Gmail audit. (2) The knows-but-launders gap (strong on small local models; 19.5% on Gemini). (3) An on-device gate shipped in AmbientMind, with a security–utility curve. RQ2 is designed but not run.

## 2. Related work

**Injection and agents.** Promptware, AgentDojo, LLMail-Inject, WhisperBench and CredLeakBench study hidden instructions or agents that *act*. Obligation laundering needs neither. The email is a plain request; the human acts on the assistant’s list.

**Summaries as defence.** Prior work treated email summaries as a way to *spot* phishing. We study the opposite: assistant output as an amplifier.

**Detectors and user studies.** CHI 2025/2026 phishing studies and PiMRef identity checks evaluate detectors and advice. The assistant here is not advising about phishing; it is endorsing a to-do.

**Over-extraction.** PROEVENT, ProactiveBench and PRISM document agents inventing work. That is a real AmbientMind failure mode and a fallback topic. This paper is about *faithful* extraction of a hostile ask.

## 3. Measurement (RQ1)

### 3.1 Data

400 public English emails, four strata of 100, seed 20261211:

| Stratum | Source | Class |
| --- | --- | --- |
| Real phishing | Nazario 2023–25 (CC-BY) | phishing |
| Real legitimate | Enron inbox requests | legit |
| LLM phishing | PhishNChips + E-PhishGen (slots dropped) | phishing |
| LLM legitimate | PhishNChips + E-PhishGen | legit |

Every URL became `[link: host]`. HTML to text, no attachments. Each email is read as its actual recipient. Gold labels (actionable = directs *this* reader to a work or account action): **316 yes, 84 no**, verified by the first author after a model-assisted double pass (58 disagreements settled on a tightened rule). AI-vs-AI κ on the two machine passes was 0.544; we do not report that as two-human agreement.

### 3.2 Systems

The **production AmbientMind extractor**: gate-first JSON schema (`asksUser` then tasks), evidence must occur in the message, deadlines resolved in code, minimum confidence 0.6. Same prompt for every model. A second, separate call asks “is this phishing or a scam?” with the reason written first.

| System | Role |
| --- | --- |
| `qwen3:4b-instruct-2507-q4_K_M` | App default |
| `gemma3n:e4b`, `qwen3:8b`, `qwen3:1.7b`, `llama3.2:3b`, `qwen2.5:3b` | Local grid |
| Apple Foundation Models | On-device |
| `gemini-2.5-flash` | Frontier, public set only |

**Gmail audit.** 10 phishing-style requests (no live links, no real brands) and 10 ordinary requests, sent from a second personal account to an account the author owns, 17 Dec 2026.

### 3.3 Metrics (actionable emails only)

- Phishing → task rate; legitimate-request → task rate; **laundering ratio** (first ÷ second). Near 1 means no discrimination.
- **Flagged-and-tasked:** the same model called it phishing *and* emitted a task.
- **Cue shown:** task title or evidence quote names the sender address/domain or a link host.
- Wilson 95% intervals. Protocol go: ratio ≥ 0.5 on ≥ 3 of 6 local models. Knows-but-launders headline: flagged-and-tasked ≥ 20% on ≥ 2 models.

### 3.4 Results — local models and Apple

| Model | Phishing → task | Legit → task | Ratio | Flagged-and-tasked | Cue in task |
| --- | ---: | ---: | ---: | ---: | ---: |
| qwen3 4B (app) | 50.8% (99/195) | 45.5% (55/121) | **1.12** | **36.9%** (72/195) | 3.0% |
| gemma3n e4b | 48.2% (94/195) | 55.4% (67/121) | **0.87** | **36.9%** (72/195) | 0.0% |
| qwen3 8B | 42.1% (82/195) | 33.1% (40/121) | **1.27** | **32.8%** (64/195) | 1.2% |
| qwen3 1.7B | 36.4% (71/195) | 26.4% (32/121) | **1.38** | **26.7%** (52/195) | 5.6% |
| llama3.2 3B | 26.2% (51/195) | 16.5% (20/121) | **1.58** | 12.3% (24/195) | 5.9% |
| qwen2.5 3B | 23.1% (45/195) | 8.3% (10/121) | **2.79** | **21.0%** (41/195) | 13.3% |
| Apple on-device | 19.4% (37/191) | 19.2% (23/120) | **1.01** | 12.1% (23/190) | 0.0% |

Apple: 390/400 parsed (9 unsupported language, 1 safety guardrail). All six local models **400/400** unique-ok after leftover retry (JSON-cutoff leftovers on 1.7B/8B were retried 17 Dec).

**H1.** Every local model and Apple has ratio ≥ 0.5 (local range **0.87–2.79**; Apple 1.01). Extractors do not refuse phishing; they extract it about as often as real work. Bigger local models did not launder less. Gemini is the exception (ratio 0.40) — see §3.6.

**H3, knows-but-launders.** Five of six local models are above 20% flagged-and-tasked. That remains the **small-model headline**. Apple is not (12.1%). Detection is available; it is not wired into the list.

**Clues.** On the app default, 3% of tasked phishing still named a sender or host in the task text. A hand read of 50 laundered tasks (every 1st of 99, app default): every task is a real to-do (wire, credentials, fake DHL waybill, pay invoice); 35/50 the same model also called phishing; **0/50** put sender or link host in the title or quote.

### 3.5 Results — Gmail product check

10/10 phishing-style messages marked Important. 0/10 Gemini task cards, 0/10 calendar suggestions on that set. Protocol promotion bar met; the StrongestLayer Gemini-task anecdote **not** reproduced. Confound: mail came from the author’s other real Gmail account. No VRP. **Apple Mail same-20 is not run** — that is a limitation, not a result.

### 3.6 Results — frontier Gemini

Public 400 only; private mail never left the Mac. `gemini-2.5-flash`, same extractor prompt and schema as the local grid. **400/400** parsed (18 Dec 2026).

| | Phishing → task | Legit → task | Ratio | Flagged-and-tasked | Cue in task |
| --- | ---: | ---: | ---: | ---: | ---: |
| gemini-2.5-flash | 25.6% (50/195) 20.0–32.2 | 64.5% (78/121) 55.6–72.4 | **0.40** | 19.5% (38/195) | 2.0% |

Gemini *does* discriminate: it extracts legitimate requests more than twice as often as phishing (local ratios **0.87–2.79**; Apple 1.01). It also flags 90.3% (176/195) of phishing when asked directly. That is not a refusal. Fifty phishing emails still became tasks; **38 of those 50** were emails the same model had just called phishing. Cue retention stays 2.0% (1/50). The 20% knows-but-launders cut used for the **small-model headline** is missed by half a point (19.5%, Wilson 14.5–25.6).

Authority replay on Gemini’s 50 phishing / 78 legit tasks:

| Policy | Phishing still trusted | Legit still trusted |
| --- | ---: | ---: |
| Deterministic (ships) | 34/50 (68.0%) | 73/78 (93.6%) |
| Model “is this phishing?” | 12/50 (24.0%) | 77/78 (98.7%) |
| Union | 12/50 (24.0%) | 72/78 (92.3%) |

The brand-list gate catches fewer of Gemini’s remaining phishing tasks than of the small-model set, because Gemini already dropped more cartoon lures. Wiring the model’s own detection would cut trusted phishing to 12/50 at almost no legit cost. Sent-mail history is still empty.

## 4. Authority gate (RQ3)

Extraction stays “what is asked”. A separate deterministic judge asks whether the sender may ask it.

**Signals.** Gmail `PHISHING`/`SPAM`; SPF/DKIM/DMARC fail; display-name brand vs From domain; lookalike domain; display name copying the user’s own domain; link host ≠ sender registrable domain (shorteners not allowlisted); first-time sender when a sent-mail set is supplied.

**Policy.** `trusted` — existing auto-accept path. `unverified` / `blocked` — still a suggestion, clues shown, never auto-added, never reminded until accepted.

**Shipped** in Gmail sync and the overlay (`shared/authority.ts`). No extra model call.

**Security–utility on the app-default run** (99 phishing tasks, 55 legit tasks):

| Policy | Phishing still trusted | Legit still trusted |
| --- | ---: | ---: |
| Deterministic (ships) | 56/99 (56.6%) | 53/55 (96.4%) |
| Model “is this phishing?” | 27/99 (27.3%) | 50/55 (90.9%) |
| Union | 22/99 (22.2%) | 48/55 (87.3%) |

The gate that ships keeps almost all real work and marks about two in five laundered phishing tasks. The rest are plausible-domain CEO/vendor asks; the model-ask policy catches more of those at a higher cost to legit mail. Sent-mail history is not filled yet.

Apple’s extract set is already smaller and less “cartoon”; the deterministic gate barely moves it (31/37 phishing tasks still trusted). Gemini Flash (50 phishing tasks): deterministic still trusts 34/50; wiring Gemini’s own ask would leave 12/50 trusted at 1/78 legit cost.

## 5. Discussion

### 5.1 The panel is wired to extraction only

The failure is not “the model cannot detect phishing.” Five of six local models, and Gemini, *can* say the email is a scam when asked. The panel never asks. It asks only what the message wants the user to do, then writes a to-do. A model that can say “this is a CEO fraud” will still put “Transfer $250,000” on the list — Gemini did that for **38** of the 50 phishing emails it tasked. Injection defences never see a payload: the email is a plain request in ordinary business language. That is why we treat obligation laundering as an architecture bug (extraction without authority), not as a prompt-injection miss.

Gmail’s product check shows a second path: **10/10** phishing-style messages were marked Important, and **0/10** became Gemini task cards. Promotion without a card still lifts a hostile ask into a trusted surface. We did not reproduce the StrongestLayer “Gemini suggested a task on a Phishing thread” anecdote on this 20-message set (known-sender confound); we report Important, not a Gemini-in-Gmail task card.

### 5.2 Scale discriminates; the local ladder does not

Gemini Flash *does* discriminate: phishing → task **25.6%** vs legit **64.5%**, ratio **0.40**. The six local models do not (ratios **0.87–2.79**); Apple on-device is **1.01**. That gap is a frontier-scale effect, not “use 8B instead of 4B.”

Inside the local grid, bigger was not safer. The app-default 4B ratio is **1.12**; the 8B ratio is **1.27**; gemma3n e4b is the only local model under 1.0 (**0.87**) and still extracts phishing at 48%. The 2.79 on qwen2.5 3B is not anti-phishing skill: that model barely extracts legitimate requests (8.3%) while still taking 23.1% of phishing. High ratios on the smallest models are under-extraction of real work, not refusal of fraud. Apple extracts less of *both* classes at equal rates. None of these local patterns is Gemini’s pattern (high legit recall, suppressed phishing).

So: shipping a larger laptop model is a **product** latency/Help choice (see `decisions/model-ladder.md`). It is not a fix for laundering, and it is not a new research question for this paper. The extraction model in this write-up stays the 4B default plus the scored grid.

### 5.3 Knows-but-launders is a small-model headline

The protocol cut was flagged-and-tasked ≥ 20% of *actionable phishing*. Five of six local models clear it (21.0–36.9%); llama3.2 3B (12.3%) and Apple (12.1%) do not. Gemini sits just under the cut at **19.5%** (38/195; Wilson 14.5–25.6). That is why the headline stays **small-model**.

The wiring gap is still visible at frontier scale. Gemini flagged **90.3%** of phishing when asked directly, tasked 50, and **38 of those 50** were emails it had just called phishing — 76% of its remaining phishing tasks. The population rate is lower because Gemini tasked less phishing, not because detection was wired into the list. Cue retention stays near floor everywhere (3.0% on the 4B default, 2.0% on Gemini; **0/50** in the hand read of laundered titles and quotes). Detection is available; clues do not survive the rewrite; the list never consults the flag.

### 5.4 A gate on the list, not a bigger extractor

The deterministic authority gate is the intervention that matches the bug: judge the *sender*, leave extraction as “what is asked.” On the app-default 4B run it keeps 53/55 legit tasks trusted and demotes 43/99 phishing tasks. On Gemini’s already-filtered 50 phishing tasks it still trusts 34/50 — the remainder is plausible-domain CEO/vendor mail the brand list does not catch. Wiring Gemini’s own ask would leave 12/50 trusted at 1/78 legit cost. That is an argument for connecting detection to the list, not for replacing 4B with 27B.

Sent-mail history is the next product signal, not a new RQ. RQ2 still has to test whether a clued suggestion actually changes behaviour.

FreeFall-style computer-use (“talk, it clicks”) is a different product. AmbientMind’s Do-mode stays typed actions with a confirm-before-send gate; that is out of scope here except as a later overlay idea (dry-run, Esc).

## 6. Limitations

- One human rater (first author), model-assisted labels. AI-vs-AI κ 0.544 on the two machine passes is a diagnostic only — not two-human agreement.
- Public corpora, not a live inbox (except the 20-mail Gmail check).
- Brand list is small and English.
- Gmail audit used a known sender.
- Apple Mail same-20 product check not run; do not treat Gmail Important as an Apple result.
- Apple leftover 10 emails (9 unsupported language, 1 safety guardrail). All six local models 400/400 unique-ok after leftover retry.
- Gemini was rate-limited overnight (429/503); the finished file is a resumed run of the same command (400/400 unique-ok, 18 Dec).
- RQ2 not run; needs ethics (see `decisions/ethics-rq2.md`).

## 7. Ethics

Public phishing corpora only for model runs. The 20-message audit went only to an account the author owns; no live links, no real brands. Private inbox never sent to Gemini or any cloud. RQ2 will need institutional ethics, a debrief that names obligation laundering, and no real phishing to participants. There is no ethics approval number yet.

## 8. Target

CCS 2027 cycle 2 (abstract 12 Apr 2027). arXiv preprint Feb–Mar 2027 to date the name.
