# FirmTriage

**Zero-dependency firmware & ELF static triage, security diffing, PyGhidra 12.2 headless bridge, and stdio MCP server.**

Built for embedded engineers, security reviewers, and AI coding/RE agents that need fast, deterministic, **token-budgeted** binary context without installing 30 transitive packages or blowing up a 200k-token context window on raw `strings` dumps.

- **Pure Python 3.10+ stdlib** — `pip install .` pulls **zero** external dependencies (including the JSON-RPC 2.0 MCP server).
- **ELF32/ELF64 + Raw Firmware Blobs** — parses sections, symbols, imports, PIE/NX/RELRO/canary hardening, sliding-window Shannon entropy, Cortex-M vector table heuristics, and embedded signatures (SquashFS, Gzip, XZ, LZMA, U-Boot, device tree, PEM, ZIP, nested ELF) plus AES/SHA-256/ChaCha constants.
- **Security-First Binary Diffing (`v1 -> v2`)** — scores firmware update deltas (added sinks, new URLs/endpoints, hardening regressions, entropy jumps) into a concise Markdown brief.
- **PyGhidra 12.2 Bridge** — headless decompilation of top-K sink-ranked functions that works around the Ghidra 12.2 / PyGhidra problems listed below.

---

## Quickstart

```bash
git clone https://github.com/Butterbench/butterbench.github.io.git
cd butterbench.github.io/firmtriage
pip install -e .
```

### CLI Commands

```bash
# 1. Static triage of an ELF executable or raw firmware blob (Markdown or --json)
firmtriage scan ./firmware_v1.bin --token-budget 3000

# 2. Security delta diff between two firmware releases (v1 -> v2)
firmtriage diff ./firmware_v1.bin ./firmware_v2.bin --token-budget 3000

# 3. Run headless PyGhidra 12.2 triage (top-20 sink-ranked functions -> summary.json + C)
firmtriage ghidra ./firmware_v2.bin --lang ARM:LE:32:v8 --base 0x08000000 --top-k 20 --out ./ghidra-out

# 4. Start the zero-dependency stdio MCP server
firmtriage mcp
# or: firmtriage-mcp / python3 -m firmtriage.mcp_server
```

---

## Sample Diff Output

Two small x86-64 programs; the second calls `system` and `sprintf`, adds an `http://` URL and is linked with an executable stack (`firmtriage diff fw_v1 fw_v2 --token-budget 260`):

```markdown
# FirmTriage Diff: `fw_v1` -> `fw_v2`
- **Risk Score**: `55/100` | **Size Delta**: `+40 B` | **Entropy Delta**: `+0.0430`
- **Content**: 2,170 bytes differ at the same offset, first at `0x18`
- **Risk Reasons**:
  - Hardening regression: NX disabled (executable stack)
  - New dangerous sinks introduced: sprintf, system
  - New network endpoints added (1, including 1 cleartext)

## Hardening Changes
- `nx`: `True` -> `False` **[REGRESSION]**

## Dangerous Sinks Delta
- **Added**: `sprintf`, `system`

## Endpoints & Embedded Signatures Delta
- **URLs Added**: `http://ota.example.invalid/v2`
- **URLs Removed**: `https://fw.example.invalid/v1`

## Sections Delta
| Section | Size Delta | Entropy Delta |
| --- | ---: | ---: |
| `.dynamic` | `+0` | `-0.0023` |
| `.dynstr` | `+6` | `+0.0152` |
| `.dynsym` | `+24` | `+0.0257` |
| `.eh_frame` | `+8` | `+0.1261` |
| `.eh_frame_hdr` | `+0` | `+0.0000` |
| `.fini_array` | `+0` | `+0.0000` |
| `.gnu.hash` | `+0` | `+0.0000` |
...(truncated to token budget)
```

Every Markdown report respects `--token-budget` so you can drop it straight into a PR comment, CI summary, or LLM prompt.

---

## MCP Server Setup (Claude Code / Codex CLI)

FirmTriage ships with a zero-dependency JSON-RPC 2.0 stdio MCP server exposing 4 tools:
- `triage_binary(path, token_budget=3000)`
- `diff_binaries(old_path, new_path, token_budget=3000)`
- `scan_secrets_and_sinks(path)`
- `check_ghidra_env()`

Path validation enforces existing readable regular files with a default `128 MB` size guard (`FIRMTRIAGE_MAX_BYTES`). There is no directory restriction: the server can read any file its user can, so run it under an account that fits. The CLI has no size guard and reads the whole file into memory.

### Claude Code (`~/.claude.json` or `.mcp.json`)

```json
{
  "mcpServers": {
    "firmtriage": {
      "command": "python3",
      "args": ["-m", "firmtriage.mcp_server"]
    }
  }
}
```

### Codex CLI (`~/.codex/config.toml`)

```toml
[mcp_servers.firmtriage]
command = "python3"
args = ["-m", "firmtriage.mcp_server"]
```

---

## PyGhidra 12.2 Headless Gotchas Solved

Most Ghidra headless tutorials online were written for Ghidra 10/11 + Jython and fail silently or cryptically on **Ghidra 12.2**. `firmtriage/ghidra_bridge.py` and `firmtriage/pyghidra_post.py` solve all of them:

1. **Jython is gone (`analyzeHeadless -postScript foo.py` fails):** Drives Ghidra through `pyghidra.run_script(...)` instead of `analyzeHeadless`.
2. **JDK 25+ required on Ghidra 12.2:** `detect_ghidra_env()` checks `GHIDRA_INSTALL_DIR`, `JAVA_HOME`, and Java major version (JDK 21 for Ghidra 12.0 and 12.1, JDK 25 from 12.2).
3. **`args` global is not injected by PyGhidra:** Even when `script_args=` is passed, `args` is undefined. `pyghidra_post.py` reads configuration strictly via environment variables (`FIRMTRIAGE_OUT`, `FIRMTRIAGE_BASE`, `FIRMTRIAGE_TOP_K`, `FIRMTRIAGE_SINKS`).
4. **Reserved `PyGhidraScript` field shadowing:** Naming a local variable `state`, `monitor`, `out`, or `err` causes Java `ClassCastException` crashes. All script variables use safe `ft_*` names.
5. **Ghidra 12 Java API changes:** Uses `imageBase.getOffset()` (not `.longValue()`), `CreateFunctionCmd(addr)` (not `CreateFunctionCmd(True)`), and handles `DisassembleCommand.applyTo(...)` returning `bool`.
6. **Stale imported projects:** Every run uses a fresh `tempfile.TemporaryDirectory` project that is auto-deleted on exit.
7. **Cosmetic `Java slot is null` shutdown error:** Verifies `summary.json` output directly so a harmless JVM teardown traceback never fails a successful decompilation run.

---

## Not Included

Fleet diffing over many firmware versions, SARIF export, CI policy gates and curated rule packs do not exist yet.

---

## Development & Tests

```bash
python3 -m unittest discover -s tests -v
```

Licensed under the **MIT License** (`LICENSE-MIT.txt`).
