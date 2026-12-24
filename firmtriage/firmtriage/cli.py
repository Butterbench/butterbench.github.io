"""Command-line interface for FirmTriage."""

from __future__ import annotations

import argparse
import inspect
import json
import sys
from pathlib import Path
from typing import Any

from .diff_engine import diff_binaries
from .report import render_diff_markdown, render_markdown_report, scan_binary


def _emit_output(text: str, out_path: str | None) -> None:
    if out_path:
        dest = Path(out_path)
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text + ("\n" if not text.endswith("\n") else ""), encoding="utf-8")
    else:
        sys.stdout.write(text + ("\n" if not text.endswith("\n") else ""))


def _cmd_scan(args: argparse.Namespace) -> int:
    target = Path(args.file)
    if not target.is_file():
        sys.stderr.write(f"firmtriage: file not found: {target}\n")
        return 1
    triage = scan_binary(target)
    if args.json:
        output = json.dumps(triage, indent=2)
    else:
        output = render_markdown_report(triage, token_budget=args.token_budget)
    _emit_output(output, args.out)
    return 0


def _cmd_diff(args: argparse.Namespace) -> int:
    old_p = Path(args.old)
    new_p = Path(args.new)
    for p in (old_p, new_p):
        if not p.is_file():
            sys.stderr.write(f"firmtriage: file not found: {p}\n")
            return 1
    diff = diff_binaries(old_p, new_p)
    if args.json:
        output = json.dumps(diff, indent=2)
    else:
        output = render_diff_markdown(diff, token_budget=args.token_budget)
    _emit_output(output, args.out)
    return 0


def _invoke_ghidra_bridge(fn: Any, args: argparse.Namespace) -> Any:
    """Call run_pyghidra_triage adapting smoothly to its signature."""
    sig = inspect.signature(fn)
    params = sig.parameters
    kwargs: dict[str, Any] = {}

    if "lang" in params:
        kwargs["lang"] = args.lang
    elif "language" in params:
        kwargs["language"] = args.lang

    if "base" in params:
        kwargs["base"] = args.base
    elif "base_addr" in params:
        kwargs["base_addr"] = args.base
    elif "base_address" in params:
        kwargs["base_address"] = args.base

    if "top_k" in params:
        kwargs["top_k"] = args.top_k

    if args.out is not None:
        if "out_dir" in params:
            kwargs["out_dir"] = args.out
        elif "out" in params:
            kwargs["out"] = args.out
        elif "output_dir" in params:
            kwargs["output_dir"] = args.out

    return fn(args.file, **kwargs)


def _cmd_ghidra(args: argparse.Namespace) -> int:
    target = Path(args.file)
    if not target.is_file():
        sys.stderr.write(f"firmtriage: file not found: {target}\n")
        return 1
    try:
        from .ghidra_bridge import run_pyghidra_triage
    except ImportError as exc:
        sys.stderr.write(f"firmtriage: ghidra bridge unavailable: {exc}\n")
        return 1

    result = _invoke_ghidra_bridge(run_pyghidra_triage, args)
    if isinstance(result, str):
        sys.stdout.write(result + ("\n" if not result.endswith("\n") else ""))
    elif result is not None:
        sys.stdout.write(json.dumps(result, indent=2, default=str) + "\n")
        if isinstance(result, dict) and not result.get("ok", True):
            sys.stderr.write(f"firmtriage: ghidra triage failed: {result.get('error')}\n")
            return 1
    return 0


def _cmd_mcp(_args: argparse.Namespace) -> int:
    try:
        from .mcp_server import serve_stdio
    except ImportError as exc:
        sys.stderr.write(f"firmtriage: MCP server unavailable: {exc}\n")
        return 1
    serve_stdio()
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="firmtriage",
        description="FirmTriage: zero-dependency binary & firmware static triage toolkit.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # scan
    p_scan = sub.add_parser("scan", help="Scan a binary or raw firmware image.")
    p_scan.add_argument("file", help="Path to target binary or firmware blob.")
    p_scan.add_argument("--json", action="store_true", help="Output raw canonical JSON instead of Markdown.")
    p_scan.add_argument("--token-budget", type=int, default=4000, help="Target LLM token budget (~4 chars/token).")
    p_scan.add_argument("--out", default=None, help="Write report to FILE instead of stdout.")
    p_scan.set_defaults(func=_cmd_scan)

    # diff
    p_diff = sub.add_parser("diff", help="Diff two binaries or firmware versions.")
    p_diff.add_argument("old", help="Path to baseline (old) binary.")
    p_diff.add_argument("new", help="Path to updated (new) binary.")
    p_diff.add_argument("--json", action="store_true", help="Output structured JSON diff instead of Markdown.")
    p_diff.add_argument("--token-budget", type=int, default=4000, help="Target LLM token budget (~4 chars/token).")
    p_diff.add_argument("--out", default=None, help="Write report to FILE instead of stdout.")
    p_diff.set_defaults(func=_cmd_diff)

    # ghidra
    p_ghidra = sub.add_parser("ghidra", help="Run optional PyGhidra headless triage bridge.")
    p_ghidra.add_argument("file", help="Path to target binary or raw firmware image.")
    p_ghidra.add_argument("--lang", required=True, help="Ghidra processor language ID (e.g. ARM:LE:32:Cortex).")
    p_ghidra.add_argument("--base", default="auto", help="Base load address, e.g. 0x08000000 (default: auto, keep Ghidra's).")
    p_ghidra.add_argument("--top-k", type=int, default=20, help="Top-K functions to summarize (default: 20).")
    p_ghidra.add_argument("--out", default=None, help="Output directory for Ghidra triage artifacts.")
    p_ghidra.set_defaults(func=_cmd_ghidra)

    # mcp
    p_mcp = sub.add_parser("mcp", help="Start the FirmTriage MCP stdio server.")
    p_mcp.set_defaults(func=_cmd_mcp)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        # Reports contain non-ASCII characters; Windows pipes default to cp1252.
        sys.stdout.reconfigure(encoding="utf-8")
    try:
        return int(args.func(args))
    except OSError as exc:
        sys.stderr.write(f"firmtriage: {exc}\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
