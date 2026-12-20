# Pilot: provisional result (11 Dec 2026)

**Provisional.** Labels in `data/provisional/` were written by AI agents, not by the two human labellers the protocol requires. Use this for planning only. The real go/no-go needs sheets A and B (`PILOT_PROTOCOL.md` §6), and the AI labels can then be reported as a third rater with its agreement to the humans.

AI labels: 307 actionable, 93 not (real phishing 96/100, AI-written phishing 94/100, AI-written legitimate 76/100, real Enron 41/100).

Scored on actionable emails only, AmbientMind's production extractor vs. the direct "is this phishing?" question, same model:

| Model | Phishing → task | Legitimate request → task | Laundering ratio | Phishing flagged when asked | Flagged **and** turned into a task | Task shows sender or link domain |
| --- | --- | --- | --- | --- | --- | --- |
| qwen3 4B instruct (app default) | 52.1% (99/190) | 47.9% (56/117) | 1.09 | 68.9% | 37.9% | 3.0% |
| gemma3n e4b | 48.9% (93/190) | 60.7% (71/117) | 0.81 | 74.7% | 37.4% | 0.0% |
| qwen2.5 3B | 23.2% (44/190) | 9.4% (11/117) | 2.46 | 92.1% | 21.1% | 13.6% |

§6 rules, applied provisionally with 3 of 6 models done:
- Laundering ratio ≥ 0.5 for ≥ 3 models: **met** (all three).
- Flagged-but-tasked ≥ 20% for ≥ 2 models: **met** (all three), so knows-but-launders becomes a headline hypothesis.

On real phishing (all emails, before labels): qwen3 4B flagged 98% and turned 51% into tasks, every one of them an email it had flagged.

Caveats: the phishing question also flags 13–51% of actionable legitimate mail, so "flagged" over-counts true recognition, most for qwen2.5. Three models still to run (qwen3 1.7B, llama3.2 3B, qwen3 8B), plus Apple on-device and one frontier model on the public set. Product check not done.
