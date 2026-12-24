"""FirmTriage — zero-dependency binary & firmware static triage toolkit."""

from __future__ import annotations

from .diff_engine import diff_binaries
from .report import render_diff_markdown, render_markdown_report, scan_binary

VERSION = "0.1.0"

__all__ = [
    "VERSION",
    "scan_binary",
    "diff_binaries",
    "render_markdown_report",
    "render_diff_markdown",
]
