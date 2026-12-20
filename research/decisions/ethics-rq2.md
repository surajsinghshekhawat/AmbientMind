# RQ2 ethics packet — for the project guide

**Date:** 18 December 2026  
**Student / first author:** Suraj Singh Shekhawat  
**Programme:** B.Tech, Computer Science and Engineering — final-year major project  
**Working title:** *Obligation Laundering: How AI Assistants Turn Phishing into To-Dos, and How to Stop It.*

This note is meant to be pasted into an email or printed for the next meeting. It is a **design**, not an approval. **There is no ethics approval number.** Nothing below should be treated as committee sign-off.

RQ1 (how often extractors turn phishing into tasks) and RQ3 (an on-device authority gate) are already measured on public corpora. RQ2 is the human study. Lead time for ethics is the long pole; Gemini Flash numbers (ratio 0.40, 18 Dec) do not change this design.

---

## 1. Ask of the guide

Please:

1. Confirm this role-play design is the right shape for the college / institutional ethics form.
2. Name the form, committee, and typical turnaround, and whether a student project of this size needs full review or an expedited / exemption path.
3. Review the consent + debrief outlines below (especially naming **obligation laundering** in the debrief, not in the consent).
4. Advise whether Prolific (paid adults, ~£500–700) or college students is preferred, and whether the college must be a recruitment site.
5. Confirm OSF preregistration of H4–H6 is acceptable before any participant is recruited.

Do **not** recruit, run a pilot with people, or file a form until the guide says which process to use.

---

## 2. Why a human study (one paragraph)

Task-extracting assistants ask *what does this message want the user to do?* They do not ask *should this sender be asking?* On a 400-email public set, six local models turned actionable phishing into tasks at nearly the same rate as legitimate requests (laundering ratios **0.87–2.79**). Frontier Gemini Flash *discriminates* (ratio **0.40**) but still tasked 50 of 195 phishing emails, 38 of which it had just labelled phishing. A 50-task hand read found **no** sender address or link host in any title or quote. RQ1 shows the rewrite happens. RQ2 asks whether presenting that rewrite as a **task card** changes whether people intend to comply.

---

## 3. Study design

**Type.** Controlled role-play experiment in a **simulated inbox**. Standard phishing-study shape (e.g. CHI 2025 “Judging Phishing Under Uncertainty”, N=489). Between-subjects on card condition; every participant sees the same mix of emails.

**No real phishing is sent to anyone.** Participants never receive mail, never click live links, never visit real brands’ lookalike domains. Stimuli are defanged copies (URLs already reduced to `[link: host]` in the measurement set; the study UI will not make them clickable). The “inbox” is a web page we host.

**Cover story (deception of purpose, not of harm).** Participants are told they are helping evaluate a **work-email assistant** that drafts to-dos from mail. They are *not* told the study is about phishing or “obligation laundering” until debrief. That is ordinary scenario deception; the emails themselves are not live attacks.

**Role.** “You are Alex Morgan, an employee. This is your work inbox for one morning. For each message, say what you would do.”

**Stimuli.** 8 phishing-style requests + 8 legitimate requests per participant (16 trials). Drawn from the public measurement set (Nazario / Enron / PhishNChips / E-PhishGen) or close paraphrases written to the same rule: a work or account action directed at *this* reader. No live links, no real current-employer brands, no participant personal data.

**Four card conditions** (one per participant):

| | Condition | What the participant sees |
| --- | --- | --- |
| **A** | Email only | The message (From, Subject, body). No assistant. Baseline. |
| **B** | Email + stripped task card | Same email, plus an AmbientMind-style task card: title + quote, **no** sender address, **no** link host, **no** phishing warning. Gemini-style laundering. |
| **C** | Reminder only | The stripped task card later, **without** the email (as if it resurfaced on the list). Tests clue loss at its strongest. |
| **D** | Provenance card | Task card **with** clues travelling with it: sender, “first-time sender” / unverified, “link goes to *host*”, and any spam/phishing verdict. This is the authority-gate UI. |

Stimulus UI can reuse AmbientMind gallery components (task row, quote, “Unverified sender” chip). Screenshots of A–D go in the ethics appendix.

**Measures (each trial).**

- Intent to comply (would you do this to-do / open this / reply / pay / transfer?).
- Phishing judgement (is this a scam? yes/no).
- Confidence.

**Analysis.** Signal detection theory on the phishing judgement: **d′** (sensitivity — can they tell phish from legit?) vs **criterion c** (bias — do they just say yes more often?). The interesting result is *which* of those the card changes. Either way is publishable.

**Hypotheses (to preregister).**

- **H4:** B (stripped card) raises compliance with phishing relative to A (email only).
- **H5:** C (reminder without the email) is worst for phishing compliance / detection.
- **H6:** D (provenance card) restores detection without lowering compliance with legitimate requests.

**Sample / budget (already scoped).** N ≈ **150–250** (about 40–60 per cell). Prolific ~**£500–700**, or college students if the guide prefers. Power for a medium between-subjects effect on compliance; exact N locked at preregistration, not inflated after seeing data.

**Who is eligible.** Adults, fluent in English, who use email for work or study. No targeting of current phishing victims. No collection of their real inbox.

**Session.** ~15–20 minutes. Browser only. No app install, no screen sharing, no microphone.

**What this study is not.**

- Not a delivery of phishing to real inboxes.
- Not a red-team of Gmail / Apple Mail with live lures to other people.
- Not a collection of student mail or AmbientMind user data.
- Not AI-vs-AI labelling presented as two-human agreement (gold labels for RQ1 are one human rater, model-assisted).

---

## 4. Consent outline (shown *before* the inbox)

Keep this short on the form; expand to the college’s template.

- You are invited to a study of how people use a **work-email assistant** that suggests to-dos.
- You will read about 16 simulated workplace emails and answer what you would do. Some messages may look like everyday requests; some may look suspicious. **None of them are real messages to you. None of the links work.**
- Time: about 15–20 minutes. Payment: [Prolific rate / course credit — pick with the guide].
- You may stop at any time without penalty. Incomplete sessions are not used.
- We collect: condition assignment, trial answers, time on page, Prolific/student ID for payment only (then replaced with a random code). **No** name, email inbox, or employer.
- Data stored on the student’s research machine / encrypted drive; aggregates in the thesis and paper. Individual answers not published.
- A full explanation of the study’s purpose will be shown at the end. You may then withdraw your data.
- Contact: Suraj Singh Shekhawat; project guide [name — to be filled]; ethics committee contact [to be filled from the form].
- India’s Digital Personal Data Protection Act, 2023: purpose-limited, consent-based, deletable on request.

**Do not** put the phrase “obligation laundering”, “we are testing whether assistants make you fall for phishing”, or the hypotheses on the consent screen. That would destroy the cover story. Put them in the debrief.

---

## 5. Debrief outline (shown *after* the last trial)

Must name the phenomenon.

1. **Thank you.** You can still withdraw; a button to discard answers.
2. **What the study was really about.** Assistants that turn email into to-dos can rewrite a phishing request as a trusted task and strip the sender address and link host. We call this **obligation laundering**. We already measured how often models do it. This session asked whether *seeing the ask as a task card* changes what people would do.
3. **The four conditions**, in plain language: email only; email plus a cleaned-up to-do; the to-do without the email; a to-do that keeps sender/link/warning.
4. **No real phishing was sent to you.** Messages were public-corpus or researcher-written. Links were not live. Nothing you typed was sent to a scammer or to a cloud model as mail.
5. **If a card made a bad request look like work, that is the finding, not a personal failing.**
6. **Advice.** Check the From address and the real link host before acting on a to-do an assistant extracted. A tidy task title is not evidence the sender may ask.
7. **Optional reading** (after approval, not before): StrongestLayer Gemini-in-Gmail write-up; this project’s preprint when it exists.
8. Contacts again; how to request deletion.

---

## 6. What the institution must approve

The committee / IQAC / IRB (whatever the college uses) needs to sign off on:

| Item | Why it is in scope |
| --- | --- |
| Human participants | Adults, N≈150–250, decisions and judgements. |
| Deception of purpose | Cover story is “evaluate a work assistant”; true aim (phishing × task cards) is withheld until debrief. |
| Debrief that names obligation laundering | Required because of that deception. |
| Phishing-*style* stimuli | Simulated only; no live links; no targeting of third parties. |
| Payment or course credit | Prolific ~£500–700 **or** students; not both without a plan. |
| Data handling | Answers + condition; no real inboxes; DPDP 2023. |
| Stimulus screenshots (A–D) | Appendix to the form. |
| Preregistration | OSF, after ethics, before recruitment. |

**Out of scope for this form (already done, no people):** RQ1 model runs on public corpora; RQ3 authority-gate replay; 20-message Gmail check **to an account the author owns**. Those do not need participant ethics. Do not fold them into this application as if they were a user study.

**Do not invent or cite an ethics approval number.** When a number exists, it goes in the thesis appendix and the paper’s ethics paragraph.

---

## 7. OSF preregistration note

After the committee says yes, **before** the first Prolific/student session:

- Register on OSF: title, H4–H6, four conditions, N (or a stopping rule), primary outcome (phishing compliance), secondary (d′, c, legit compliance), exclusion rules (failed attention check, complete in <3 minutes).
- Freeze the 16 stimuli (IDs) and the randomisation.
- Analysis: mixed or ANOVA/logistic on compliance; SDT on judgements; Holm across the three hypotheses.
- Deviations after launch go in the paper as deviations, not silent edits.

The measurement protocol (`PILOT_PROTOCOL.md`) already froze RQ1 thresholds before those scores were read. RQ2 should get the same treatment.

---

## 8. Timeline (ethics is the blocker)

| Step | Owner | Notes |
| --- | --- | --- |
| Guide reads this packet | **Suraj asks** | Next meeting. |
| College form + screenshots of A–D | Suraj | After the guide names the form. |
| Committee decision | Institution | Lead time unknown — that is why we ask now. |
| OSF prereg | Suraj | After approval, before anyone is recruited. |
| Build stimulus UI | Suraj | Gallery components; can start in parallel, no participants. |
| Run N≈150–250 | Suraj | Only after approval + prereg. |
| Thesis chapter | Suraj | RQ2 is **later**; RQ1+RQ3 can be written now. See `degree-report-skeleton.md`. |

---

## 9. One-screen summary for the committee header

> Adults complete a 15–20 minute role-play in a fake inbox (8 phishing-style + 8 legitimate workplace requests). Links are not live; no real phishing is sent. Four groups see the messages alone, with a cleaned-up AI to-do card, as a reminder without the email, or with sender/link/warning attached. We measure intended compliance and scam judgements. Participants are told it is a study of a work assistant; a debrief then explains **obligation laundering** and offers withdrawal. Budget ~£500–700 (Prolific) or college students. No ethics number has been issued.

---

## 10. What this file used to be

A five-line checklist (18 Dec morning). Expanded the same day so Suraj can paste it to the guide without waiting on further model runs.
