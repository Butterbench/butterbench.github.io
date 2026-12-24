"""Canonical binary triage orchestration and token-budgeted LLM Markdown reports."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from .elf_parser import parse_binary_bytes
from .entropy import entropy_profile
from .strings_scan import DANGEROUS_SINKS, scan_strings


def _extract_symbol_sinks(names: list[str]) -> set[str]:
    found: set[str] = set()
    for name in names:
        base = name.split("@", 1)[0].lstrip("_")
        base = re.sub(r"^isoc\d\d_", "", base)  # glibc: __isoc99_scanf, __isoc23_scanf
        if base in DANGEROUS_SINKS and not name.endswith("_chk"):
            found.add(base)
    return found


def scan_binary(path: str | Path) -> dict[str, Any]:
    """Run full zero-dependency triage on a binary or raw firmware image."""
    file_path = Path(path)
    data = file_path.read_bytes()

    parsed = parse_binary_bytes(data, str(file_path))
    ent = entropy_profile(data)
    strs = scan_strings(data)

    # Merge dangerous sinks discovered via ELF imports/symbols into strings.dangerous_sinks
    merged_sinks = set(strs.get("dangerous_sinks", []))
    merged_sinks.update(_extract_symbol_sinks(parsed.get("imports", [])))
    merged_sinks.update(_extract_symbol_sinks(parsed.get("symbols", [])))
    strs["dangerous_sinks"] = sorted(merged_sinks)

    return {
        **parsed,
        "entropy": ent,
        "strings": strs,
    }


def _fmt_bool(val: Any) -> str:
    if val is True:
        return "YES"
    if val is False:
        return "NO"
    return "n/a"


def _fmt_size(size_bytes: int) -> str:
    if size_bytes >= 1024 * 1024:
        return f"{size_bytes:,} B ({size_bytes / (1024 * 1024):.2f} MiB)"
    if size_bytes >= 1024:
        return f"{size_bytes:,} B ({size_bytes / 1024:.1f} KiB)"
    return f"{size_bytes} B"


def _assemble_within_budget(blocks: list[str], max_chars: int) -> str:
    """Assemble prioritized Markdown blocks strictly within max_chars."""
    if max_chars <= 0:
        return ""

    suffix = "\n...(truncated to token budget)"
    parts: list[str] = []
    used = 0

    for block in blocks:
        text = block.strip()
        if not text:
            continue
        sep = "\n\n" if parts else ""
        needed = len(sep) + len(text)
        if used + needed <= max_chars:
            parts.append(sep + text)
            used += needed
            continue

        # Try partial inclusion on line boundaries if meaningful room remains
        remaining = max_chars - used - len(sep) - len(suffix)
        if remaining >= 80:
            lines = text.splitlines()
            kept: list[str] = []
            acc = 0
            for line in lines:
                add_len = len(line) + (1 if kept else 0)
                if acc + add_len > remaining:
                    break
                kept.append(line)
                acc += add_len
            if kept:
                parts.append(sep + "\n".join(kept) + suffix)
                used = max_chars
                break
        elif parts and used + len(suffix) <= max_chars:
            parts.append(suffix)
            used += len(suffix)
        break

    result = "".join(parts)
    if len(result) > max_chars:
        if max_chars > len(suffix):
            result = result[: max_chars - len(suffix)].rstrip() + suffix
        else:
            result = result[:max_chars]
    return result


def render_markdown_report(triage: dict[str, Any], *, token_budget: int = 4000) -> str:
    """Render a dense, LLM-optimized Markdown triage report within token_budget (~4 chars/token)."""
    max_chars = max(64, int(token_budget) * 4)
    path_str = str(triage.get("path", "unknown"))
    name = Path(path_str).name or path_str
    fmt = triage.get("format", "unknown")
    arch = triage.get("arch", "unknown")
    endian = triage.get("endianness", "unknown")
    size_bytes = int(triage.get("size_bytes", 0))
    sha256 = str(triage.get("sha256", ""))
    entry = triage.get("entry_point")
    hardening = triage.get("hardening") or {}
    entropy = triage.get("entropy") or {}
    strings = triage.get("strings") or {}
    cortex_m = triage.get("cortex_m_hint") or {}
    embedded = triage.get("embedded_signatures") or []
    sections = triage.get("sections") or []
    imports = triage.get("imports") or []
    symbols = triage.get("symbols") or []

    blocks: list[str] = []

    # 1. Header & Identity (highest priority)
    meta_lines = [
        f"# FirmTriage Report: `{name}`",
        f"- **Format**: `{fmt}` | **Arch**: `{arch}` ({endian}) | **Size**: {_fmt_size(size_bytes)}",
        f"- **SHA-256**: `{sha256}`" + (f" | **Entry**: `{entry}`" if entry else ""),
    ]
    rtos_hints = strings.get("rtos_hints") or []
    if rtos_hints:
        meta_lines.append(f"- **RTOS Hints**: {', '.join(f'`{r}`' for r in rtos_hints)}")
    if cortex_m.get("detected"):
        meta_lines.append(
            f"- **Cortex-M Vector Table**: SP=`{cortex_m.get('initial_sp')}`, "
            f"Reset=`{cortex_m.get('reset_handler')}`, Guessed Base=`{cortex_m.get('guessed_base')}`"
        )
    for warning in triage.get("warnings") or []:
        meta_lines.append(f"- **Warning**: {warning}")
    blocks.append("\n".join(meta_lines))

    # 2. Hardening & Entropy
    sec_lines = ["## Security Hardening & Entropy"]
    if any(hardening.get(k) is not None for k in ("nx", "pie", "relro", "canary", "stripped")):
        relro_val = hardening.get("relro") or "n/a"
        sec_lines.append(
            f"- **Hardening**: NX=`{_fmt_bool(hardening.get('nx'))}` | "
            f"PIE=`{_fmt_bool(hardening.get('pie'))}` | "
            f"RELRO=`{relro_val}` | "
            f"Canary=`{_fmt_bool(hardening.get('canary'))}` | "
            f"Stripped=`{_fmt_bool(hardening.get('stripped'))}`"
        )
    else:
        sec_lines.append("- **Hardening**: n/a (raw firmware image)")

    overall_ent = entropy.get("overall", 0.0)
    zero_pad = float(entropy.get("zero_padding_ratio", 0.0)) * 100.0
    spark = entropy.get("sparkline", "")
    sec_lines.append(
        f"- **Entropy**: `{overall_ent:.4f}/8.0` | **Zero-Padding**: `{zero_pad:.1f}%`"
        + (f" | **Profile**: `{spark}`" if spark else "")
    )
    blocks.append("\n".join(sec_lines))

    # 3. High-Risk Findings: Dangerous Sinks & Potential Hardcoded Secrets
    sinks = strings.get("dangerous_sinks") or []
    secrets = strings.get("potential_hardcoded_secrets") or []
    risk_lines = ["## High-Signal Risk Indicators"]
    if sinks:
        risk_lines.append(f"- **Dangerous Sinks ({len(sinks)})**: {', '.join(f'`{s}`' for s in sinks)}")
    else:
        risk_lines.append("- **Dangerous Sinks**: none detected")
    if secrets:
        risk_lines.append(f"- **Potential Hardcoded Secrets ({len(secrets)}, redacted)**:")
        for item in secrets[:15]:
            risk_lines.append(f"  - `{item}`")
    blocks.append("\n".join(risk_lines))

    # 4. Network & Protocol Surface
    urls = strings.get("urls") or []
    ipv4s = strings.get("ipv4s") or []
    at_cmds = strings.get("at_commands") or []
    ble_uuids = strings.get("ble_uuids") or []
    if urls or ipv4s or at_cmds or ble_uuids:
        net_lines = ["## Network & Protocol Surface"]
        if urls:
            net_lines.append(f"- **URLs ({len(urls)})**: " + ", ".join(f"`{u}`" for u in urls[:15]))
        if ipv4s:
            net_lines.append(f"- **IPv4s ({len(ipv4s)})**: " + ", ".join(f"`{ip}`" for ip in ipv4s[:15]))
        if at_cmds:
            net_lines.append(f"- **AT Commands ({len(at_cmds)})**: " + ", ".join(f"`{c}`" for c in at_cmds[:15]))
        if ble_uuids:
            net_lines.append(f"- **BLE UUIDs ({len(ble_uuids)})**: " + ", ".join(f"`{u}`" for u in ble_uuids[:10]))
        blocks.append("\n".join(net_lines))

    # 5. Crypto Constants & Embedded Signatures
    crypto = strings.get("crypto_constants") or []
    if crypto or embedded:
        ce_lines = ["## Crypto Constants & Embedded Signatures"]
        if crypto:
            ce_lines.append(f"- **Crypto Constants ({len(crypto)})**: " + ", ".join(f"`{c}`" for c in crypto[:15]))
        if embedded:
            ce_lines.append(f"- **Embedded Signatures ({len(embedded)})**:")
            for sig in embedded[:20]:
                ce_lines.append(f"  - `0x{int(sig['offset']):x}` [{sig['kind']}]: {sig['detail']}")
        blocks.append("\n".join(ce_lines))

    # 6. High-Entropy Regions
    hi_regions = entropy.get("high_entropy_regions") or []
    if hi_regions:
        hi_lines = [f"## High-Entropy Regions ({len(hi_regions)})"]
        for reg in hi_regions[:15]:
            span = int(reg["end"]) - int(reg["offset"])
            hi_lines.append(
                f"- `0x{int(reg['offset']):x}..0x{int(reg['end']):x}` ({_fmt_size(span)}, H={float(reg['entropy']):.3f})"
            )
        blocks.append("\n".join(hi_lines))

    # 7. ELF Sections
    if sections:
        sec_tbl = [
            f"## Sections ({len(sections)})",
            "| Name | Offset | Size | Flags | Entropy |",
            "| --- | ---: | ---: | :---: | ---: |",
        ]
        # Prioritize executable/writable/largest sections if many
        ordered = sorted(
            sections,
            key=lambda s: (
                0 if "X" in str(s.get("flags", "")) else 1,
                -int(s.get("size", 0)),
            ),
        )
        for s in ordered[:24]:
            sec_tbl.append(
                f"| `{s['name']}` | `0x{int(s['offset']):x}` | {int(s['size']):,} | `{s.get('flags', '') or '-'}` | {float(s['entropy']):.2f} |"
            )
        blocks.append("\n".join(sec_tbl))

    # 8. Banners & Filesystem Paths
    banners = strings.get("interesting_banners") or []
    paths = strings.get("paths") or []
    if banners or paths:
        bp_lines = [f"## Banners & Paths (total strings: {int(strings.get('total_strings', 0)):,})"]
        if banners:
            bp_lines.append("- **Banners**:")
            for b in banners[:12]:
                bp_lines.append(f"  - `{b}`")
        if paths:
            bp_lines.append(f"- **Paths ({len(paths)})**: " + ", ".join(f"`{p}`" for p in paths[:20]))
        blocks.append("\n".join(bp_lines))

    # 9. Imports & Symbols Summary
    if imports or symbols:
        sym_lines = [f"## Imports ({len(imports)}) & Symbols ({len(symbols)})"]
        if imports:
            preview = ", ".join(f"`{i}`" for i in imports[:40])
            more = f" (+{len(imports) - 40} more)" if len(imports) > 40 else ""
            sym_lines.append(f"- **Imports**: {preview}{more}")
        if symbols:
            preview = ", ".join(f"`{s}`" for s in symbols[:30])
            more = f" (+{len(symbols) - 30} more)" if len(symbols) > 30 else ""
            sym_lines.append(f"- **Symbols**: {preview}{more}")
        blocks.append("\n".join(sym_lines))

    return _assemble_within_budget(blocks, max_chars)


def render_diff_markdown(diff: dict[str, Any], *, token_budget: int = 4000) -> str:
    """Render a crisp, LLM-optimized Markdown firmware diff report within token_budget."""
    max_chars = max(64, int(token_budget) * 4)
    old_name = Path(str(diff.get("old_path", "old"))).name or str(diff.get("old_path", "old"))
    new_name = Path(str(diff.get("new_path", "new"))).name or str(diff.get("new_path", "new"))
    size_delta = int(diff.get("size_delta", 0))
    ent_delta = float(diff.get("entropy_delta", 0.0))
    risk_score = int(diff.get("risk_score", 0))
    risk_reasons = diff.get("risk_reasons") or []

    blocks: list[str] = []

    # 1. Header & Risk Score
    hdr = [
        f"# FirmTriage Diff: `{old_name}` -> `{new_name}`",
        f"- **Risk Score**: `{risk_score}/100` | **Size Delta**: `{size_delta:+d} B` | **Entropy Delta**: `{ent_delta:+.4f}`",
    ]
    if diff.get("identical"):
        hdr.append("- **Content**: files are identical")
    elif diff.get("bytes_changed"):
        hdr.append(
            f"- **Content**: {diff['bytes_changed']:,} bytes differ at the same offset, "
            f"first at `0x{diff['first_difference']:x}`"
        )
    if risk_reasons:
        hdr.append("- **Risk Reasons**:")
        for r in risk_reasons:
            hdr.append(f"  - {r}")
    else:
        hdr.append("- **Risk Reasons**: No elevated risk indicators detected.")
    blocks.append("\n".join(hdr))

    # 2. Hardening Changes
    h_changes = diff.get("hardening_changes") or []
    if h_changes:
        hc_lines = ["## Hardening Changes"]
        for ch in h_changes:
            tag = " **[REGRESSION]**" if ch.get("regression") else ""
            hc_lines.append(f"- `{ch['feature']}`: `{ch['old']}` -> `{ch['new']}`{tag}")
        blocks.append("\n".join(hc_lines))

    # 3. Dangerous Sinks Delta
    sinks_add = diff.get("sinks_added") or []
    sinks_rem = diff.get("sinks_removed") or []
    if sinks_add or sinks_rem:
        sk_lines = ["## Dangerous Sinks Delta"]
        if sinks_add:
            sk_lines.append("- **Added**: " + ", ".join(f"`{s}`" for s in sinks_add))
        if sinks_rem:
            sk_lines.append("- **Removed**: " + ", ".join(f"`{s}`" for s in sinks_rem))
        blocks.append("\n".join(sk_lines))

    # 4. URLs & Embedded Signatures Delta
    urls_add = diff.get("urls_added") or []
    urls_rem = diff.get("urls_removed") or []
    sigs_add = diff.get("signatures_added") or []
    sigs_rem = diff.get("signatures_removed") or []
    if urls_add or urls_rem or sigs_add or sigs_rem:
        ue_lines = ["## Endpoints & Embedded Signatures Delta"]
        if urls_add:
            ue_lines.append("- **URLs Added**: " + ", ".join(f"`{u}`" for u in urls_add[:15]))
        if urls_rem:
            ue_lines.append("- **URLs Removed**: " + ", ".join(f"`{u}`" for u in urls_rem[:15]))
        if sigs_add:
            ue_lines.append("- **Signatures Added**: " + ", ".join(f"`{s['kind']}` ({s['detail']})" for s in sigs_add[:15]))
        if sigs_rem:
            ue_lines.append("- **Signatures Removed**: " + ", ".join(f"`{s['kind']}` ({s['detail']})" for s in sigs_rem[:15]))
        blocks.append("\n".join(ue_lines))

    # 5. Sections Delta
    sec_add = diff.get("sections_added") or []
    sec_rem = diff.get("sections_removed") or []
    sec_chg = diff.get("sections_changed") or []
    if sec_add or sec_rem or sec_chg:
        sc_lines = ["## Sections Delta"]
        if sec_add:
            sc_lines.append("- **Added**: " + ", ".join(f"`{s['name']}` ({s['size']} B)" for s in sec_add[:15]))
        if sec_rem:
            sc_lines.append("- **Removed**: " + ", ".join(f"`{s['name']}` ({s['size']} B)" for s in sec_rem[:15]))
        if sec_chg:
            sc_lines.append("| Section | Size Delta | Entropy Delta |")
            sc_lines.append("| --- | ---: | ---: |")
            for s in sec_chg[:20]:
                sc_lines.append(f"| `{s['name']}` | `{int(s['size_delta']):+d}` | `{float(s['entropy_delta']):+.4f}` |")
        blocks.append("\n".join(sc_lines))

    # 6. Imports Delta
    imp_add = diff.get("imports_added") or []
    imp_rem = diff.get("imports_removed") or []
    if imp_add or imp_rem:
        im_lines = ["## Imports Delta"]
        if imp_add:
            im_lines.append(f"- **Added ({len(imp_add)})**: " + ", ".join(f"`{i}`" for i in imp_add[:30]))
        if imp_rem:
            im_lines.append(f"- **Removed ({len(imp_rem)})**: " + ", ".join(f"`{i}`" for i in imp_rem[:30]))
        blocks.append("\n".join(im_lines))

    # 7. Symbols Delta
    sym_add = diff.get("symbols_added") or []
    sym_rem = diff.get("symbols_removed") or []
    if sym_add or sym_rem:
        sy_lines = ["## Symbols Delta"]
        if sym_add:
            sy_lines.append(f"- **Added ({len(sym_add)})**: " + ", ".join(f"`{s}`" for s in sym_add[:30]))
        if sym_rem:
            sy_lines.append(f"- **Removed ({len(sym_rem)})**: " + ", ".join(f"`{s}`" for s in sym_rem[:30]))
        blocks.append("\n".join(sy_lines))

    return _assemble_within_budget(blocks, max_chars)
