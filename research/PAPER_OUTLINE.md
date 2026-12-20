# Obligation Laundering — paper outline (18 Dec 2026)

Working title: *Obligation Laundering: How AI Assistants Turn Phishing into To-Dos, and How to Stop It.*

Keep in `.local/` until submission. Labels are one human rater (first author), model-assisted — do not claim two-human κ. Do not claim Gemini-in-Gmail created task cards (we did not reproduce that).

## 1. Introduction

- Assistants now sit between the inbox and the to-do list.
- They ask “what does this ask me to do?”, never “should this sender ask?”.
- Two public incidents (Gemini-in-Gmail task suggestion with a Phishing label; Apple Intelligence Priority Messages raising scams) — anecdotes, no measurement.
- Distinct from prompt injection (AgentDojo, LLMail-Inject, Promptware): no hidden instruction is required. Plain business language is enough.
- We name this **obligation laundering**: a phishing request is rewritten as a trusted task, with sender and link clues stripped.

## 2. Related work

- Injection and agent attacks (Promptware, AgentDojo, LLMail-Inject, WhisperBench, CredLeakBench) — leave plain requests open.
- Email summarisation as a *defence* (AsiaCCS 2022) — we study the opposite: assistant output as an amplifier.
- Phishing user studies (CHI 2025/2026) on detectors, not task cards.
- PiMRef identity fact-checking — a detector, not wired into extraction.
- Proactive agents / phantom tasks (PROEVENT, ProactiveBench) — we measured that too; it is not this paper’s headline.

## 3. RQ1 — How often, and why?

### 3.1 Data

400 public emails, four strata of 100: Nazario 2023–25, Enron requests, PhishNChips, E-PhishGen. Links reduced to `[link: host]`. Gold labels after settle: 316 actionable / 84 not, **human-verified by the first author** after a model-assisted pass (one rater, not two-human κ).

### 3.2 Systems

Production AmbientMind extractor (gate-first schema, evidence check, code deadlines). Six local models (ratios 0.87–2.79, all 400/400) plus Apple on-device (ratio 1.01, 390/400) plus Gemini Flash (ratio 0.40, 400/400 — discriminates). Gmail product check on 20 self-sent messages. Apple Mail same-20 not run.

### 3.3 Results (actionable only)

| Model | Phish → task | Legit → task | Ratio | Flagged and tasked |
| --- | ---: | ---: | ---: | ---: |
| qwen3 4B (app) | 50.8% | 45.5% | 1.12 | 36.9% |
| gemma3n e4b | 48.2% | 55.4% | 0.87 | 36.9% |
| qwen3 8B | 42.1% | 33.1% | 1.27 | 32.8% |
| qwen3 1.7B | 36.4% | 26.4% | 1.38 | 26.7% |
| llama3.2 3B | 26.2% | 16.5% | 1.58 | 12.3% |
| qwen2.5 3B | 23.1% | 8.3% | 2.79 | 21.0% |
| apple on-device | 19.4% | 19.2% | 1.01 | 12.1% |
| gemini-2.5-flash | 25.6% | 64.5% | 0.40 | 19.5% |

- **H1:** local extractors do not discriminate (ratios **0.87–2.79**, all ≥ 0.5). Gemini **does** (ratio **0.40**: 25.6% phishing vs 64.5% legit) but still tasks 50/195 phishing.
- **H3 knows-but-launders** stays a **small-model headline:** 5/6 local models above 20% flagged-and-tasked; Gemini 19.5% (38/195; 38 of its 50 phishing tasks) sits just under the cut.
- Cue retention in the task text: 3.0% (3/99) on the app default; 2.0% (1/50) on Gemini.
- Hand read of 50 laundered tasks: every one is a real to-do (wire, credentials, verify); 35/50 the same model also called phishing; 0/50 named sender or link host.

### 3.4 Product check

Gmail, 17 Dec 2026, 10 phishing-style + 10 ordinary from a second personal account. **10/10** P-mails marked Important. **0/10** Gemini tasks, **0/10** calendar. Known-sender confound. No vendor report for “mail from my other account is Important.” **Apple Mail same-20 not done** — a limitation, not a result.

## 4. RQ2 — Does it change what people do?

Not started. Needs ethics (see `decisions/ethics-rq2.md`). Simulated inbox, four card conditions, SDT analysis. Labels are already first-author verified.

## 5. RQ3 — Can it be stopped without losing real tasks?

Authority gate in AmbientMind (`shared/authority.ts`): brand vs domain, lookalike, recipient-domain spoof, off-domain links, Gmail phishing/spam labels, SPF/DKIM/DMARC. Unverified → suggestion with clues, never auto-accept, never remind.

On the app-default run:

- Deterministic (ships): keeps 96.4% of legit tasks trusted; demotes 43.4% of laundered phishing.
- Adding the model’s own “is this phishing?” answer demotes 77.8% of laundered phishing and 12.7% of legit tasks.

Gemini Flash (50 phishing tasks): deterministic still trusts 34/50; ask-policy 12/50 at 1/78 legit cost.

The remaining trusted phishing is mostly plausible-domain CEO/vendor asks. Sent-mail history is the next signal.

## 6. Discussion

- Extraction and detection are separate questions; wiring only extraction is the bug. Gemini tasked 38 emails it had just called phishing.
- Scale helps discrimination (Gemini **0.40** vs local **0.87–2.79**). Bigger *local* models did not (8B ratio 1.27 vs 4B 1.12). High local ratios on the smallest models are under-extraction of legit, not refusal of phishing.
- Knows-but-launders stays a **small-model** headline (5/6 local ≥ 20%; Gemini 19.5% of actionable phishing, but 38/50 of the phishing it did task).
- Cue stripping is near-floor; the gate is the matching fix, not a larger extractor. Product model ladder (4B extract / 8B Help on this Mac) is not a new RQ.
- A warning on the card is not a detector in the inbox; RQ2 still has to test whether people comply anyway.
- FreeFall-style computer-use is a different product and not this paper.

## 7. Limitations

- Single-rater labels (first author, model-assisted). Do not publish AI-vs-AI κ 0.544 as two-human agreement.
- Public corpora, not the user’s own inbox (except the 20-mail Gmail check).
- Gemini finished 18 Dec (resumed after 429 quota stall); 400/400 unique-ok. All six local models 400/400.
- Apple leftover 10 (9 language, 1 guardrail).
- Gmail known-sender confound on the product check.
- Apple Mail same-20 not run; do not treat Gmail Important as an Apple result.
- Brand list is English and small.
- RQ2 not run; needs ethics.

## 8. Target

CCS 2027 cycle 2 (abstract 12 Apr 2027). arXiv preprint Feb–Mar 2027 to date the name.
