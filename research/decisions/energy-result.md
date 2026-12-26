# The cost of being ambient — first result

**Date:** 22 December 2026  
**Machine:** MacBook Pro, M5 Pro, 24 GB unified memory, Darwin 25.  
**Extractor:** AmbientMind production path `electron/services/extract.ts` via project Ollama `:11435`.  
**Default model:** `qwen3:4b-instruct-2507-q4_K_M`. Also measured `qwen3:1.7b` and `qwen3:8b`.  
**Mailbox:** Enron inbox candidates (`research/corpus/raw/enron/hf-inbox-candidates.jsonl`), days **2001-10-26** (32 emails, 20.4 h) and **2001-10-25** (28 emails). No private mail.  
**Plan:** `research/decisions/energy-experiment.md`. Raw JSON: `.local/research/runs/energy/`. Harness: `eval/energyReplay.ts`, `eval/energySample.ts`, `eval/energyFreshness.ts`, `eval/energyAnalyze.ts`, `eval/energyCoresident.ts`.

This note records measurements. It does not claim a venue-ready paper. Cells listed as invalid in §6 are not used below.

## 1. Claim

An always-on local extractor on Apple silicon does **not** pay NVIDIA-style idle watts to keep a model resident. Daily energy is then almost entirely keep-alive idle plus a small extract term. On a **sparse real mailbox**, 15-minute batching barely merges work, so it cannot save energy; it only delays the task card. Immediate vs batch is a **freshness** choice, not an energy choice.

## 2. Related work (what exists, what this adds)

| Work | Measures | Does not measure |
| --- | --- | --- |
| CoolFill (arXiv 2612.28004, 17 Dec 2026) | Foreground TTFT vs background delivery under thermal throttling, M4 Air 24 GB | Daily energy, swap, email arrivals |
| WattMate blog; Ollama PR #19788 | Idle loaded llama3.1:8b on M1 within 0.02 W of control; NVIDIA A10 58.1 W vs 16 W unloaded | Memory pressure; event traces; freshness |
| Ul Haq, Zenodo 24482746 | How 33 on-device LLM energy studies treat idle; one laptop idle was 11.23 / 14.00 W (~80%) | A background assistant workload |
| Agent.xpu (arXiv 2506.24045) | Proactive vs reactive energy on Intel Core Ultra; synthetic Poisson 1–30 req/min | Unified memory; keep-alive; batch interval; J/day |
| TailEnder (IMC 2009) | Batching delay-tolerant **radio** transfers, including email | Inference |
| MELTing point (MobiCom 2024); GreenBench (arXiv 2608.28667) | Per-token / one-shot energy | Arrivals; keep-alive; freshness |
| Liu et al. (arXiv 2605.30152) | Trigger-model ms/event on an M3 Pro | Joules |
| Jagarin (arXiv 2603.05069) | Phone duty-agent hibernation | “We report no battery measurements” |
| Rewind teardown | ~20% CPU continuously on M1 Pro | Peer-reviewed energy of an always-on assistant |

**Gap:** J/day against event-to-card freshness for a background LLM on a laptop, with real arrival times, keep-alive, and memory pressure.

This study confirms the WattMate direction on an **M5 Pro** (~0.7 W, not 0.02 W and not 40 W), adds a **freshness Pareto on Enron timestamps**, and shows that **batching does not merge** a sparse inbox. CoolFill remains the neighbour for thermals/TTFT; this is energy and staleness.

## 3. Method

**Power (sudo-free).** `ioreg` `AppleSmartBattery.PowerTelemetryData`. Snapshot `SystemLoad` (mW) often **freezes 10–60 s**, so it is not used for oneshot joules or tail duration. On AC, SMC accumulators tick about every 18 s. Cite **`ΔAccumulatedSystemLoad / ΔSystemLoadAccumulatorCount`** as mean milliwatts (Ul Haq: say how idle is handled). InstantAmperage is 0 on this AC adapter; do not use it. `AccumulatedSystemEnergyConsumed` did not move on battery.

**Idle subtraction.** J/day = `idle_delta_W × 86400 + extract joules`. `idle_delta_W` is resident minus unloaded, same window length, **RSS proof** that the model actually loaded (~3 GB) or unloaded (~30 MB). Discard legs where the floor jumps or RSS does not match the policy.

**ABBA.** Resident / unload / resident / unload so order is not confounded with drift. Drop start-of-window transients when quoting snapshot means; prefer accumulator mean over the whole 3–5 min leg.

**Freshness.** Clock-aligned tumbling windows from UTC midnight of that day. Immediate freshness = extract time (~777 ms). No 20-hour live replay: compressing idle would invalidate keep-alive joules.

**Memory.** `ps -axo rss,args` (Darwin `comm` is 16 chars and drops “ollama” from a long path). Swap from `sysctl vm.swapusage`.

## 4. Results

### 4.1 Keep-alive idle (RQ2)

Quiet AC, 5 min legs, stamp `20261221T083424Z`. Discard D1 (started at 55 W).

| Cell | Policy | Accumulator W | RSS mid |
| --- | --- | --- | --- |
| D3 | 4B `keep_alive=5m` | 19.02 | 2.94 GB |
| D4 | unload | 18.29 | 29 MB |

**D3 − D4 = 0.73 W.** Quiet battery the night before: 7.87 − 7.17 = **0.7 W**. Third pair §9: **+0.62 W**. Mean **0.68 W** (range 0.62–0.73). 8B on a noisy 55 W floor (`20261221T102925Z`): **+0.44 W**, RSS 5.08 GB → 15 MB.

Cite **~0.7 W** (0.62–0.73) for a resident 4B on this M5 Pro until a USB-C meter says otherwise. That is **not** NVIDIA P0 (~40 W extra). It is larger than WattMate’s 0.02 W on M1, but the same *sign*: unified memory idle is cheap.

**J/day from keep-alive:** 0.68 × 86400 ≈ **59 kJ ≈ 16.3 Wh** (range 15–18 Wh). On a ~100 Wh battery, residency is ~16% of capacity *if* the alternative is sitting at the unloaded floor.

RSS by size: 1.7B **1.7 GB**, 4B **2.9 GB**, 8B **5.1 GB**, unloaded **~15–30 MB**. Idle watts do not track size when the pair is valid. 1.7B watts on the noisy afternoon run are **invalid** (floor 38 → 48 W); unload was still proven.

### 4.2 Freshness vs policy (RQ1)

Extract 777 ms. Two public days.

| Policy | 26 Oct (32 mail) mean | 25 Oct (28 mail) mean | Occupied 15-min buckets |
| --- | --- | --- | --- |
| Immediate | **0.8 s** | **0.8 s** | 32 / 28 wakes |
| Batch 5 min | 2.4 min | 2.9 min | 30 / — |
| Batch 15 min | **6.3 min** | **7.9 min** | **25 / 24** |
| Batch 30 min | 14.7 min | 15.9 min | — |
| Batch 60 min | 29 min | 30 min | — |
| End of day | 8.0 h | 6.3 h | 1 flush |

Merge ratio at 15 min: **1.28×** and **1.17×**. The inbox is sparse. A 15-minute batch is almost one extract per flush. Batching delays the card; it does not stack work.

### 4.3 Extracts and tails (RQ3)

- One email: SystemLoad does not rise above idle. Isolated inference is lost in this counter.
- Eight emails back-to-back: ~31 W while running, reported load ~19 W by +15 s.
- Thirty-two emails as one pile: ~40–70 W while running (~25 s of extract). Afterward the snapshot can freeze (do **not** cite “60 s at 57 W” as physics). Load returns to idle.
- AC accumulator mill, 32-mail pile vs 90 s idle (`20261221T102925Z`): **+1.80 kJ** (**56 J/email**), including pad. That is ~3% of 63 kJ keep-alive.

Tails **coalesce**: a mega-batch is a different regime from 32 isolated mails. Immediate on this mailbox is 32× oneshot, not 1× pile. End-of-day is the policy that would pay the pile.

### 4.4 Co-residency (RQ2)

4B then 8B without unloading 4B: RSS **3.21 → 6.13 GB** (+2.92 GB), swap **+0.77 GB**. Both fit. The laptop was already swapping (~11–16 GB used). Watts during that cell are not an energy result. Memory is: extractor + chat model is a 3 GB → 6 GB step on 24 GB.

### 4.5 Reconstruction (RQ1)

`J/day ≈ 17.6 Wh keep-alive + ~1 kJ extracts` for immediate or batch-15 on these days. They share energy and split on freshness (0.8 s vs 6–8 min). End-of-day shares little with them: hours of staleness plus one visible burst.

## 5. What this means for AmbientMind

Default policy for a sparse inbox: **immediate extract, `keep_alive` on**, accept ~18 Wh/day if the machine would otherwise sit unloaded. Do not batch “to save battery” unless the mailbox is dense enough that N-minute windows actually merge, or the user prefers stale cards. Unloading between mails saves ~0.7 W and pays cold-load RSS churn; on this machine swap is already high, so keeping 4B resident is the cheaper *operational* choice even before joules.

Co-resident 8B chat is a memory decision (another ~3 GB), not an idle-watt decision.

## 6. Invalid (do not cite)

Unequal-window first run; whole-file watts while the floor drifted; RSS=0 from Darwin `comm` truncation; B1 after a 32-mail pile; B4 32 W spike with RSS already 39 MB; D1 started at 55 W; 1.7B ΔW = −10 W on a jumping floor; A3 60 s plateau as tail duration; `AccumulatedSystemEnergyConsumed` on battery.

## 7. Limits

- One laptop, one OS build, sudo-free SMC only. No USB-C meter.
- SystemLoad cannot resolve a single extract.
- Two Enron days, both sparse. A dense modern inbox could make 15-minute batching merge.
- Display on; student-load fixture not run. Swap was already high, which *is* the memory-pressure case WattMate skipped.
- Keep-alive was two quiet pairs plus a third; see §9.

## 8. Next

USB-C meter if available. Rank 2 (lost marks) or a denser mailbox — not another 108-cell grid of J/token. 1.7B idle watts still need a quiet floor (RSS is already proven).

## 9. Error bars — `20261222T063340Z`

Battery (`ExternalConnected = No`), start SystemLoad 43 W. RSS load/unload worked on every leg. Accumulator ΔW:

| Pair | Resident W | Unload W | ΔW | RSS mid | Cite? |
| --- | --- | --- | --- | --- | --- |
| 4B W1−C1 | 40.76 | 40.14 | **+0.62** | 2.93 GB → 15 MB | Yes (floor stable ~40 W) |
| 4B W2−C2 | 40.87 | 33.41 | +7.46 | 2.91 GB → 15 MB | No (floor falling) |
| 1.7B W1−C1 | 34.97 | 40.05 | −5.08 | 1.74 GB → 12 MB | No (floor jumped) |
| 1.7B W2−C2 | 27.16 | 10.65 | +16.5 | 1.74 GB → 47 MB | No (machine went quiet during unload) |

**Citeable 4B keep-alive deltas:** 0.70 W (quiet battery night), **0.73 W** (quiet AC), **0.62 W** (this run). Mean **0.68 W**, range **0.62–0.73 W**. J/day **15–18 Wh**. 1.7B watts remain unpinned; 1.7B RSS is 1.7 GB resident vs ~15 MB unloaded.
