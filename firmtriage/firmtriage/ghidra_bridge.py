"""Headless PyGhidra 12.2 bridge for FirmTriage.

Provides safe environment detection (never crashes when Ghidra/Java/PyGhidra
are absent) and a clean subprocess runner for ``pyghidra_post.py`` that:
- Always uses a fresh temporary Ghidra project directory (auto-cleaned on exit)
  so stale imported binaries are never silently reused.
- Passes configuration strictly via environment variables.
- Tolerates PyGhidra's cosmetic ``Java slot is null`` JVM shutdown error by
  verifying ``summary.json`` output directly.
"""

from __future__ import annotations

import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Iterable

_JAVA_VERSION_RE = re.compile(r'version\s+"(\d+)(?:\.(\d+))?')
_GHIDRA_VERSION_RE = re.compile(r"application\.version\s*=\s*([0-9]+(?:\.[0-9]+)*)")

_DRIVER_CODE = """\
import os
import sys
import pyghidra

binary = os.environ["FIRMTRIAGE_BINARY"]
script = os.environ["FIRMTRIAGE_SCRIPT"]
proj_dir = os.environ["FIRMTRIAGE_PROJ_DIR"]
proj_name = os.environ["FIRMTRIAGE_PROJ_NAME"]
lang = os.environ.get("FIRMTRIAGE_LANG", "").strip()

pyghidra.start()
kwargs = {
    "project_location": proj_dir,
    "project_name": proj_name,
}
if lang and lang.lower() != "auto":
    kwargs["lang"] = lang

pyghidra.run_script(binary, script, **kwargs)
"""


def _parse_java_major(version_output: str) -> int | None:
    match = _JAVA_VERSION_RE.search(version_output)
    if not match:
        return None
    first = int(match.group(1))
    if first == 1 and match.group(2):
        return int(match.group(2))
    return first


def _read_ghidra_version(install_dir: Path) -> str | None:
    props = install_dir / "Ghidra" / "application.properties"
    if not props.is_file():
        return None
    try:
        text = props.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return None
    match = _GHIDRA_VERSION_RE.search(text)
    return match.group(1) if match else None


def _parse_version_tuple(version_str: str | None) -> tuple[int, ...]:
    if not version_str:
        return ()
    parts: list[int] = []
    for token in version_str.split("."):
        if token.isdigit():
            parts.append(int(token))
        else:
            break
    return tuple(parts)


def _probe_java(java_home: str | None) -> tuple[str | None, int | None, str | None]:
    java_bin: str | None = None
    if java_home:
        candidate = Path(java_home) / "bin" / "java"
        if candidate.is_file():
            java_bin = str(candidate)
    if java_bin is None:
        java_bin = shutil.which("java")
    if java_bin is None:
        return None, None, None

    try:
        proc = subprocess.run(
            [java_bin, "-version"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return java_bin, None, None

    combined = (proc.stderr or "") + "\n" + (proc.stdout or "")
    first_line = next((ln.strip() for ln in combined.splitlines() if ln.strip()), None)
    return java_bin, _parse_java_major(combined), first_line


def _probe_pyghidra(python_executable: str | None = None) -> bool:
    if not python_executable or Path(python_executable).resolve() == Path(sys.executable).resolve():
        try:
            return importlib.util.find_spec("pyghidra") is not None
        except (ImportError, ValueError):
            return False

    try:
        proc = subprocess.run(
            [python_executable, "-c", "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('pyghidra') else 1)"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        return proc.returncode == 0
    except (OSError, subprocess.SubprocessError):
        return False


def detect_ghidra_env(*, python_executable: str | None = None) -> dict[str, Any]:
    """Inspect local Ghidra, JDK, and PyGhidra availability without crashing.

    Returns a dictionary containing detected paths, versions, a ``ready`` flag,
    any ``issues``, and a crisp actionable ``setup_hint``.
    """
    ghidra_dir_env = os.environ.get("GHIDRA_INSTALL_DIR", "").strip()
    java_home_env = os.environ.get("JAVA_HOME", "").strip()

    issues: list[str] = []
    ghidra_valid = False
    ghidra_version: str | None = None

    if not ghidra_dir_env:
        issues.append("GHIDRA_INSTALL_DIR is not set.")
    else:
        ghidra_path = Path(ghidra_dir_env)
        if not ghidra_path.is_dir():
            issues.append(f"GHIDRA_INSTALL_DIR does not exist: {ghidra_dir_env}")
        else:
            has_launcher = (ghidra_path / "ghidraRun").exists() or (
                ghidra_path / "support" / "analyzeHeadless"
            ).exists()
            if not has_launcher:
                issues.append(
                    f"GHIDRA_INSTALL_DIR does not look like a Ghidra install: {ghidra_dir_env}"
                )
            else:
                ghidra_valid = True
                ghidra_version = _read_ghidra_version(ghidra_path)

    version_tuple = _parse_version_tuple(ghidra_version)
    required_jdk = 25 if not version_tuple or version_tuple >= (12, 2) else 21

    java_bin, java_major, java_raw = _probe_java(java_home_env or None)
    java_ok = False
    if java_bin is None:
        issues.append(f"Java executable not found in JAVA_HOME or PATH (need JDK >= {required_jdk}).")
    elif java_major is None:
        issues.append(f"Could not determine Java version from {java_bin}.")
    elif java_major < required_jdk:
        issues.append(
            f"Detected JDK {java_major}, but Ghidra {ghidra_version or '12.x'} requires JDK >= {required_jdk}."
        )
    else:
        java_ok = True

    pyghidra_ok = _probe_pyghidra(python_executable)
    if not pyghidra_ok:
        issues.append("Python package 'pyghidra' is not importable in the active interpreter.")

    ready = ghidra_valid and java_ok and pyghidra_ok
    if ready:
        setup_hint = "PyGhidra headless environment is ready."
    else:
        setup_hint = (
            "To enable headless Ghidra 12.2 decompilation:\n"
            "  1. Install Ghidra 12.2+ and set: export GHIDRA_INSTALL_DIR=/opt/ghidra_12.2_PUBLIC\n"
            "  2. Install Temurin JDK 25+ (JDK 21 is rejected by Ghidra 12.2) and set:\n"
            "     export JAVA_HOME=/opt/jdk-25 && export PATH=\"$JAVA_HOME/bin:$PATH\"\n"
            "  3. Install PyGhidra in your venv: pip install pyghidra"
        )

    return {
        "ready": ready,
        "ghidra_install_dir": ghidra_dir_env or None,
        "ghidra_valid": ghidra_valid,
        "ghidra_version": ghidra_version,
        "java_home": java_home_env or None,
        "java_bin": java_bin,
        "java_version_major": java_major,
        "java_version_raw": java_raw,
        "required_jdk_major": required_jdk,
        "pyghidra_available": pyghidra_ok,
        "issues": issues,
        "setup_hint": setup_hint,
    }


def _tail(text: str, max_chars: int = 2000) -> str:
    if len(text) <= max_chars:
        return text
    return text[-max_chars:]


def run_pyghidra_triage(
    binary_path: str | os.PathLike[str],
    out_dir: str | os.PathLike[str] | None = None,
    *,
    lang: str = "ARM:LE:32:v8",
    image_base: str = "auto",
    base: str | None = None,
    top_k: int = 20,
    timeout_s: int = 300,
    sinks: Iterable[str] | None = None,
    python_executable: str | None = None,
) -> dict[str, Any]:
    """Run ``pyghidra_post.py`` headlessly against ``binary_path``.

    Uses a fresh temporary Ghidra project directory that is removed automatically
    upon exit. Verifies ``summary.json`` rather than relying solely on the JVM
    exit code, safely tolerating PyGhidra's cosmetic ``Java slot is null``
    shutdown error.
    """
    bin_path = Path(binary_path).expanduser().resolve()
    if not bin_path.exists():
        raise FileNotFoundError(f"Binary not found: {bin_path}")
    if not bin_path.is_file():
        raise ValueError(f"Target path is not a regular file: {bin_path}")

    effective_base = base if (base is not None and image_base == "auto") else image_base

    py_exe = python_executable or sys.executable
    env_status = detect_ghidra_env(python_executable=py_exe)
    if not env_status["ready"]:
        return {
            "ok": False,
            "error": "ghidra_env_not_ready",
            "env": env_status,
            "summary_path": None,
            "summary": None,
        }

    resolved_out = (
        Path(out_dir).expanduser().resolve()
        if out_dir is not None
        else Path.cwd() / f"{bin_path.name}.ghidra-out"
    )
    out_path = resolved_out
    out_path.mkdir(parents=True, exist_ok=True)
    summary_path = out_path / "summary.json"
    if summary_path.exists():
        summary_path.unlink()

    post_script = Path(__file__).resolve().with_name("pyghidra_post.py")
    if not post_script.is_file():
        raise FileNotFoundError(f"Post-script missing: {post_script}")

    with tempfile.TemporaryDirectory(prefix="firmtriage-ghidra-proj-") as tmp_proj_dir:
        sub_env = os.environ.copy()
        sub_env["FIRMTRIAGE_BINARY"] = str(bin_path)
        sub_env["FIRMTRIAGE_SCRIPT"] = str(post_script)
        sub_env["FIRMTRIAGE_PROJ_DIR"] = tmp_proj_dir
        sub_env["FIRMTRIAGE_PROJ_NAME"] = "firmtriage_tmp"
        sub_env["FIRMTRIAGE_LANG"] = lang or ""
        sub_env["FIRMTRIAGE_OUT"] = str(out_path)
        sub_env["FIRMTRIAGE_BASE"] = str(effective_base)
        sub_env["FIRMTRIAGE_TOP_K"] = str(max(1, int(top_k)))
        if sinks is not None:
            sub_env["FIRMTRIAGE_SINKS"] = ",".join(str(s).strip() for s in sinks if str(s).strip())

        try:
            proc = subprocess.run(
                [py_exe, "-c", _DRIVER_CODE],
                env=sub_env,
                capture_output=True,
                text=True,
                timeout=timeout_s,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            return {
                "ok": False,
                "error": f"pyghidra_timeout_after_{timeout_s}s",
                "summary_path": None,
                "summary": None,
                "stdout_tail": _tail((exc.stdout or "") if isinstance(exc.stdout, str) else ""),
                "stderr_tail": _tail((exc.stderr or "") if isinstance(exc.stderr, str) else ""),
            }

        combined_output = (proc.stdout or "") + "\n" + (proc.stderr or "")
        cosmetic_shutdown = proc.returncode != 0 and "Java slot is null" in combined_output

        if summary_path.is_file():
            try:
                summary_data = json.loads(summary_path.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError) as exc:
                return {
                    "ok": False,
                    "error": f"invalid_summary_json: {exc}",
                    "returncode": proc.returncode,
                    "summary_path": str(summary_path),
                    "summary": None,
                    "stdout_tail": _tail(proc.stdout or ""),
                    "stderr_tail": _tail(proc.stderr or ""),
                }

            return {
                "ok": True,
                "summary_path": str(summary_path),
                "summary": summary_data,
                "returncode": proc.returncode,
                "cosmetic_shutdown_error": cosmetic_shutdown,
                "stdout_tail": _tail(proc.stdout or ""),
                "stderr_tail": _tail(proc.stderr or ""),
            }

        return {
            "ok": False,
            "error": f"pyghidra_failed_rc_{proc.returncode}",
            "returncode": proc.returncode,
            "cosmetic_shutdown_error": cosmetic_shutdown,
            "summary_path": None,
            "summary": None,
            "stdout_tail": _tail(proc.stdout or ""),
            "stderr_tail": _tail(proc.stderr or ""),
        }
