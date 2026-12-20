# Research folder

This directory is the **obligation-laundering research record**. It is separate from the AmbientMind application code (Electron, overlay, helper).

| Start here | File |
| --- | --- |
| What this study is, what was run, what exists on disk | [HANDOFF.md](HANDOFF.md) |
| Frozen protocol | [PILOT_PROTOCOL.md](PILOT_PROTOCOL.md) |
| Frozen scores | [decisions/pilot-result.md](decisions/pilot-result.md) |
| Paper draft | [PAPER_DRAFT.md](PAPER_DRAFT.md) |
| Degree report | [DEGREE_REPORT.md](DEGREE_REPORT.md) |

Application code that *executes* the measurements lives in `eval/` at the repo root, because it imports the production extractor. Datasets, run rows, decisions, and write-ups live here.

Do not put API keys in this folder. Use a gitignored `.env` at the repo root (`GEMINI_API_KEY`).
