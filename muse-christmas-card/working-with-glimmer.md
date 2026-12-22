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
