# Rank 1 experiment plan — The cost of being ambient

**Date:** 21 December 2026  
**Machine:** MacBook Pro M5 Pro, 24 GB, Darwin 25. Battery unless noted. Swap already ~11–14 GB.  
**SUT:** AmbientMind extractor `electron/services/extract.ts` through project Ollama `:11435`, `qwen3:4b-instruct-2507-q4_K_M` unless a cell names another tag.  
**Power:** `AppleSmartBattery.PowerTelemetryData.SystemLoad` (mW), sudo-free. `AccumulatedSystemEnergyConsumed` does not move on this machine; do not use it.  
**Mailbox:** Enron inbox candidates, **2001-10-26**, 32 emails, 20.4 h span (`research/corpus/raw/enron/hf-inbox-candidates.jsonl`).

This is the plan for finishing a paper-shaped first result, not the 108-cell grid in `fresh-topics.md`. That grid is a later campaign. This pass answers the three RQs with the cells that can actually change the claim.

## 1. Claim we are testing

An always-on local extractor on Apple silicon does **not** pay NVIDIA-style idle watts for a resident model. Daily energy is then almost entirely (a) whatever keep-alive actually costs, plus (b) joules per extract, plus (c) any **clock tail** after an extract. If (a) and (c) are near zero, **batching cannot save energy**; it only costs freshness. If (c) is large and paid per wake-up, batching saves tails, like TailEnder on radios.

## 2. Research questions and what would settle them

| RQ | Question | Settled by | Not settled by |
| --- | --- | --- | --- |
| RQ1 | Immediate vs batch-N vs end-of-day: J/day vs freshness on a real day | Freshness from real timestamps (already computed). J/day reconstructed as `idle_delta_W × 86400 + extract_J + tail_J`, not a compressed 20 h live replay | Live 20 h run; Poisson arrivals |
| RQ2 | Keep-alive idle watts, cold-load RSS, swap with 4B vs 4B+8B | ABBA idle resident vs unloaded (mid-window watts). RSS/swap while both models resident | Per-token energy by size (already published) |
| RQ3 | Where a batch saves energy: fewer wake-ups, shared prefill, or nothing | Equal-window **clock-tail** cells: 0 / 1 / 8 / 32 extracts then sit. Compare post-extract watts to idle | 8-email burst with 1.5 s gaps from run 1 |

## 3. What already exists (cite / do not cite)

| Run | Cite? | Why |
| --- | --- | --- |
| 1 (`20261220T181431Z`) | No | Unequal windows, RSS parser broken, Ollama died in idle |
| 2 (equal 180 s) | Freshness only | Background drifted 12→37→10 W. Watts not comparable across legs |
| 3 (ABBA 90 s) | Tentative RQ2 | Quiet mid-windows: resident 7.87 W vs unloaded 7.17 W (**~0.7 W**). Spikes of 20–27 W are other load |
| 4 (32-email day + burst) | Freshness yes; J/email noisy | Immediate 0.8 s vs batch-15 min mean 6.3 min. Burst ~35 J/email on a 37–88 W machine. Idle after burst stayed 88 W for 30 s — **untested tail** |

Do **not** start a 20 h live replay. Time-compressing idle invalidates keep-alive and joules; reconstruct instead.

## 4. Out of scope this pass

- 6 policies × 3 keep-alive × 3 models × 2 load conditions (108 cells)
- USB-C inline meter, IOReport per-rail, `powermetrics` (sudo)
- Display-off / student-load app fixture
- TailEnder deadline-aware scheduler (design only: flush if event has a due time inside the batch horizon)
- Rank 2 (lost marks)
- Private mail, Gemini, Freefall

## 5. Cells to run (this pass)

Equal observation windows. Sample every **250 ms**. `keep_alive=5m` unless unloading. Corpus for extracts: `--day 2001-10-26` on the Enron inbox file. Pad with `--seconds` so extract + tail share one window.

### Block A — Clock tail (RQ3) ~10 min

All on the same 4B model, already warm after A0.

| ID | Command shape | Window | What we read |
| --- | --- | --- | --- |
| A0 | idle, keep-alive 5m | 120 s | Baseline watts, RSS ~3 GB |
| A1 | batch `--limit 1 --batch-ms 0` | 120 s | 1 extract then sit. Tail = watts after last extract |
| A2 | batch `--limit 8 --batch-ms 0` | 120 s | 8 extracts (~8 s) then sit |
| A3 | batch `--limit 50 --batch-ms 0` (32 emails) | 150 s | 32 extracts (~31 s) then sit |

**Phase split** (analysis, not extra runs):

- `extract`: sample timestamp inside `[startedAt, startedAt+extractMs]`
- `tail15`: 0–15 s after the last extract end
- `tail60`: 15–60 s after last extract end
- `rest`: after that, still inside the window

**Decision rule**

- If `tail15` and `tail60` match A0 within ~1 W → **no tail**. Batching saves nothing on energy. Headline is freshness-only.
- If `tail15` is high and `tail60` has returned to A0 → tail lasts <15 s. Immediate on 32 emails pays ~32 tails; one batch pays 1. Savings ≈ `31 × joules(tail of A1)`.
- If A3 `tail15` is **not** 32× A1 `tail15` → tails **coalesce** (one clock-up). That is the TailEnder analogue.

### Block B — Keep-alive idle, longer ABBA (RQ2) ~12 min

| ID | Keep-alive | Window |
| --- | --- | --- |
| B1 | 5m (resident) | 180 s |
| B2 | 0 (unload) | 180 s |
| B3 | 5m | 180 s |
| B4 | 0 | 180 s |

Report **mid-window** mean watts (drop first 20 s and last 5 s) so load/unload transients and end spikes do not dominate. RSS must show ~3 GB vs ~30 MB or the cell is invalid.

### Block C — Co-residency (RQ2) ~2 min

Ping 4B `keep_alive=5m`, sample 20 s. Ping 8B `keep_alive=5m` without unloading 4B, sample 20 s. Record RSS sum and swap. Unload both.

**Decision rule:** if 4B+8B drives swap up vs 4B alone on this 24 GB / already-swapping machine, co-residency is a memory result even if watts do not move.

### Block D — Reconstruct, no extra hardware

Using A0 mid-window vs B mid-window idle delta, A1/A3 extract+tail joules, and the existing freshness table:

```
J/day_immediate = idle_delta_W × 86400 + 32 × (J_extract + J_tail_oneshot)
J/day_batch15   = idle_delta_W × 86400 + 32 × J_extract + N_flushes × J_tail_batch
```

`N_flushes` for 15-minute clock batch on this day is the number of occupied 15-minute buckets (from the freshness rows). Freshness numbers stay as in run 4 (recompute only if extractMs changes a lot; it will not).

## 6. Analysis

`eval/energyAnalyze.ts` reads `*.json` + `*.samples.jsonl` and prints phase watts/joules. Do not eyeball means of whole files (run 2 failure mode).

Reporting checklist (Ul Haq): gross watts, idle-subtracted joules, power source (AC/battery), sample interval, model tag, RSS, swap, what we dropped (end spikes, first 20 s of ABBA).

## 7. Outputs

- Raw: `.local/research/runs/energy/<stamp>-A0.json` … `-C.json` and `.samples.jsonl`
- Tables: `.local/research/runs/energy/RESULTS.md` (numbers + caveats, no paper conclusions faked)
- Plan (this file) stays in `research/decisions/`

## 8. Order of work

1. Write this plan.
2. Add `energyAnalyze.ts` + tests.
3. `./dev ollama start`.
4. Block A, then B, then C, without waiting for AC. Record `ExternalConnected`.
5. Run analysis, write RESULTS.md, update NOTES.md.
6. If a cell is invalid (RSS did not load/unload, or SystemLoad pegged by other work the whole time), rerun that cell once. Do not rerun forever.

## 9. Time budget

~25 minutes of measurement + analysis. 1.7B vs 8B extract comparison is **only if** A–C finish clean; it is calibration, not the headline.

## 10. Execution

Ran 21 Dec 2026, stamp `20261221T065132Z`, battery, ~21 min wall. 1.7B/8B extract skipped (SystemLoad too coarse). Write-up: `.local/research/runs/energy/RESULTS.md`.
