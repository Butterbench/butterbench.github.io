"""Ghidra 12.2 / PyGhidra headless postScript for FirmTriage.

Encodes real-world Ghidra 12.2 + PyGhidra scripting constraints:
1. Configuration is read exclusively from environment variables
   (``FIRMTRIAGE_OUT``, ``FIRMTRIAGE_BASE``, ``FIRMTRIAGE_TOP_K``,
   ``FIRMTRIAGE_SINKS``). PyGhidra does NOT inject an ``args`` global even
   when ``script_args=`` is passed to ``pyghidra.run_script``.
2. Local and module variables intentionally avoid reserved PyGhidraScript
   attribute names (``state``, ``monitor``, ``out``, ``err``,
   ``currentProgram``, ``currentAddress``, ``currentLocation``,
   ``currentSelection``, ``currentHighlight``) to avoid Java
   ``ClassCastException`` errors when assigning to script globals.
3. Uses Ghidra 12.2 API signatures:
   - ``imageBase.getOffset()`` instead of ``.longValue()``
   - ``CreateFunctionCmd(addr)`` instead of ``CreateFunctionCmd(True)``
   - ``DisassembleCommand(...).applyTo(...)`` returning a ``bool``
   - ``DecompInterface()`` with ``openProgram`` / ``decompileFunction`` / ``dispose``

Safe to import in plain Python (outside Ghidra) for unit testing helper logic;
Ghidra execution triggers automatically only when ``currentProgram`` is present
in globals.
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

DEFAULT_SINKS: tuple[str, ...] = (
    "strcpy",
    "strncpy",
    "strcat",
    "strncat",
    "sprintf",
    "vsprintf",
    "snprintf",
    "gets",
    "scanf",
    "sscanf",
    "memcpy",
    "memmove",
    "system",
    "popen",
    "execve",
    "execl",
    "execlp",
    "dlopen",
    "chmod",
    "chown",
    "mktemp",
    "tmpnam",
)

_FILENAME_SAFE_RE = re.compile(r"[^A-Za-z0-9_.-]+")


def parse_sink_list(raw_sinks: str | None) -> list[str]:
    """Parse comma-separated sink names from ``FIRMTRIAGE_SINKS``."""
    if not raw_sinks or not raw_sinks.strip():
        return list(DEFAULT_SINKS)
    parsed: list[str] = []
    seen: set[str] = set()
    for item in raw_sinks.split(","):
        cleaned = item.strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            parsed.append(cleaned)
    return parsed or list(DEFAULT_SINKS)


def normalize_symbol_name(symbol_name: str) -> str:
    """Normalize thunk/import/linker prefixes for sink matching."""
    cleaned = symbol_name.strip()
    if "::" in cleaned:
        cleaned = cleaned.rsplit("::", 1)[-1]
    for prefix in ("thunk_", "EXTERNAL_", "imp_", "__imp_", "__isoc99_", "_"):
        if cleaned.startswith(prefix) and len(cleaned) > len(prefix):
            cleaned = cleaned[len(prefix) :]
    if "@" in cleaned:
        cleaned = cleaned.split("@", 1)[0]
    return cleaned.lstrip("_")


def match_sink_name(symbol_name: str, sink_set: set[str]) -> str | None:
    """Return the matched canonical sink name, or ``None`` if unmatched."""
    if not symbol_name:
        return None
    if symbol_name in sink_set:
        return symbol_name
    normalized = normalize_symbol_name(symbol_name)
    if normalized in sink_set:
        return normalized
    lowered = normalized.lower()
    if lowered in sink_set:
        return lowered
    return None


def score_function(
    *,
    sink_hits: list[str],
    in_degree: int,
    out_degree: int,
    size_bytes: int,
) -> int:
    """Compute a deterministic triage priority score for a function."""
    unique_sinks = len(set(sink_hits))
    call_component = min(max(in_degree, 0) + max(out_degree, 0), 50) * 3
    size_component = min(max(size_bytes, 0) // 64, 40)
    return (len(sink_hits) * 100) + (unique_sinks * 50) + call_component + size_component


def rank_functions(records: list[dict[str, Any]], top_k: int = 20) -> list[dict[str, Any]]:
    """Score and rank function metadata records descending by triage priority."""
    enriched: list[dict[str, Any]] = []
    for rec in records:
        sink_hits = list(rec.get("sink_hits", []))
        in_deg = int(rec.get("in_degree", 0))
        out_deg = int(rec.get("out_degree", 0))
        size_b = int(rec.get("size_bytes", 0))
        item = dict(rec)
        item["sink_hits"] = sink_hits
        item["score"] = score_function(
            sink_hits=sink_hits,
            in_degree=in_deg,
            out_degree=out_deg,
            size_bytes=size_b,
        )
        enriched.append(item)

    enriched.sort(
        key=lambda r: (
            -int(r["score"]),
            -len(r["sink_hits"]),
            -int(r.get("size_bytes", 0)),
            str(r.get("entry", "")),
        )
    )
    limit = max(int(top_k), 0)
    return enriched[:limit] if limit > 0 else []


def sanitize_filename(name: str, max_len: int = 64) -> str:
    """Convert a function name into a portable, safe filename component."""
    safe = _FILENAME_SAFE_RE.sub("_", name or "func").strip("._")
    if not safe:
        safe = "func"
    return safe[:max_len]


def _parse_base_address(raw_base: str | None) -> int | None:
    if not raw_base:
        return None
    cleaned = raw_base.strip().lower()
    if not cleaned or cleaned == "auto":
        return None
    return int(cleaned, 0)


def _discover_raw_functions(ft_prog: Any, ft_task_mon: Any) -> None:
    """Best-effort disassembly + function creation for raw firmware blobs."""
    from ghidra.app.cmd.disassemble import DisassembleCommand
    from ghidra.app.cmd.function import CreateFunctionCmd

    ft_fm = ft_prog.getFunctionManager()
    if ft_fm.getFunctionCount() > 0:
        return

    ft_mem = ft_prog.getMemory()
    for ft_block in ft_mem.getBlocks():
        if not ft_block.isInitialized():
            continue
        ft_start = ft_block.getStart()
        ft_dis_cmd = DisassembleCommand(ft_start, None, True)
        # Ghidra 12: applyTo returns bool (not a Status object).
        ft_dis_ok = bool(ft_dis_cmd.applyTo(ft_prog, ft_task_mon))
        if ft_dis_ok:
            ft_fn_cmd = CreateFunctionCmd(ft_start)
            ft_fn_cmd.applyTo(ft_prog, ft_task_mon)


def _run_pyghidra_post() -> dict[str, Any]:
    """Execute FirmTriage analysis inside a Ghidra 12.2 PyGhidraScript context."""
    from ghidra.app.decompiler import DecompInterface
    from ghidra.util.task import TaskMonitor

    ft_prog = globals()["currentProgram"]
    ft_to_addr = globals()["toAddr"]
    ft_task_mon = TaskMonitor.DUMMY

    ft_out_dir = Path(os.environ.get("FIRMTRIAGE_OUT", "./firmtriage-ghidra-out")).resolve()
    ft_decompiled_dir = ft_out_dir / "decompiled"
    ft_decompiled_dir.mkdir(parents=True, exist_ok=True)

    ft_top_k_raw = os.environ.get("FIRMTRIAGE_TOP_K", "20").strip()
    try:
        ft_top_k = max(1, int(ft_top_k_raw))
    except ValueError:
        ft_top_k = 20

    ft_sinks = parse_sink_list(os.environ.get("FIRMTRIAGE_SINKS"))
    ft_sink_set = set(ft_sinks) | {s.lower() for s in ft_sinks}

    # Optional base address rebase (Ghidra 12: use getOffset(), NOT longValue()).
    ft_requested_base = _parse_base_address(os.environ.get("FIRMTRIAGE_BASE"))
    ft_current_base = int(ft_prog.getImageBase().getOffset())
    if ft_requested_base is not None and ft_current_base != ft_requested_base:
        ft_prog.setImageBase(ft_to_addr(ft_requested_base), True)
        ft_current_base = int(ft_prog.getImageBase().getOffset())

    _discover_raw_functions(ft_prog, ft_task_mon)

    ft_fm = ft_prog.getFunctionManager()
    ft_ref_mgr = ft_prog.getReferenceManager()
    ft_sym_tbl = ft_prog.getSymbolTable()

    ft_func_objs: dict[str, Any] = {}
    ft_records: list[dict[str, Any]] = []
    ft_sink_xref_counts: dict[str, int] = {}

    ft_iter = ft_fm.getFunctions(True)
    while ft_iter.hasNext():
        ft_fn = ft_iter.next()
        if ft_fn.isExternal() or ft_fn.isThunk():
            continue

        ft_entry = ft_fn.getEntryPoint()
        ft_entry_hex = f"0x{int(ft_entry.getOffset()):x}"
        ft_name = str(ft_fn.getName())
        ft_body = ft_fn.getBody()
        ft_size = int(ft_body.getNumAddresses())

        ft_called = ft_fn.getCalledFunctions(ft_task_mon)
        ft_callers = ft_fn.getCallingFunctions(ft_task_mon)
        ft_out_deg = int(ft_called.size()) if ft_called is not None else 0
        ft_in_deg = int(ft_callers.size()) if ft_callers is not None else 0

        ft_hits: list[str] = []
        if ft_called is not None:
            for ft_callee in ft_called:
                ft_matched = match_sink_name(str(ft_callee.getName()), ft_sink_set)
                if ft_matched:
                    ft_hits.append(ft_matched)
                    ft_sink_xref_counts[ft_matched] = ft_sink_xref_counts.get(ft_matched, 0) + 1

        # Also inspect symbol references inside the function body for indirect/import calls.
        ft_ref_iter = ft_ref_mgr.getReferenceIterator(ft_entry)
        ft_seen_targets: set[int] = set()
        while ft_ref_iter.hasNext():
            ft_ref = ft_ref_iter.next()
            ft_from = ft_ref.getFromAddress()
            if not ft_body.contains(ft_from):
                if ft_from.compareTo(ft_body.getMaxAddress()) > 0:
                    break
                continue
            ft_to = ft_ref.getToAddress()
            ft_to_off = int(ft_to.getOffset())
            if ft_to_off in ft_seen_targets:
                continue
            ft_seen_targets.add(ft_to_off)
            ft_sym = ft_sym_tbl.getPrimarySymbol(ft_to)
            if ft_sym is not None:
                ft_matched_sym = match_sink_name(str(ft_sym.getName()), ft_sink_set)
                if ft_matched_sym and ft_matched_sym not in ft_hits:
                    ft_hits.append(ft_matched_sym)
                    ft_sink_xref_counts[ft_matched_sym] = (
                        ft_sink_xref_counts.get(ft_matched_sym, 0) + 1
                    )

        ft_func_objs[ft_entry_hex] = ft_fn
        ft_records.append(
            {
                "name": ft_name,
                "entry": ft_entry_hex,
                "size_bytes": ft_size,
                "in_degree": ft_in_deg,
                "out_degree": ft_out_deg,
                "sink_hits": ft_hits,
            }
        )

    ft_ranked = rank_functions(ft_records, top_k=ft_top_k)

    ft_decomp = DecompInterface()
    ft_decompiled_count = 0
    try:
        ft_decomp.openProgram(ft_prog)
        for ft_rank_idx, ft_item in enumerate(ft_ranked, start=1):
            ft_entry_key = ft_item["entry"]
            ft_target_fn = ft_func_objs.get(ft_entry_key)
            ft_item["decompiled_file"] = None
            if ft_target_fn is None:
                continue

            ft_res = ft_decomp.decompileFunction(ft_target_fn, 60, ft_task_mon)
            if (
                ft_res is None
                or not ft_res.decompileCompleted()
                or ft_res.getDecompiledFunction() is None
            ):
                continue

            ft_c_code = str(ft_res.getDecompiledFunction().getC())
            ft_fname = (
                f"{ft_rank_idx:02d}_{sanitize_filename(ft_item['name'])}_{ft_entry_key}.c"
            )
            ft_c_path = ft_decompiled_dir / ft_fname
            ft_header = (
                f"// FirmTriage Decompiled Function #{ft_rank_idx}\n"
                f"// Name: {ft_item['name']}\n"
                f"// Entry: {ft_entry_key}\n"
                f"// Size: {ft_item['size_bytes']} bytes\n"
                f"// Score: {ft_item['score']} | Sinks: {', '.join(ft_item['sink_hits']) or 'none'}\n\n"
            )
            ft_c_path.write_text(ft_header + ft_c_code, encoding="utf-8")
            ft_item["decompiled_file"] = f"decompiled/{ft_fname}"
            ft_decompiled_count += 1
    finally:
        ft_decomp.dispose()

    ft_summary: dict[str, Any] = {
        "schema_version": "1.0",
        "program_name": str(ft_prog.getName()),
        "language_id": str(ft_prog.getLanguageID()),
        "compiler_spec": str(ft_prog.getCompilerSpec().getCompilerSpecID()),
        "image_base": f"0x{ft_current_base:x}",
        "total_functions": len(ft_records),
        "top_k": ft_top_k,
        "decompiled_count": ft_decompiled_count,
        "sink_names_checked": ft_sinks,
        "sink_xref_counts": dict(sorted(ft_sink_xref_counts.items())),
        "functions": ft_ranked,
    }

    ft_summary_path = ft_out_dir / "summary.json"
    ft_summary_path.write_text(json.dumps(ft_summary, indent=2) + "\n", encoding="utf-8")
    return ft_summary


if "currentProgram" in globals():
    _run_pyghidra_post()
