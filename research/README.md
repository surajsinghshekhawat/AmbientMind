# Research folder

This directory is the **obligation-laundering research record**. It is separate from the AmbientMind application code (Electron, overlay, helper).

| Start here | File |
| --- | --- |
| What this study is, what was run, what exists on disk | [HANDOFF.md](HANDOFF.md) |
| Frozen protocol | [PILOT_PROTOCOL.md](PILOT_PROTOCOL.md) |
| Frozen scores | [decisions/pilot-result.md](decisions/pilot-result.md) |
| Fresh topics, not phishing (20 Dec 2026, 54 sources) | [decisions/fresh-topics.md](decisions/fresh-topics.md) |
| Energy first result (keep-alive ~0.7 W, freshness Pareto) | [decisions/energy-result.md](decisions/energy-result.md) |
| Energy experiment plan | [decisions/energy-experiment.md](decisions/energy-experiment.md) |
| Lost-marks first result (production 2/38 → **18/38** after RQ4 fix) | [decisions/lost-marks-result.md](decisions/lost-marks-result.md) |
| Lost-marks experiment plan | [decisions/lost-marks-plan.md](decisions/lost-marks-plan.md) |
| Topic search (20 Dec 2026, ≥20 papers) | [decisions/topic-search.md](decisions/topic-search.md) |
| Adjacent literature tables (injection, authority, confirm) | [literature-survey.md](literature-survey.md) |
| Paper draft | [PAPER_DRAFT.md](PAPER_DRAFT.md) |
| Degree report | [DEGREE_REPORT.md](DEGREE_REPORT.md) |
| Computer-use curation (NOCA / Opensky / Freefall → AmbientMind Drive) | [decisions/computer-use-plan.md](decisions/computer-use-plan.md) |
| Computer-use source survey (NOCA / Opensky / Freefall, cited) | [decisions/computer-use-survey.md](decisions/computer-use-survey.md) |
| Companion + Drive plan (Mac/Windows, local memory, student/teacher) | [decisions/companion-drive-plan.md](decisions/companion-drive-plan.md) |

Application code that *executes* the measurements lives in `eval/` at the repo root, because it imports the production extractor. Datasets, run rows, decisions, and write-ups live here.

Do not put API keys in this folder. Use a gitignored `.env` at the repo root (`GEMINI_API_KEY`).
