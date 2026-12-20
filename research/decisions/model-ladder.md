# Open-source model ladder (19 Dec 2026)

**Question:** laptop-best on this Mac vs what everyone should ship.

**Machine:** MacBook Pro (Mac17,8), Apple M5 Pro, **24 GB unified**. Project Ollama on `127.0.0.1:11435`, models in `.local/ollama/models` (21 GB on disk). Did **not** pull any 15 GB+ tag. Did **not** re-run the 400-email grid. Did **not** change the laundering paper’s extraction model.

**Code default stays** `qwen3:4b-instruct-2507-q4_K_M` (`shared/types.ts`). This file is a product recommendation, not a new research question.

Companion plan **A6.3** already split jobs: extract on 4B, chat/plan on 8B, optional coder 7B, embeddings `nomic-embed-text`. This note confirms that split against current Ollama tags and this 24 GB pool.

---

## Recommendation (one screen)

| Who | Extract (Notice) | Help / Plan / Chat | Stretch |
| --- | --- | --- | --- |
| **Everyone / shipping default** | **4B instruct** (`qwen3:4b-instruct-2507-q4_K_M`, 2.5 GB) | Same 4B until a second model setting exists | None |
| **This 24 GB Mac** | Keep **4B** | **8B** already pulled (`qwen3:8b`, 5.2 GB) | Optional 27B-class Q4 as Help only — slow, not default |
| **16 GB Macs** | 4B only | 4B; 8B may fit if extract is unloaded | 27B does **not** fit |

**27B as a default? No.** Weights alone eat the Metal pool; Electron + helper + mail sync still have to live in the same 24 GB. See RAM math below.

**Embeddings:** keep `nomic-embed-text` (274 MB). A move to `qwen3-embedding` needs a full re-embed (rebuild plan Phase 6); not this decision.

**Paper:** freeze extraction on the 4B default + the scored six-model grid. Do not swap the write-up onto 8B or 27B.

---

## Library tags checked (19 Dec 2026)

Ollama CLI has no `search`; tags taken from [ollama.com/library/qwen3](https://ollama.com/library/qwen3), [qwen3.5](https://ollama.com/library/qwen3.5/tags), [qwen3.8](https://ollama.com/library/qwen3.8/tags), [qwen2.5-coder](https://ollama.com/library/qwen2.5-coder). Installed models via `./dev ollama list`.

| Tag | Download | Context | On this machine |
| --- | ---: | --- | --- |
| `qwen3:4b-instruct-2507-q4_K_M` | 2.5 GB | 256K | **Installed. Shipping extract.** |
| `qwen3:8b` (also `qwen3:8b-q4_K_M`) | 5.2 GB | 40K | **Installed. This-Mac Help/Plan.** |
| `qwen3:14b` (`qwen3:14b-q4_K_M`) | 9.3 GB | 40K | Not pulled. Would fit 24 GB; no quality reason to prefer it over 8B until Help is measured. |
| `qwen3:32b` (`qwen3:32b-q4_K_M`) | **20 GB** | 40K | **Does not fit** a 24 GB / ~18 GB Metal pool. |
| `qwen3:30b` (MoE) | 19 GB | 256K | Same tightness as 27B-class. Not a default. |
| `qwen3.5:27b-q4_K_M` | **17 GB** | 256K, vision | Stretch candidate. Not pulled. |
| `qwen3.8:27b` / `qwen3.8:27b-q4_K_M` | **18 GB** | 256K, vision | Stretch candidate (newer, Dec 2026). Not pulled. Ollama’s own rec cache lists `vram_bytes` **28 GB**. |
| `qwen3.5:9b` | 6.6–7.6 GB | 256K, vision | Not pulled. Optional later Help if 8B is weak; still not extract. |
| `qwen2.5-coder:7b` (Q4_K_M) | 4.7 GB | 32K | Optional **instead of** 27B for start-kit skeletons, not as well as. Not pulled. |
| `nomic-embed-text` | 274 MB | — | **Installed. Keep.** |
| `gemma3n:e4b` | 9.8 GB | — | Installed (laundering grid only). Not a Help default. |

Also already installed (grid / leftovers, not product rungs): `qwen3:1.7b`, `llama3.2:3b`, `qwen2.5:3b`.

There is no `qwen3:27b` dense tag. The 27B-class rungs are **qwen3.5** and **qwen3.8**.

---

## RAM math — why 27B is a bad default

24 GB unified is shared by macOS, Electron, the Swift helper, mail sync, and Ollama Metal.

Public fit data (M4 24 GB, similar pool; Ollama often sees **~18 GB Metal**):

- Qwen3 4B Q4: comfortable, ~36 tok/s on that M4.
- Qwen3 8B Q4: fits.
- **Qwen3.8-27B Q4: tight (~17 GB, ~6 tok/s).**
- Qwen3 32B Q4: generally **does not fit**.

On **this** M5 Pro 24 GB (measured 19 Dec, already-installed models only):

| Model | File | Resident (`ollama ps`) | Decode (think off, 2K ctx) | One extract (`eval --limit 1`, 8K ctx) |
| --- | ---: | ---: | ---: | ---: |
| 4B instruct Q4 | 2.5 GB | 2.9 GB @2K / **3.8 GB @8K**, 100% GPU | **96 tok/s** | **4.1 s** (`seed-001`) |
| 8B Q4 | 5.2 GB | 5.6 GB @2K / **6.5 GB @8K**, 100% GPU | **52.5 tok/s** | **9.8 s** (`seed-001`) |

M5 Pro is faster than the public M4 4B figure (96 vs ~36 tok/s). The *fit* ranking does not change.

**27B Q4 on this box:**

| Claim | Size |
| --- | ---: |
| Unified RAM | 24 GB |
| Typical Metal pool (~74% of 24 GB) | **~18 GB** |
| `qwen3.5:27b-q4_K_M` weights | 17 GB |
| `qwen3.8:27b-q4_K_M` weights | 18 GB |
| Ollama rec cache `qwen3.8:27b` `vram_bytes` | **28 GB** |
| KV + runtime on top of weights | extra GB |
| Electron + helper + Gmail sync | still needed |

Weights ≈ the whole Metal pool. KV cache and the app do not fit beside a resident 27B. Public speed ~6 tok/s is slower than this Mac’s 8B (~52 tok/s chat, 9.8 s/extract) by a large factor. **Do not make 27B the default. Do not use it for extract. Do not keep it loaded during mail sync.** Optional Help-only, on demand, if someone on *this* 24 GB Mac wants a slow planning pass.

16 GB shipping Macs: Metal pool ~12 GB. 4B is the only comfortable extract. 8B can be a Help option if 4B is unloaded. 27B is impossible.

---

## What each rung is for

### Everyone: 4B instruct (extract + default chat)

- Already the app default; 2.5 GB; measured on the 14-message seed eval and on the **frozen 400-email laundering grid** (ratio 1.12, knows-but-launders 36.9%).
- Fits 16 GB Macs with room for Electron + helper + embed.
- Chat on `eval:chat` was 18/18 in the rebuild. That is “good enough to ship,” not “best planner on a 24 GB Mac.”

### This Mac: 8B for Help / Plan / Chat; extract stays 4B

Matches companion plan A6.3. 8B is already pulled. On-demand load: 6.5 GB at 8K, 100% GPU — comfortable next to the app if 4B is not also resident.

Do **not** point extract at 8B:

- The paper’s extract numbers are 4B.
- Laundering did not improve with size in the local grid (8B ratio **1.27**, worse discrimination than 4B’s 1.12; flagged-and-tasked still 32.8%). Bigger local is not an authority fix.
- 8B thinking defaults **on**; extract JSON already needed leftover-retry on the 400-run.

Product work (not a new RQ): a second settings key for chat/plan, keep `ollamaModel` as extract. Until that ships, this Mac can be pointed at 8B only for manual Help experiments.

### Stretch: 27B-class Q4 as optional Help, never default

If pulled later: `qwen3.8:27b-q4_K_M` (18 GB) or `qwen3.5:27b-q4_K_M` (17 GB). Expect ~6 tok/s, tight Metal, vision tags we do not need for mail. Unload after the plan. Disk here has hundreds of GB free; **fit**, not disk, is the blocker.

### Optional coder 7B — instead of 27B, not as well as

`qwen2.5-coder:7b` Q4 is 4.7 GB (~5–6 GB resident). Fits 16 GB and 24 GB. Use for start-kit skeletons (A5.1 / A6.3) **in place of** a 27B, not stacked with one. Not a Help/Plan replacement for 8B.

### Embeddings

Keep `nomic-embed-text`. Already wired (`embeddingModel` default). Do not re-embed the store for a Qwen embed until that is its own decision.

---

## Paper freeze (do not mix with this ladder)

The obligation-laundering write-up used:

- extract = production prompt on **`qwen3:4b-instruct-2507-q4_K_M`** (app default)
- local grid = that 4B + gemma3n e4b, qwen3 8B, qwen3 1.7B, llama3.2 3B, qwen2.5 3B
- plus Apple on-device and Gemini Flash

Do **not** switch the extraction model mid-write. Do **not** add a 27B row to the paper without a new 400-run (not planned). Do **not** treat “use a bigger local model” as RQ4.

Laundering already showed: local size 1.7B–8B does not buy Gemini’s discrimination (0.40 vs 0.87–2.79). The product ladder is about **latency and Help quality on this Mac**, not about closing the wiring bug. The wiring bug is the authority gate.

---

## What we did not do

- No `ollama pull` of 14B / 27B / 32B.
- No second Gemini 400-email run.
- No code change to `ollamaModel`.
- No FreeFall Drive.
- One-message extract smoke only (`eval/corpus/seed.jsonl` `seed-001`), plus a 64-token chat generate, both through `./dev` against already-installed 4B and 8B.

Smoke artefacts: `.local/research/runs/model-ladder/`.
