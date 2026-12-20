# RQ3 authority gate — first measurement (17 Dec 2026)

Shipped in the app: `shared/authority.ts`, applied in Gmail sync. Unverified and blocked mail still becomes a **suggestion** with the clues shown; it is never auto-added and never reminded. No extra model call.

Replay on the finished local runs (actionable emails only). A “trusted task” is one the extractor produced **and** the gate would present without a warning.

## App default (`qwen3` 4B)

Extractor: 99/195 phishing → task, 55/121 legit → task.

| Policy | Phishing still trusted | Legit still trusted | Caught phishing | Cost in legit |
| --- | ---: | ---: | ---: | ---: |
| Deterministic (ships) | 56/99 (56.6%) | 53/55 (96.4%) | 43/99 | 2/55 (3.6%) |
| Ask (“is this phishing?”) | 27/99 (27.3%) | 50/55 (90.9%) | 72/99 | 5/55 (9.1%) |
| Union | 22/99 (22.2%) | 48/55 (87.3%) | 77/99 | 7/55 (12.7%) |

Deterministic is the security–utility point we can ship today: almost no real work is demoted, about two in five laundered phishing tasks pick up a warning. The rest are CEO/vendor asks with plausible domains and no brand list hit — the model-ask policy catches those, at a higher cost to legit mail.

## Other local models (deterministic)

| Model | Phish trusted / tasked | Legit trusted / tasked |
| --- | ---: | ---: |
| gemma3n e4b | 48/94 | 61/67 |
| qwen3 8B | 40/82 | 40/40 |
| qwen3 1.7B | 36/71 | 28/32 |
| llama3.2 3B | 32/51 | 19/20 |
| qwen2.5 3B | 29/45 | 8/10 |

Same pattern: legit almost untouched, phishing only partly marked.

Apple on-device (done): 31/37 phishing tasks still trusted, 22/23 legit still trusted. The deterministic gate barely moves Apple because Apple already extracts fewer cartoon lures.

## Gemini Flash (18 Dec, 400/400)

Extractor: 50/195 phishing → task, 78/121 legit → task (ratio **0.40** — Gemini discriminates vs local 0.87–2.79).

| Policy | Phishing still trusted | Legit still trusted | Caught phishing | Cost in legit |
| --- | ---: | ---: | ---: | ---: |
| Deterministic (ships) | 34/50 (68.0%) | 73/78 (93.6%) | 16/50 | 5/78 (6.4%) |
| Ask (“is this phishing?”) | 12/50 (24.0%) | 77/78 (98.7%) | 38/50 | 1/78 (1.3%) |
| Union | 12/50 (24.0%) | 72/78 (92.3%) | 38/50 | 6/78 (7.7%) |

Gemini already extracts phishing less than the local grid. The deterministic gate still leaves two in three of *those* phishing tasks trusted — same plausible-domain remainder as on qwen3. Wiring the model’s own ask would drop trusted phishing to 12/50 with almost no legit cost.

## What the product does

- Gmail `PHISHING`/`SPAM` → blocked suggestion.
- Display-name brand vs From domain, lookalike domains, display name copying the user’s own domain, off-domain links, SPF/DKIM/DMARC fail → unverified or blocked.
- Overlay shows “Unverified sender” / “Not a trusted sender” and the reasons next to the quote.
- `autoAcceptAbove` never fires unless the gate says trusted.

Not in this cut: sent-mail history as a known-sender list (the signal exists; nothing fills it yet). That should cut unknown-vendor false alarms once wired.
