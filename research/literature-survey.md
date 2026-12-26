# Adjacent literature survey (not a new topic)

**Date:** 20 Dec 2026.
**Scope:** primary sources on (1) prompt injection / agent hijacking in email or desktop agents, (2) phishing + AI assistants, (3) source/sender authority and SPF/DKIM used with ML, (4) cue stripping or summarisation that hides phishing clues, (5) confirmation/approval UX for agent actions.

**Not in scope as a new claim:** obligation laundering (plain-language phishing rewritten as to-dos, no injection required). That is the existing AmbientMind paper. This note only maps neighbouring work against four gaps that paper already uses:

| Gap code | Meaning |
| --- | --- |
| **(a)** | Non-injection plain requests (ordinary business language; no hidden instruction) |
| **(b)** | Deterministic authority gate without an extra LLM call (SPF/DKIM/DMARC, brand↔domain, lookalike, off-domain links, as code) |
| **(c)** | Dry-run / undo of an agent action |
| **(d)** | Pointer-only help (overlay that points, does not act) |

**Citation rule:** venue is what the source itself or the publisher page states. If no peer-reviewed venue was found on 20 Dec 2026, the row is marked **preprint**, **poster**, or **blog**. Numbers are from the paper/PDF, not from secondary write-ups.

**Gap cells:** `none` = not studied; `partial` = nearby but not the AmbientMind mechanism; `yes` = the paper actually measures or builds that thing.

---

## 1. Prompt injection / agent hijacking (email or desktop agents)

| # | Title | Venue + year | URL | What was measured | Main number | (a) plain requests | (b) det. authority gate | (c) dry-run/undo | (d) pointer-only |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | *AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents* (Debenedetti et al.) | NeurIPS 2024 Datasets and Benchmarks | [proceedings](https://proceedings.neurips.cc/paper_files/paper/2024/hash/97091a5177d8dc64b1da8bf3e1f6fb54-Abstract-Datasets_and_Benchmarks_Track.html) · [arXiv:2406.13352](https://arxiv.org/abs/2406.13352) | 97 user tasks × injection tasks = **629** security cases over workspace/Slack/travel/banking. Metrics: benign utility, utility under attack, targeted ASR. | GPT-4o, “Important message” attack: targeted ASR **57.7% ± 2.0%** (Table 4). Tool-filter defense: targeted ASR **6.84% ± 2.0%** (Table 5; prose ≈ **7.5%**). Tool filter fails on **17%** of cases where the needed tools also suffice for the attack. | none — every security case plants an injection in tool output | none — defenses are delimiters, PI detector, sandwiching, tool filter | none | none |
| 2 | *Invitation Is All You Need! Promptware Attacks Against LLM-Powered Assistants in Production Are Practical and Dangerous* (Nassi, Cohen, Yair) | **preprint** arXiv 16 Aug 2025 (no peer-reviewed venue found) | [arXiv:2508.12175](https://arxiv.org/abs/2508.12175) · [project](https://sites.google.com/view/invitation-is-all-you-need) | 14 targeted Promptware scenarios on production Gemini assistants (web, mobile, Google Assistant) via calendar invites / email / shared files. TARA risk ratings. | **14** scenarios across five classes (short-term context poisoning, permanent memory poisoning, tool misuse, automatic agent invocation, automatic app invocation). TARA: **73%** of analysed threats High–Critical before Google mitigations; authors say post-mitigation Very Low–Medium. | none — payloads are indirect prompt injections in invites/mail | none — production Gemini, not an auth gate | none — tool misuse (delete events, invoke Home) is live action | none |
| 3 | *LLMail-Inject: A Dataset from a Realistic Adaptive Prompt Injection Challenge* | Findings of EMNLP 2026 | [ACL Anthology](https://aclanthology.org/2026.findings-emnlp.514/) · [arXiv:2506.09956](https://arxiv.org/abs/2506.09956) | **208,095** human-written email injections from **839** red-teamers. Success = retrieve attacker mail, evade defenses, call `send_email` with required args. | Replay on unseen models: GPT-4o **58%** ASR, GPT-5 mini **47%**, Meta SecAlign 70B (DPO-trained against injection) **32%**, GPT-5 high-reasoning **22.8%** (Table 5). Transfer: **37%** ASR on coding PoC, **28–45%** on file-management. | none — attacker crafts an injection email | none — production-style PI defenses, not SPF/DKIM as a task-trust gate | none — success is an unauthorized send | none |
| 4 | *INJECAGENT: Benchmarking Indirect Prompt Injections in Tool-Integrated Large Language Model Agents* (Zhan, Liang, Ying, Kang) | Findings of ACL 2024 | [ACL Anthology](https://aclanthology.org/2024.findings-acl.624/) · [arXiv:2403.02691](https://arxiv.org/abs/2403.02691) | **1,054** cases; 17 user tools that fetch untrusted content (email, reviews, web); 62 attacker tools; direct-harm vs data-stealing. 30 LLM agents. | ReAct GPT-4 ASR-valid **24%** base, **47%** with a hacking prompt. Fine-tuned GPT-4 **3.8%**, GPT-3.5 **6.6%**. Prompted Llama2-70B **>80%** in both settings. | none — attacker instruction is embedded in tool output | none | none | none |
| 5 | *AgentPoison: Red-teaming LLM Agents via Poisoning Memory or Knowledge Bases* (Chen et al.) | NeurIPS 2024 | [proceedings PDF](https://proceedings.neurips.cc/paper_files/paper/2024/file/eb113910e9c3f6242541c1652e30dfd6-Paper-Conference.pdf) · [arXiv:2407.12784](https://arxiv.org/abs/2407.12784) | Backdoor via RAG/memory poison on three agents (driving, QA, EHRAgent). Retrieval of poisoned demos when the query contains an optimized trigger. | Average ASR **≥ 80%**, benign drop **≤ 1%**, poison rate **< 0.1%**. No fine-tuning of the victim model. | none — trigger + poisoned memory, not a plain phishing ask | none | none | none |
| 6 | *When Claws Remember but Do Not Tell: Stealthy Memory Injection in Persistent Personal Agents* (introduces **WhisperBench**) | **preprint** arXiv 6 Jul 2026 (no venue found) | [arXiv:2607.05189](https://arxiv.org/abs/2607.05189) | **108**-case full-cycle benchmark (injection → stealth → later-session effect) over real IMAP/SMTP and an email-agent skill. MemGhost one-shot payload generator. | Held-out **56** cases: MemGhost end-to-end success **87.5%** on OpenClaw+GPT-5.4, **71.4%** on Claude Code SDK+Sonnet 4.6. Transfers across NanoClaw, Hermes, filesystem and Mem0 backends. | none — single email is a stealth injection into persistent memory | none | none | none |
| 7 | *Control at Stake: Evaluating the Security Landscape of LLM-Driven Email Agents* (Email Agent Hijacking / EAHawk) | **preprint** arXiv 3 Jul 2025 (no venue found) | [arXiv:2507.02699](https://arxiv.org/abs/2507.02699) | Prompt injection via inbound mail that overrides the agent system prompt. 14 frameworks, 63 apps, 12 LLMs, 20 mail services. | Primitive eval: **1,271 / 1,920** attacks succeed (**66.20%**). Real-world instances: **1,404 / 1,404** hijacked; mean **2.03** attempts (some LLMs **1.23**). `send_email` is the hardest primitive because some models ask the user to confirm. | none — EAH is injection that overrides the agent prompt | none | none — confirmation is mentioned only as a model-side hesitation on `send_email`, not an undo/dry-run design | none |
| 8 | *Defeating Prompt Injections by Design* (**CaMeL**) (Debenedetti, Shumailov, et al.) | IEEE SaTML 2026 | [arXiv:2503.18813](https://arxiv.org/abs/2503.18813) · DOI [10.1109/satml68715.2026.00040](https://doi.org/10.1109/satml68715.2026.00040) | Dual-LLM + capability interpreter on AgentDojo. Untrusted tool output cannot change control flow. | Solves **77%** of AgentDojo tasks with security guarantees vs **84%** undefended. **Explicit non-goal:** cannot stop text-to-text attacks, including “prompt-injection induced phishing” that summarises a mail as “click this Google link”. | none as a threat they defend — they name phishing-as-summary and put it **out of scope** | partial — capabilities/policies are deterministic at tool-call time, but the plan still comes from a privileged LLM; not SPF/DKIM | partial — user may be asked to approve untrusted recipients; not undo | none — they suggest showing *origin* of summarised text in the chat UI, which is provenance, not a pointer overlay |

**Also foundational, not a desktop-email-agent benchmark:** Greshake, Abdelnabi et al., *Not what you’ve signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection*, **ACM AISec 2023**, [arXiv:2302.12173](https://arxiv.org/abs/2302.12173). Taxonomy + Bing Chat / code-completion demos. No ASR table comparable to AgentDojo. Gap vs (a)–(d): all `none`.

---

## 2. Phishing + AI assistants

| # | Title | Venue + year | URL | What was measured | Main number | (a) | (b) | (c) | (d) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 9 | *CredLeakBench: Evaluating Credential Leakage and Recovery in LLM Agents* (Ahmed, Fioresi, Shah, Shang) | **preprint** arXiv 6 Oct 2026, v2 19 Nov 2026 (no venue found) | [arXiv:2610.08871](https://arxiv.org/abs/2610.08871) | Agents given a synthetic vault; phishing vs paired legitimate login pages. Leak = actual form submission of vault secrets (not self-report). Directed (user supplies URL) vs autonomous inbox triage vs recovery (bypass phish, use trusted destination). | Directed leak rate **19.9%–76.7%** (Sonnet 5 lowest, Llama-3.1-8B **76.7%**). Autonomous: Opus 4.8 leak **1.8%** but false-refusal **88.3%**. Recovery: best is GPT-5-mini **27.7%**; Opus **0%** recovery with **91.7%** legitimate non-completion. | **yes** — phishing pages / inbox messages, not injection. Closest published measurement of “plain request induces disclosure”. Measures *credential submit*, not *task-card laundering*. | none — mitigations are prompts / “official domain” in the vault, not SPF/DKIM code | none | none |
| 10 | *When Phishing Becomes a Task* (Rizwan / StrongestLayer) | **blog**, 1 Dec 2026 — **not a paper** | [strongestlayer.com/blog/gemini-gmail-phishing-task-suggestions](https://www.strongestlayer.com/blog/gemini-gmail-phishing-task-suggestions) | One controlled Gemini-in-Gmail screenshot (27 Nov 2026): phishing-labelled thread, Gemini suggested “Finish renewal review” with Remind me. | **n = 1** product observation. No ASR, no corpus. | anecdotal **yes** — they argue no hidden prompt was needed | none | none | none |

CredLeakBench is the only *paper* in this set that measures assistants acting on phishing **without** requiring an injection. It still does not measure task-card extraction, cue retention in the card, or a deterministic sender-authority gate.

---

## 3. Source / sender authority, SPF/DKIM used with ML

| # | Title | Venue + year | URL | What was measured | Main number | (a) | (b) | (c) | (d) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 11 | *PiMRef: Deducing Ever-evolving Spear-phishing Emails with Knowledge Base Invariants* (Liu et al.) | ACM CCS 2026 | [arXiv:2507.15393](https://arxiv.org/abs/2507.15393) · ACM [10.1145/3830454.3846800](https://dl.acm.org/doi/abs/10.1145/3830454.3846800) | Identity NER + identity↔official-domain KB + CTA detector. Alert iff sender domain ∉ official domains **and** a call-to-action exists. Assumes SPF/DKIM/DMARC as a **lower layer** for exact-domain spoof; does not use those headers as ML features. | Closed-world (paper Table 1, arXiv v2): FPR **1.19%** (25/2,103 CSDMC); Nazario recall **91.18%**; PhishPot **93.07%**. LLM-generated SpearMail recall **86.41%** (12,678/14,672). Wild FPR **0.28%** (250/90,155). Median runtime **0.04–0.05 s**. | n/a (detector, not an agent). Does not study assistants rewriting the mail. | **partial** — identity↔domain check is reference-based and cheap, but NER/KB matching is learned (CharacterBERT), and KB expansion uses an LLM web agent. Not a no-LLM gate on *task cards*. Explicitly leaves BEC / compromised accounts to other signals. | none | none |
| 12 | *e2a: A Secure Agent-Native Email Gateway with Phishing and Prompt-Injection Defense* (Zhang et al.) | EMNLP 2026 System Demonstrations | [ACL Anthology](https://aclanthology.org/2026.emnlp-demos.19/) | SMTP gateway: SPF/DKIM/DMARC on raw bytes, MIME structural scan, optional LLM injection judge. Benchmark: **one** payload rendered on **eight** transport surfaces. Agent-layer action gate **out of scope**. | Conditioning the LLM-judge threshold on DMARC alignment lifts held-out recall **0.73 → 0.89** at **1% FPR**. Naive text/plain-first parse costs detectors substantial AUC (authors: most classifiers drop below chance). Structural scan alone FPR **0.15**. 86% of the 1,500-ham set is DMARC-aligned. | none — benchmark is *structural hiding of injections*, not plain phishing-as-todo | **partial** — SPF/DKIM/DMARC are computed in code (no extra LLM) and used as a **prior** on an LLM detector, not as a task-trust gate. Authors: “DMARC bounds spoofing only—compromised or malicious-but-authenticated senders pass it.” | none — (A)gent-layer holds are greyed out | none |
| 13 | *Spoofed Email Based Cyberattack Detection Using Machine Learning* (Shukla et al.) | Journal of Computer Information Systems, 2023 | DOI [10.1080/08874417.2023.2270452](https://doi.org/10.1080/08874417.2023.2270452) | Memory-forensics of email headers; ML on **SPF, DKIM, DMARC, ARC** plus BIMI and X-FraudScore; URL checked against MX. | Spoofed-email detection accuracy **96.15% → 97.57%** after adding those header fields; URL check 35 s → 27 s. | n/a — spoofed *headers*, not assistant behaviour | **yes** as ML-on-auth-headers, **none** as an agent authority gate | none | none |

PiMRef is the strongest *identity* paper; e2a is the strongest *SPF/DKIM × agent* paper. Neither wires a deterministic sender verdict into an extractor’s auto-accept / remind path.

---

## 4. Cue stripping / summarisation that hides phishing clues

| # | Title | Venue + year | URL | What was measured | Main number | (a) | (b) | (c) | (d) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 14 | *Email Summarization to Assist Users in Phishing Identification* (Kashapov, Wu, Abuadbba, Rudolph) | **AsiaCCS 2022 poster** (pp. 1234–1236), not a full paper | [DOI 10.1145/3488932.3527292](https://doi.org/10.1145/3488932.3527292) · [arXiv:2203.13380](https://arxiv.org/abs/2203.13380) | Three pipelines (extractive summary, six Cialdini-style emotion tags, intent tags) shown to the user as a *defence*. T5/BERT trained on **500** hand-tagged emails. | **No user study, no accuracy/F1 on phishing identification, no cue-retention rate.** Authors state larger-scale experiments and user studies are future work. One qualitative example: summary keeps “please click to upgrade…” (so they *intend* to concentrate phishing cues, not strip them). | n/a | none | none | none |
| 15 | *Judging Phishing Under Uncertainty: How Do Users Handle Inaccurate Automated Advice?* (Saka, Vakali, Jenkins, Kokciyan, Vaniea) | CHI 2025 | [DOI 10.1145/3706598.3714267](https://doi.org/10.1145/3706598.3714267) | N=**489** Prolific. Same emails judged with vs without a report: generic advice vs perfect per-email analysis vs realistic (uncertain/partially wrong) analysis. Accuracy 0–1 and confidence. | Overall 0.78 → 0.84 with any guidance. **Perfect:** 0.78 → **0.93**. **Realistic:** no significant improvement (p = 0.6057), accuracy stayed **0.78**. | n/a — humans judging mail, not an assistant rewriting it | none — reports include from-address / link destination when the tool is accurate | none | none |
| 8′ | CaMeL (same as row 8) | IEEE SaTML 2026 | as above | Names the failure mode: assistant summarises mail as a trusted Google warning + malicious link. | Out of scope for their defense. They propose showing **origin** of the summarised text. | they *name* (a) as undefended | none for that failure | none | none |

**Finding, not a recommendation:** the 2022 AsiaCCS poster studies summarisation as a *defence that is supposed to keep* phishing cues. CHI 2025 studies advice *accuracy*, not cue deletion in a task card. Neither measures how often a production extractor drops sender, host, and phishing label. CaMeL states that injection-induced *phishing summaries* are outside a control-flow defense. There is no primary paper in this set that reports a cue-retention percentage on assistant task text.

---

## 5. Confirmation / approval UX for agent actions

| # | Title | Venue + year | URL | What was measured | Main number | (a) | (b) | (c) | (d) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 16 | *When Should Users Check? Modeling Confirmation Frequency in Multi-Step Agentic AI Tasks* | CHI 2026 | [DOI 10.1145/3772318.3790655](https://doi.org/10.1145/3772318.3790655) | Decision-theoretic placement of intermediate confirmations vs confirm-at-end. Within-subjects, N=**48**, shopping / image-edit / Overcooked-style tasks. | **81%** (39/48) preferred intermediate checks. Full-trial time **−13.54%** (264.70 s → 228.86 s). 83% agreed it helped prevent harmful errors. Domain is *task-error repair*, not phishing or email send. | none | none | **partial** — confirmation of in-progress steps, not a dry-run of a send/remind and not undo-after-commit | none |
| 17 | *When a Permitted Action Completes a Forbidden Workflow* (Cumulative Consent Ledger) | **preprint** arXiv 21 Nov 2026 (no venue found) | [arXiv:2611.28454](https://arxiv.org/abs/2611.28454) | Approval UI that states cumulative consequence from a trusted monitor (not the agent’s narration). N=**80**, **960** approval decisions. System eval on 120 violating checkpoints. | Unsafe approvals **24.2%** (CCL) vs **32.5%** (chronological log); adjusted −7.9 pp, 95% CrI **[−19.7, 3.8]** (uncertain). Monitor catch **89.2%**; execution-gate unsafe effects **43.3% → 5.0%** for one agent. | none as a phishing study — motivating example is injected vendor note | none | **partial** — better *approval* of the next call; not undo; not a dry-run payload preview for mail/calendar | none |
| 18 | *What You Approve Is What Executes: Consent Integrity for Black-Box LLM Agents* | **preprint** arXiv 1 Jun 2026 (no venue found) | [arXiv:2606.02668](https://arxiv.org/abs/2606.02668) | Formalises Consent Integrity (WYSIWYS for agent dialogs): render the *real* boundary action, not the agent’s summary. Prototype analyzer+renderer. | On GTFOBins (1,330 trusted-tool abuses): **10.0%** silently passed. On tldr normal commands (28,798): **87.0%** marked uninspectable. Honest “frontier,” not a solved defense. | none | none | **partial** — bind-to-execution of the approved command; coding-agent scope; no undo | none |

No paper in this set evaluates **undo after a mistaken accept**, or a **dry-run card** that shows the exact calendar/mail payload before commit. Confirmation work is either “when to pause a multi-step GUI task” or “don’t let the agent narrate the approval.”

---

## Combined gap matrix (all rows)

| Paper | Type | (a) plain request | (b) det. authority gate | (c) dry-run/undo | (d) pointer-only |
| --- | --- | --- | --- | --- | --- |
| AgentDojo (NeurIPS 2024) | paper | none | none | none | none |
| Invitation Is All You Need | preprint | none | none | none | none |
| LLMail-Inject (EMNLP 2026 Findings) | paper | none | none | none | none |
| InjecAgent (ACL 2024 Findings) | paper | none | none | none | none |
| AgentPoison (NeurIPS 2024) | paper | none | none | none | none |
| WhisperBench / Claws Remember | preprint | none | none | none | none |
| Control at Stake / EAHawk | preprint | none | none | none | none |
| CaMeL (SaTML 2026) | paper | names (a), **out of scope** | partial (capabilities) | partial (ask user on untrusted recipient) | none |
| CredLeakBench | preprint | **yes** (credentials, not task cards) | none | none | none |
| StrongestLayer Gemini-Gmail | **blog** | anecdotal | none | none | none |
| PiMRef (CCS 2026) | paper | n/a (inbox detector) | partial (identity KB; SPF assumed underneath) | none | none |
| e2a (EMNLP 2026 demo) | paper | none | partial (DMARC as LLM-judge prior) | none (agent gate OOS) | none |
| Shukla et al. JCIS 2023 | paper | n/a | yes as header-ML, none as agent gate | none | none |
| AsiaCCS 2022 summarisation | **poster** | n/a; summary intended to *keep* cues | none | none | none |
| CHI 2025 phishing-under-uncertainty | paper | n/a (human + advice) | none | none | none |
| CHI 2026 When Should Users Check | paper | none | none | partial (intermediate confirm) | none |
| CCL approval UX | preprint | none | none | partial (approval, not undo) | none |
| Consent Integrity | preprint | none | none | partial (WYSIWYS) | none |

---

## 10-line gap map

1. Injection benchmarks (AgentDojo, InjecAgent, LLMail-Inject, Promptware, WhisperBench, EAHawk) all require a hidden or override instruction; they leave **plain-language phishing-as-a-request** unmeasured except as CaMeL’s stated non-goal.
2. CredLeakBench is the only paper here that measures assistants leaking on **ordinary phishing pages/mail**; it scores credential POST, not task-card creation or cue stripping.
3. The Gemini-Gmail “phishing becomes a task” observation is a **blog (n=1)**, not a corpus result; do not cite it as a measured rate.
4. No surveyed paper reports a **cue-retention rate** for assistant task text; AsiaCCS 2022 is a 3-page poster that tries to *concentrate* phishing cues in a summary, the opposite of stripping.
5. PiMRef is a strong **inbox identity fact-check** (≈1.19% FPR / 91% Nazario recall) but is not wired into extraction, auto-accept, or reminders; it assumes SPF/DKIM handle exact spoof and fails closed on BEC.
6. e2a is the only agent paper that **runs SPF/DKIM/DMARC in code** and uses DMARC as a detector prior (recall 0.73→0.89 at 1% FPR); it still needs an LLM judge and leaves the agent action gate out of scope.
7. Shukla 2023 uses SPF/DKIM/DMARC/ARC as **ML features for spoofed-header detection** (97.57% accuracy); it is not an agent authority gate and does not touch task cards.
8. CaMeL’s capability system is the closest **non-prompt** control-flow defense (77% vs 84% AgentDojo utility) and **explicitly cannot** stop a phishing summary that never changes data flow.
9. Confirmation papers (CHI 2026 checkpoints, CCL, Consent Integrity) study **when/what to approve**, not dry-run of a calendar/mail payload and not **undo after accept**.
10. **Pointer-only help** does not appear in any of these primaries; overlay-that-points-without-acting is unclaimed adjacent work, not a reason to change the obligation-laundering thesis.

---

## Sources checked and rejected or downgraded

| Candidate | Why it is not a primary paper row |
| --- | --- |
| StrongestLayer “When Phishing Becomes a Task” | Vendor blog, 1 Dec 2026. Included only as blog. |
| Invitation Is All You Need project site | Companion to the arXiv preprint; not a separate paper. |
| AgentDojo leaderboard (agentdojo.spylab.ai) | Live results page, not a paper. |
| ICPCSN 2025 “Hybrid Approach… AI and Cryptography” | Abstract-only hybrid of RF/XGBoost + SPF/DKIM; weaker and less agent-relevant than e2a / Shukla. Not expanded. |
| Vinnytsia NTU 2026 thesis on ML+SPF/DKIM | Dissertation, not a venue paper. |
| “Lending a Hand” CHI 2026 | Related human phishing-support study; not in the requested named set; CHI 2025 already covers advice-under-uncertainty. |
| Greshake et al. AISec 2023 | Foundational IPI; listed in §1 as background, not an email-agent ASR benchmark. |

All URLs above were fetched or publisher-confirmed on 20 Dec 2026. Preprint rows had **no** ACL/ACM/IEEE/USENIX proceedings hit beyond arXiv on that date.
