"""Zero-dependency JSON-RPC 2.0 stdio MCP server for FirmTriage.

Uses Python 3.10+ stdlib only. Exposes:
- ``handle_request(req: dict) -> dict | None`` for direct unit testing.
- ``serve_stdio(stdin=None, stdout=None) -> None`` for MCP clients
  (Claude Code, Codex CLI, Cursor, etc.).
"""

from __future__ import annotations

import json
import os
import stat
import sys
from pathlib import Path
from typing import Any, TextIO

from firmtriage.ghidra_bridge import detect_ghidra_env

PROTOCOL_VERSION = "2025-11-25"
SUPPORTED_PROTOCOL_VERSIONS = ("2024-11-05", "2025-03-26", "2025-06-18", PROTOCOL_VERSION)
DEFAULT_MAX_BINARY_BYTES = 128 * 1024 * 1024  # 128 MiB OOM guard

_MAX_LIST_ITEMS = 50  # per list in scan_secrets_and_sinks

TOOLS: list[dict[str, Any]] = [
    {
        "name": "triage_binary",
        "description": (
            "Run static firmware/ELF triage on a local binary and return a "
            "token-budgeted Markdown report (architecture, hardening, entropy, "
            "embedded signatures, strings, and sinks)."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Path to an existing regular binary or firmware image (max 128 MB).",
                },
                "token_budget": {
                    "type": "integer",
                    "description": "Approximate token cap for the returned Markdown report.",
                    "default": 3000,
                    "minimum": 200,
                    "maximum": 32000,
                },
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "diff_binaries",
        "description": (
            "Diff two firmware or ELF binaries (old -> new) and return a "
            "token-budgeted Markdown security delta report with risk score."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "old_path": {
                    "type": "string",
                    "description": "Path to the baseline/older binary.",
                },
                "new_path": {
                    "type": "string",
                    "description": "Path to the updated/newer binary.",
                },
                "token_budget": {
                    "type": "integer",
                    "description": "Approximate token cap for the returned Markdown diff.",
                    "default": 3000,
                    "minimum": 200,
                    "maximum": 32000,
                },
            },
            "required": ["old_path", "new_path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "scan_secrets_and_sinks",
        "description": (
            "Extract security-focused indicators from a binary: dangerous API sinks, "
            "URLs, hardcoded secret/credential hints, hardening flags, and embedded signatures."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {
                    "type": "string",
                    "description": "Path to an existing regular binary or firmware image (max 128 MB).",
                },
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "check_ghidra_env",
        "description": (
            "Check whether Ghidra 12.2, JDK 25+, and PyGhidra are installed and "
            "configured for headless decompilation."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {},
            "additionalProperties": False,
        },
    },
]


def _get_max_binary_bytes() -> int:
    raw = os.environ.get("FIRMTRIAGE_MAX_BYTES", "").strip()
    if raw.isdigit():
        return max(1024, int(raw))
    return DEFAULT_MAX_BINARY_BYTES


def validate_binary_path(path_value: Any, *, max_bytes: int | None = None) -> Path:
    """Strictly validate that ``path_value`` is a readable regular file within size cap."""
    if not isinstance(path_value, str) or not path_value.strip():
        raise ValueError("Path must be a non-empty string.")
    if "\x00" in path_value:
        raise ValueError("Path contains invalid NUL byte.")

    resolved = Path(path_value).expanduser().resolve()
    try:
        st = resolved.stat()
    except FileNotFoundError as exc:
        raise ValueError(f"File does not exist: {resolved}") from exc
    except OSError as exc:
        raise ValueError(f"Unable to stat path '{resolved}': {exc}") from exc

    if not stat.S_ISREG(st.st_mode):
        raise ValueError(f"Path must be a regular file: {resolved}")

    limit = _get_max_binary_bytes() if max_bytes is None else max_bytes
    if st.st_size > limit:
        raise ValueError(
            f"File size ({st.st_size} bytes) exceeds maximum allowed limit ({limit} bytes)."
        )

    if not os.access(resolved, os.R_OK):
        raise ValueError(f"File is not readable: {resolved}")

    return resolved


def _parse_token_budget(value: Any, default: int = 3000) -> int:
    if value is None:
        return default
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError("token_budget must be an integer.")
    if value < 200 or value > 32000:
        raise ValueError("token_budget must be between 200 and 32000.")
    return value


def _get_core_api():
    import firmtriage

    return firmtriage


def _tool_triage_binary(arguments: dict[str, Any]) -> str:
    ft = _get_core_api()
    valid_path = validate_binary_path(arguments.get("path"))
    budget = _parse_token_budget(arguments.get("token_budget"), default=3000)
    triage = ft.scan_binary(str(valid_path))
    return ft.render_markdown_report(triage, token_budget=budget)


def _tool_diff_binaries(arguments: dict[str, Any]) -> str:
    ft = _get_core_api()
    old_path = validate_binary_path(arguments.get("old_path"))
    new_path = validate_binary_path(arguments.get("new_path"))
    budget = _parse_token_budget(arguments.get("token_budget"), default=3000)
    diff = ft.diff_binaries(str(old_path), str(new_path))
    return ft.render_diff_markdown(diff, token_budget=budget)


def _tool_scan_secrets_and_sinks(arguments: dict[str, Any]) -> str:
    ft = _get_core_api()
    valid_path = validate_binary_path(arguments.get("path"))
    triage = ft.scan_binary(str(valid_path))
    payload = {
        "path": triage.get("path", str(valid_path)),
        "size_bytes": triage.get("size_bytes"),
        "sha256": triage.get("sha256"),
        "format": triage.get("format"),
        "arch": triage.get("arch"),
        "hardening": triage.get("hardening"),
        "imports": triage.get("imports"),
        "embedded_signatures": triage.get("embedded_signatures"),
        "strings": triage.get("strings"),
    }
    omitted: dict[str, int] = {}

    def _short(name: str, items: list[Any]) -> list[Any]:
        if len(items) > _MAX_LIST_ITEMS:
            omitted[name] = len(items) - _MAX_LIST_ITEMS
        return items[:_MAX_LIST_ITEMS]

    payload["imports"] = _short("imports", payload["imports"] or [])
    payload["strings"] = {
        key: _short(key, value) if isinstance(value, list) else value
        for key, value in (payload["strings"] or {}).items()
    }
    payload["omitted"] = omitted
    return json.dumps(payload, indent=2)


def _tool_check_ghidra_env(_arguments: dict[str, Any]) -> str:
    return json.dumps(detect_ghidra_env(), indent=2)


_TOOL_DISPATCH = {
    "triage_binary": _tool_triage_binary,
    "diff_binaries": _tool_diff_binaries,
    "scan_secrets_and_sinks": _tool_scan_secrets_and_sinks,
    "check_ghidra_env": _tool_check_ghidra_env,
}


def _jsonrpc_result(req_id: Any, result: dict[str, Any]) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": req_id, "result": result}


def _jsonrpc_error(req_id: Any, code: int, message: str) -> dict[str, Any]:
    return {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": code, "message": message},
    }


def handle_request(req: dict[str, Any]) -> dict[str, Any] | None:
    """Process a single JSON-RPC 2.0 MCP request and return a response or ``None``.

    Notifications (requests without an ``id`` or ``notifications/*``) return ``None``.
    """
    if not isinstance(req, dict):
        return _jsonrpc_error(None, -32600, "Invalid Request: expected JSON object.")

    req_id = req.get("id")
    has_id = "id" in req
    method = req.get("method")
    params = req.get("params") or {}

    if not isinstance(method, str) or not method:
        return _jsonrpc_error(req_id, -32600, "Invalid Request: missing 'method'.")

    if method == "notifications/initialized" or (method.startswith("notifications/") and not has_id):
        return None

    if not has_id:
        # Unknown notification: per JSON-RPC 2.0, do not reply.
        return None

    if not isinstance(params, dict):
        return _jsonrpc_error(req_id, -32602, "Invalid params: expected object.")

    if method == "initialize":
        ft = _get_core_api()
        client_proto = params.get("protocolVersion")
        negotiated = client_proto if client_proto in SUPPORTED_PROTOCOL_VERSIONS else PROTOCOL_VERSION
        return _jsonrpc_result(
            req_id,
            {
                "protocolVersion": negotiated,
                "capabilities": {"tools": {}},
                "serverInfo": {
                    "name": "firmtriage",
                    "version": getattr(ft, "VERSION", "0.1.0"),
                },
            },
        )

    if method == "ping":
        return _jsonrpc_result(req_id, {})

    if method == "tools/list":
        return _jsonrpc_result(req_id, {"tools": TOOLS})

    if method == "tools/call":
        tool_name = params.get("name")
        arguments = params.get("arguments")
        if arguments is None:
            arguments = {}
        if not isinstance(tool_name, str) or tool_name not in _TOOL_DISPATCH:
            return _jsonrpc_error(req_id, -32602, f"Unknown tool: {tool_name!r}")
        if not isinstance(arguments, dict):
            return _jsonrpc_error(req_id, -32602, "Tool arguments must be a JSON object.")

        handler = _TOOL_DISPATCH[tool_name]
        try:
            text_out = handler(arguments)
        except Exception as exc:  # noqa: BLE001
            return _jsonrpc_result(
                req_id,
                {
                    "content": [{"type": "text", "text": f"Error: {exc}"}],
                    "isError": True,
                },
            )

        return _jsonrpc_result(
            req_id,
            {
                "content": [{"type": "text", "text": text_out}],
                "isError": False,
            },
        )

    return _jsonrpc_error(req_id, -32601, f"Method not found: {method}")


def serve_stdio(stdin: TextIO | None = None, stdout: TextIO | None = None) -> None:
    """Serve newline-delimited JSON-RPC 2.0 MCP messages over stdio."""
    in_stream = sys.stdin if stdin is None else stdin
    out_stream = sys.stdout if stdout is None else stdout

    for stream in (in_stream, out_stream):
        if hasattr(stream, "reconfigure"):
            # One bad byte must become a parse error, not end the server.
            stream.reconfigure(encoding="utf-8", errors="replace")

    for raw_line in in_stream:
        line = raw_line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except (ValueError, RecursionError) as exc:
            resp = _jsonrpc_error(None, -32700, f"Parse error: {exc}")
            out_stream.write(json.dumps(resp, separators=(",", ":")) + "\n")
            out_stream.flush()
            continue

        resp: Any
        if isinstance(req, list) and req:  # JSON-RPC batch (MCP 2025-03-26)
            resp = [r for r in map(handle_request, req) if r is not None] or None
        else:
            resp = handle_request(req)
        if resp is not None:
            out_stream.write(json.dumps(resp, separators=(",", ":")) + "\n")
            out_stream.flush()


if __name__ == "__main__":
    serve_stdio()
