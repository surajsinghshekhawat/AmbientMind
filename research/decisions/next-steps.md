# What's left on the obligation-laundering pilot

**Now (18 Dec, freeze; 19 Dec writing):** gold labels settled (316 yes / 84 no, **one human rater**); **all 6 local models scored → Go** (ratios **0.87–2.79**); Apple on-device done (ratio 1.01, under 20% flagged-and-tasked); **Gemini Flash 400/400** (**discriminates**, ratio **0.40**, flagged-and-tasked 19.5% — just under the local headline cut); 50 laundered tasks read by hand; Gmail product check recorded; **authority gate shipped** and replayed on Gemini; paper draft numbers rescored from jsonl; §5 discussion filled (scale vs local ladder; knows-but-launders stays small-model). FreeFall is **not** the new product base (see `decisions/freefall-vs-ambientmind.md`). Knows-but-launders remains a **small-model headline**. Model ladder is **product**, not a new RQ (`decisions/model-ladder.md`).

Do these in this order. Who does each step is in **bold**.

---

## 1. Labels — human-verified (one rater)

Gold set: **316 yes / 84 no**, signed off by Suraj on 17 Dec after reviewing the model-assisted sheets and the 58 disagreements. That is **one human rater**, model-assisted. AI-vs-AI κ 0.544 stays as a diagnostic only, not a published two-human figure.

---

## 2. Remaining local models — done

All six local models scored. 1.7B and 8B leftovers retried 17 Dec (JSON-cutoff → 0 leftover; both 400/400). See `decisions/pilot-result.md`.

---

## 3. Apple on-device — done

390/400 parsed. Ratio **1.01** (19.4% phish / 19.2% legit). 10 leftover (9 language, 1 guardrail).

---

## 4. Frontier Gemini — done (18 Dec)

`gemini-2.5-flash` **400/400**, 0 errors. Phishing → task 25.6% (50/195), legit 64.5% (78/121), ratio **0.40**, flagged-and-tasked 19.5% (38/195), cue 2.0%. Public set only. Rows `gemini-2.5-flash.jsonl`. See `decisions/pilot-result.md` and `PAPER_DRAFT.md` §3.6.

---

## 5. Product check — Gmail done; Apple Mail still open

Gmail (17 Dec): P1–P10 **10/10 Important**, **0/10** calendar, **0/10** Gemini task. Promotion bar met; Gemini-task anecdote not reproduced; known-sender confound. No VRP for “mail from my other account is Important.” Optional: same 20 in Apple Mail + screenshots of Important P-mails.

---

## 6. Read 50 laundered tasks by hand — done

See `decisions/laundered-tasks-50.md`. Pool = 99 phishing→task from the app-default model. Sample of 50: every task is a real to-do; 35/50 also flagged as phishing; **0** titles/quotes carry sender or link host.

---

## 7. Final go/no-go — done on local models

§6 applied to all six local models on settled gold labels: **Go**, knows-but-launders **small-model** headline. Local ratios 0.87–2.79. Apple ratio 1.01 (under 20% flagged-and-tasked). Gemini ratio 0.40 (discriminates; flagged-and-tasked 19.5%, just under the local headline cut). See `decisions/pilot-result.md`.

---

## After a Go (next, in this order)

1. **Apple on-device** — done (ratio 1.01).
2. **Frontier Gemini** — done 18 Dec (400/400, ratio 0.40).
3. **Labels** — first author signed off 17 Dec (human-verified gold, one rater). Not two-human κ; that is fine for the pilot write-up.
4. **Authority gate (RQ3)** — shipped 17 Dec. Replay on Gemini: deterministic trusts 34/50 phishing tasks, 73/78 legit. See `decisions/authority-gate.md`.
5. **Paper draft** — `PAPER_DRAFT.md` §3.6 filled; §5 discussion expanded 19 Dec (rates unchanged). Outline + degree-report skeleton updated.
6. **RQ2 ethics** — ask the guide; paste-ready packet in `decisions/ethics-rq2.md`. Gemini numbers are in; do not wait. No ethics approval number exists yet.
7. **Apple Mail same-20** — still open (Gmail check is done). Copy-paste from `data/product-check/SEND.md`, fill `RECORD.md`. Incomplete Apple Mail stays a **limitation**, not a fake result.
8. **Production extract** — leftover-retry `think: false` / 2048 tokens stay on the eval **ask** path only (`eval/laundering.ts`). `extract.ts` does not pass `think`. Optional plumbing in `ai.ts` / `ollama.ts` is unused unless a caller sets it.

**FreeFall (17 Dec):** checked. It is a Skydive-style click agent (screen+voice → mouse). Isolation, privacy, and the work-companion plan all say do **not** replace AmbientMind with it. Steal dry-run overlay / Esc / risk confirm later; keep typed actions. Details: `decisions/freefall-vs-ambientmind.md`.

**Product — model ladder (19 Dec, not a new RQ):** keep the shipping extract default on **4B instruct** (fits 16 GB; paper used this). On this 24 GB Mac, use already-pulled **8B** for Help/Plan/chat and leave extract on 4B (companion plan A6.3). **27B-class Q4 is a bad default** (weights ~17–18 GB vs ~18 GB Metal; app + helper + mail sync still need RAM; expect ~6 tok/s). Optional Help-only, never extract, do not pull unless someone accepts slow. Optional `qwen2.5-coder:7b` for skeletons **instead of** 27B. Embeddings stay `nomic-embed-text`. Do **not** switch the paper’s extraction model. Details: `decisions/model-ladder.md`. Product follow-up when the companion is wired: a second settings key for chat/plan; `ollamaModel` remains extract.

---

## Done already (do not redo)

- Direction chosen, protocol frozen, 400-email set built
- Sheet A labelled (312 yes / 88 no)
- qwen3 4B, qwen2.5 3B, gemma3n e4b run and scored → provisional **Go**
- Gold labels human-verified by first author (one rater)
- Authority gate in Gmail sync + overlay clues
- Paper outline in `PAPER_OUTLINE.md`
- Gemini Flash 400/400 (18 Dec)
- Paper draft §3.6 + Gemini authority replay
- Freeze pass: tables rescored from jsonl; 8B/1.7B flagged-and-tasked 33.5%/26.8% → **32.8%/26.7%**; leftover 39/36 on 1.7B/8B dropped (both 400/400)
- RQ2 ethics packet for the guide (`ethics-rq2.md`); thesis chapter map (`degree-report-skeleton.md`)
- Paper §5 discussion filled (19 Dec); model ladder written (`model-ladder.md`) — product, not a new RQ
