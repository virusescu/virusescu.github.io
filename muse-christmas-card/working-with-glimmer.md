# Working with Meta Muse Glimmer 1.5 (30B) Locally on RTX 5080 (16 GB)

Practical notes, gotchas, and copy-paste recipes learned from running **Muse Glimmer 1.5** (`muse-glimmer-1.5`) locally via **Ollama v0.40.25** + **Claude Code CLI** on Windows with a **16 GB RTX 5080** and **32 GB RAM**.

---

## 1. Hardware & Ollama Baseline

- **Minimum Ollama version:** `>= 0.40.25` (required for the native `glimmer-1.5` renderer and `glimmer` tool-call parser).
- **Model size (`19 GB` total):** `14.61 GB` `Q4_K_S` weights (27.9B LM) + `1.55 GB` CLIP vision projector (1.9B) + `1.75 GB` **DFlash-2** speculative drafter.
- **Real RTX 5080 (16 GB) split:**
  - At `32K` context: **44/53** main layers on GPU (`11.89 GiB` VRAM + `3.06 GiB` RAM), DFlash-2 **6/6** on GPU (`1.78 GiB`), KV cache only `124 MiB` VRAM.
  - At `64K` context: **41/53** main layers on GPU, DFlash-2 **6/6** on GPU, KV cache `715 MiB` VRAM + `215 MiB` RAM.
  - **Note on `ollama ps`:** Ollama v0.40.25 reports `2.8 GB / 100% GPU` for this model — that's misleading. Check `nvidia-smi` and `%LOCALAPPDATA%\Ollama\server.log` for true VRAM usage and layer offload.
- **Expected speed:** `12–19 tok/s` generation (bursts up to `25 tok/s` thanks to DFlash-2 averaging **3.47 accepted tokens/step**), and up to **`1,415 tok/s`** prompt eval.

---

## 2. Mistakes We Hit & How to Avoid Them

### Mistake 1: Using Ollama's default `4096` or even `32768` context with Claude Code
- **What happened:** At `num_ctx 32768`, Turn 20 hit `n_tokens = 32767, truncated = 1`. Ollama cut off the model's `Bash` tool call mid-stream, which caused Ollama's `glimmer` parser to throw:
  `HTTP 500: parse Glimmer call to Bash: missing ATEM function_calls wrapper`
  Claude Code then retried the exact same `32,244`-token prompt repeatedly (~7 min wasted).
- **Fix:** Always create and use a **`64K` (`num_ctx 65536`)** alias (`muse-glimmer-1.5-64k`). Because Glimmer 1.5 uses hybrid `[Local, Local, Local, Global]` sliding-window attention + GQA 32:2, `64K` only costs ~`715 MiB` VRAM.

### Mistake 2: Letting it emit one giant turn at `high` / `xhigh` effort
- **What happened:**
  1. At `--effort high`, Turn 2 burned **~25 minutes** inside a single `29,912`-character thinking monologue.
  2. At `--effort medium`, trying to write ~250 lines in one tool call (`>3,832` tokens at ~`13 tok/s`) hit a hard **~4m 50s–5m 00s** HTTP timeout on `POST /v1/messages`, triggering **10 automatic Claude Code retries** (~50 min wasted with zero progress).
- **Fix:**
  - Use **`--effort low`** for implementation/edits (or `medium` only for short architectural turns). Never use `high`/`xhigh` for bulk code generation on a 16 GB partial-offload card.
  - Set `CLAUDE_CODE_MAX_OUTPUT_TOKENS=8192` and `API_TIMEOUT_MS=900000`.
  - Explicitly instruct the model to **write in small chunks (`<= 60–75` lines per tool call)** — with this rule, it completed and validated the entire remaining audio engine in **8m 37s** with zero timeouts.

### Mistake 3: Building one massive 800-line single file via Bash heredocs
- **What happened:** Large `cat <<'EOF'` heredocs triggered bash quoting errors and Claude Code's bash safety parser (`could not be checked for dangerous rm operations`). Once Glimmer switched to the `Edit` tool, edits succeeded reliably and fast.
- **Fix:**
  - Prefer **split files** (`index.html`, `style.css`, `app.js`, `audio.js`) unless single-file is strictly required.
  - Explicitly tell Glimmer to **use `Edit` / small file writes** instead of huge Bash heredocs.

### Mistake 4: Setting `--max-turns` too low when chunking
- **What happened:** Small chunked edits + self-checks needed ~20–25 turns total; `--max-turns 14` stopped cleanly right before the final closing tags.
- **Fix:** Give it `--max-turns 25` to `30` when working in small chunks.

### Mistake 5: Touching `~/.claude/settings.json`
- **Rule:** Never edit `C:\Users\virus\.claude\settings.json` (which holds your cloud model, hooks, and plugins). Always isolate local runs with **`claude --bare`** + session-only env vars.

### Mistake 6: Waiting blindly instead of checking Ollama's server log
- **Fix:** If a run feels quiet for >5 minutes, tail `%LOCALAPPDATA%\Ollama\server*.log` immediately:
  - Healthy: `n_gen` climbing at `10–25 t/s`, `truncated = 0`.
  - Bad: repeated `500 | 4m50s` or `truncated = 1` → cancel immediately instead of letting Claude Code retry 10×.

---

## 3. Ready-to-Use PowerShell Launch Recipe

### One-time 64K alias (already created on this machine)
```powershell
@"
FROM muse-glimmer-1.5
PARAMETER num_ctx 65536
"@ | Set-Content "$env:TEMP\Modelfile.muse64k" -Encoding ASCII
ollama create muse-glimmer-1.5-64k -f "$env:TEMP\Modelfile.muse64k"
Remove-Item "$env:TEMP\Modelfile.muse64k"
```

### Safe non-interactive CLI run (PowerShell 5.1)
```powershell
$env:ANTHROPIC_BASE_URL = "http://127.0.0.1:11434"
$env:ANTHROPIC_API_KEY = "ollama"
$env:ANTHROPIC_AUTH_TOKEN = "ollama"
$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"
$env:CLAUDE_CODE_MAX_OUTPUT_TOKENS = "8192"
$env:API_TIMEOUT_MS = "900000"

$prompt = @"
<Your task description here>

Working rules:
- Keep each file edit small (at most 60–75 lines per tool call) to avoid timeouts.
- Prefer the Edit tool or small modular files over large Bash heredocs.
- Before finishing, syntax-check JS with ``node --check`` and verify all DOM IDs exist.
"@

$null | claude --bare `
  --model muse-glimmer-1.5-64k `
  --effort low `
  --dangerously-skip-permissions `
  --max-turns 28 `
  -p $prompt
```

### Interactive session (when at your desk)
```powershell
$env:ANTHROPIC_BASE_URL = "http://127.0.0.1:11434"
$env:ANTHROPIC_API_KEY = "ollama"
$env:ANTHROPIC_AUTH_TOKEN = "ollama"
$env:CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1"
claude --bare --model muse-glimmer-1.5-64k --effort low
```

---

## 4. Model Strengths & QA Blind Spots

### Where Muse Glimmer 1.5 Shines
- **Solid local tool-calling & recovery:** Smoothly pivoted from blocked Bash heredocs to `Edit`, audited its own DOM IDs and external URLs, ran `node --check`, and caught/fixed 2 real scheduler bugs on its own.
- **Clean code hygiene & accessibility:** Zero console errors, zero external dependencies, thoughtful ARIA attributes, keyboard navigation, and `prefers-reduced-motion` support.
- **Fast prompt ingestion:** `~1,415 tok/s` prompt eval makes reading medium files cheap.

### What You Must Explicitly Prompt or QA Afterward
1. **Visual contrast across nested containers:** Glimmer placed dark-mode `.panel` cards (light text on translucent glass) inside a bright cream `.card` container, making them nearly unreadable. *Always inspect rendered screenshots (desktop + mobile) — `node --check` won't catch CSS contrast bugs.*
2. **Hidden-element measurements:** Initializing a `<canvas>` (`getBoundingClientRect()`) while its parent is `display: none` locked it at `300×200`. *Resize canvases when revealing views, and account for `devicePixelRatio`.*
3. **Exact domain/symbolic data (like sheet music):** For *"Jingle Bells"*, Glimmer got the key (`C`) and opening `E-E-E` right, then hallucinated a 55-beat chorus and fabricated verse. *If exact notes, formulas, or lookup tables matter, supply them in the prompt or ask for a verification test against known data.*
4. **Stateful Web Audio cancellation:** Pre-scheduling an entire song upfront without tracking oscillator nodes caused Pause/Stop/Tempo changes to overlap old audio. *Ask for a real look-ahead scheduler (100–200ms window) and tracked active nodes that `.stop()` / `.disconnect()` cleanly.*

---

## 5. Orchestrated Mode & OMP (`omp` v19.8.4) Harness Notes

Follow-up 3-way benchmark comparing autonomous `claude --bare` vs. orchestrated **modular 4-file** runs (exact specs, verbatim sheet music, headless Edge QA + visual screenshot audit, and 2 closed-loop fix passes) across **Claude Code CLI** (`claude --bare`) and **Oh My Pi** (`omp`). Full comparison and screenshots live in `review.html`.

### Measured Start-to-Finish Results (RTX 5080 16 GB, `muse-glimmer-1.5-64k`, `low` effort/thinking)

| Run | Start → Finish | Model Time | Turns / Tools | Faults (500 / trunc) | Decode Avg / Max | Score |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline autonomous (`claude --bare`) | `2h 11m 34s` raw (`8m 37s` tuned finish) | — | 47 (Run 1–3b) | 1 HTTP 500 + 10 timeouts | 12–19 / `25.38 tok/s` | **6.8 / 10** |
| Orchestrated `claude --bare` (`claude-bare/`) | **`52m 30s`** | `49m 59s` | 117 / 102 | **0 / 0** (84 reqs) | **`15.19`** / `22.65 tok/s` | **9.2 / 10** |
| Orchestrated `omp` (`omp/`) | **`57m 05s`** *(+`1m 01s` smoke)* | `54m 17s` | **79** / **78** | **0 / 0** (79 reqs) | `13.02` / `20.58 tok/s` *(smoke `26.11`)* | **9.3 / 10** |

### Tested Non-Interactive `omp` Launch Recipe (PowerShell 5.1)
`omp` discovers Ollama natively — no `ANTHROPIC_BASE_URL` or API-key env vars required, and **never touch `~/.omp/agent/config.yml`**:

```powershell
omp `
  --model ollama/muse-glimmer-1.5-64k:latest `
  --thinking low `
  --offline `
  --no-judge --no-spotlight `
  --no-extensions --no-skills --no-rules --no-context-files --no-lsp `
  --no-title --no-session --no-pty `
  --no-tools --tools read,edit,write,bash,grep,glob `
  --auto-approve -p --mode json `
  --max-time 1200 `
  --cwd "D:\path\to\project" `
  $prompt
```

### Key Harness Differences (`claude --bare` vs. `omp`)
- **API protocol:** `claude --bare` calls Ollama's `POST /v1/messages` (Anthropic Messages API). `omp` calls `POST /v1/responses` (OpenAI Responses API).
- **`omp` default `edit.mode = sloppy` works reliably:** All **31 / 31** `edit` calls in `omp` succeeded with zero parse or patch errors — no config overlay needed.
- **Startup probes in `omp`:** On the first run, `omp` dispatched 7 small concurrent `POST /v1/responses` requests (~39s queued on the single GPU slot) before Turn 1; after that, real turns ran briskly with strong prompt-cache reuse (`cacheRead` up to `436K` in Task 2).
- **Stream-idle stall in `omp`:** During Task 1 (`index.html`), `omp` hit one `OpenAI responses stream stalled while waiting for the next event` after `5m 10s` and auto-recovered cleanly with zero lost progress.
- **Efficiency vs. speed trade-off:** `omp` used **32% fewer turns** (79 vs. 117) and **14% fewer decode tokens** (36.8K vs. 42.8K), while `claude --bare` had higher sustained decode throughput (`15.19` vs. `13.02 tok/s`, DFlash-2 `75.1%` vs. `69.4%`) and zero stream stalls.

### New Cross-Harness Pitfalls to Put Directly in Your Prompts
1. **Wrap every modular JS file in an IIFE:** In *both* `claude --bare` and `omp`, Glimmer independently declared top-level `const $ = (id) => document.getElementById(id);` in both `audio.js` and `scene.js`, throwing `SyntaxError: Identifier '$' has already been declared` when loaded via `<script defer>`. Always instruct: *"Wrap each JS file in `(function () { "use strict"; ... })();`."*
2. **Track only scheduled source nodes (`onended`) in `activeNodes`:** Both runs initially inserted `GainNode` (and `omp` added `BiquadFilterNode`) into the `activeNodes` `Set`; neither node type fires `onended`, so counts never drop to `0` naturally. Ask to track only `AudioScheduledSourceNode` instances (with paired gain nodes cancelled via `WeakMap` or `{ src, gain }` entries).
3. **Avoid `python3` in Windows verification hints:** Both runs tried calling `python3` on Windows (hitting the Microsoft Store alias, Exit 49) before falling back to `node`. Explicitly tell it to use `node` for quick JS/HTML checks.
4. **Watch CSS flex/sizing quirks in visual QA:** On mobile (`390px`), `flex: 1 1 220px` inside a stacked column created a giant vertical gap in `claude-bare`, and circular `#playBtn` clipped `"Pause"` text in both runs. Always inspect desktop **and** mobile full-page screenshots after automated QA goes green.

---

## 6. Pure-Executor Step-by-Step Micro-Orchestration (Tier 2 Findings)

To test Glimmer 1.5 strictly as a **pure executor (not a thinker/planner)**, we built an upgraded 9-file holiday card (3 themes, 2 exact carols — *Jingle Bells* + *We Wish You a Merry Christmas*, URL-hash share links, 10-badge discovery grid, chimney-smoke storybook SVG) using **9 isolated single-file micro-steps**. Each step received complete blueprints, exact CSS/SVG tokens, verbatim JS pseudocode, and a deterministic Node completion test (`test_step1.mjs`–`test_step9.mjs`).

### 5-Run / 3-Tier Summary (RTX 5080 16 GB, `muse-glimmer-1.5-64k`, `low`)

| Run | Tier | Harness | 9-Step / Build | Total Span | First-Try Tests | Turns / Tools / Err | 500s | Score |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A (`index.html`) | T0 Autonomous | `claude --bare` | `2h 11m 34s` raw | `2h 11m 34s` | N/A | 47 / — / 11 faults | 1 | **6.8 / 10** |
| B (`claude-bare/`) | T1 Coarse 4-file | `claude --bare` | `41m 09s` | `52m 30s` | N/A | 117 / 102 / 2 | 0 | **9.2 / 10** |
| C (`omp/`) | T1 Coarse 4-file | `omp` | `46m 29s` | `57m 05s` | N/A | 79 / 78 / 2 | 0 | **9.3 / 10** |
| D (`claude-bare-exec/`) | T2 Pure-Executor | `claude --bare` | `56m 29s` | `68m 14s` | 7 / 9 (77.8%) | 100 / 80 / 7 | 1 | **9.4 / 10** |
| **E (`omp-exec/`)** | **T2 Pure-Executor** | **`omp`** | **`41m 21s`** | **`54m 14s`** | **8 / 9 (88.9%)** | **52 / 51 / 0** | **0** | **9.7 / 10** |

### Why `omp` Flipped the Winner in Tier 2
- **Native `write` tool vs. `Bash` fallback:** In `claude --bare`, Glimmer fell back to `Bash` for every new file creation (quoting errors, 7 tool errors, 1 HTTP 500, 100 turns). In `omp`, native `write` turned Steps 1, 3, 4, and 5 into surgical **3-turn loops (`write → node test → ALL PASS`)** in `1m 32s – 2m 24s` each (`0` errors, `0` HTTP 500s, **`958 tok/s`** weighted prompt eval!).
- **100% first-pass functional QA:** `omp-exec` passed every single Edge QA check right out of the 9-step build (`41m 21s`) with zero functional fix pass needed — only an optional visual-only SVG polish pass (`12m 04s`) to match the full aurora/hills/cottage blueprint.

### Pure-Executor Playbook (Copy This Workflow)
1. **1 small isolated file per fresh session (`≤ ~120` lines):** Give exact filenames, DOM IDs, IIFE wrappers, and function-by-function pseudocode — eliminate design decisions completely.
2. **Split dense inline SVGs into 2 tiny steps:** Step 7 (`svg-scene.js`, ~145 lines) was the *only* step that hit the single-write ceiling on *both* harnesses. Splitting backdrop + props into 2 ~70-line files should give **9/9 first-try in ~30–35 minutes** on `omp`.
3. **Always run a deterministic `node` completion test inside the step:** Fast, zero-ambiguity feedback (`ALL PASS` / `FAIL:`) stops unnecessary refactoring and keeps turns at 3–4.
4. **Never rely on unit tests alone:** When a retry rushes to pass a unit test, Glimmer can write a minimal stub (`claude-bare-exec` Steps 6–7 stripped UI/SVG details!). Always follow the suite with **live headless browser QA + full-page desktop & mobile screenshot inspection**.
5. **Prefer `omp` for isolated multi-step executor queues** (especially on Windows — zero Bash heredoc quoting bugs, native `write` + `edit`, 48% fewer turns, 27% fewer decode tokens).


