"""Structural binary and firmware diff engine with heuristic risk scoring."""

from __future__ import annotations

from collections import Counter
from pathlib import Path
from typing import Any

from .report import scan_binary

_RELRO_RANK = {"none": 0, "partial": 1, "full": 2}
_HIGH_RISK_SINKS = frozenset({"system", "popen", "gets", "strcpy", "sprintf", "vsprintf"})
_CLEARTEXT_SCHEMES = ("http://", "telnet://", "ftp://", "mqtt://", "ws://")


def _diff_signatures(
    old_sigs: list[dict[str, Any]], new_sigs: list[dict[str, Any]]
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Multiset diff of embedded signatures by (kind, detail) so offset shifts don't cause noise."""
    old_counts = Counter((s["kind"], s["detail"]) for s in old_sigs)
    new_counts = Counter((s["kind"], s["detail"]) for s in new_sigs)

    added_need = new_counts - old_counts
    removed_need = old_counts - new_counts

    added: list[dict[str, Any]] = []
    for sig in new_sigs:
        key = (sig["kind"], sig["detail"])
        if added_need[key] > 0:
            added.append(sig)
            added_need[key] -= 1

    removed: list[dict[str, Any]] = []
    for sig in old_sigs:
        key = (sig["kind"], sig["detail"])
        if removed_need[key] > 0:
            removed.append(sig)
            removed_need[key] -= 1

    return added, removed


def _count_changed_bytes(old_path: str | Path, new_path: str | Path) -> tuple[int, int | None]:
    """Like ``cmp -l``: differing bytes in the common length, and the first difference."""
    changed = 0
    first: int | None = None
    pos = 0
    with open(old_path, "rb") as old_file, open(new_path, "rb") as new_file:
        while True:
            a, b = old_file.read(65536), new_file.read(65536)
            size = min(len(a), len(b))
            if size == 0:
                break
            a, b = a[:size], b[:size]
            if a != b:
                xor = (int.from_bytes(a, "big") ^ int.from_bytes(b, "big")).to_bytes(size, "big")
                changed += size - xor.count(0)
                if first is None:
                    first = pos + size - len(xor.lstrip(b"\0"))
            pos += size
    return changed, first


def diff_binaries(old_path: str | Path, new_path: str | Path) -> dict[str, Any]:
    """Compare two binaries/firmware images and compute structural deltas and heuristic risk score."""
    old = scan_binary(old_path)
    new = scan_binary(new_path)

    size_delta = int(new["size_bytes"]) - int(old["size_bytes"])
    entropy_delta = round(float(new["entropy"]["overall"]) - float(old["entropy"]["overall"]), 4)

    identical = old["sha256"] == new["sha256"]
    bytes_changed, first_difference = (0, None) if identical else _count_changed_bytes(old_path, new_path)

    # Sections diff
    old_secs = {s["name"]: s for s in old.get("sections", [])}
    new_secs = {s["name"]: s for s in new.get("sections", [])}

    sections_added = [new_secs[k] for k in sorted(new_secs.keys() - old_secs.keys())]
    sections_removed = [old_secs[k] for k in sorted(old_secs.keys() - new_secs.keys())]
    sections_changed: list[dict[str, Any]] = []
    for name in sorted(old_secs.keys() & new_secs.keys()):
        os_ = old_secs[name]
        ns_ = new_secs[name]
        s_delta = int(ns_["size"]) - int(os_["size"])
        e_delta = round(float(ns_["entropy"]) - float(os_["entropy"]), 4)
        if s_delta != 0 or os_["sha256"] != ns_["sha256"]:
            sections_changed.append(
                {
                    "name": name,
                    "old_size": int(os_["size"]),
                    "new_size": int(ns_["size"]),
                    "size_delta": s_delta,
                    "old_entropy": float(os_["entropy"]),
                    "new_entropy": float(ns_["entropy"]),
                    "entropy_delta": e_delta,
                }
            )

    # Symbols & imports diff
    old_syms = set(old.get("symbols", []))
    new_syms = set(new.get("symbols", []))
    symbols_added = sorted(new_syms - old_syms)
    symbols_removed = sorted(old_syms - new_syms)

    old_imps = set(old.get("imports", []))
    new_imps = set(new.get("imports", []))
    imports_added = sorted(new_imps - old_imps)
    imports_removed = sorted(old_imps - new_imps)

    # Hardening changes
    old_h = old.get("hardening") or {}
    new_h = new.get("hardening") or {}
    hardening_changes: list[dict[str, Any]] = []
    for feat in ("nx", "pie", "relro", "canary", "stripped"):
        ov = old_h.get(feat)
        nv = new_h.get(feat)
        if ov != nv:
            regression = False
            if feat in ("nx", "pie", "canary") and ov is True and nv is False:
                regression = True
            elif feat == "relro" and ov in _RELRO_RANK and nv in _RELRO_RANK:
                regression = _RELRO_RANK[nv] < _RELRO_RANK[ov]
            hardening_changes.append(
                {
                    "feature": feat,
                    "old": ov,
                    "new": nv,
                    "regression": regression,
                }
            )

    # Strings deltas: URLs & dangerous sinks
    old_urls = set(old.get("strings", {}).get("urls", []))
    new_urls = set(new.get("strings", {}).get("urls", []))
    urls_added = sorted(new_urls - old_urls)
    urls_removed = sorted(old_urls - new_urls)

    old_sinks = set(old.get("strings", {}).get("dangerous_sinks", []))
    new_sinks = set(new.get("strings", {}).get("dangerous_sinks", []))
    sinks_added = sorted(new_sinks - old_sinks)
    sinks_removed = sorted(old_sinks - new_sinks)

    old_secrets = set(old.get("strings", {}).get("potential_hardcoded_secrets", []))
    new_secrets = set(new.get("strings", {}).get("potential_hardcoded_secrets", []))
    secrets_added = sorted(new_secrets - old_secrets)

    # Embedded signatures diff
    signatures_added, signatures_removed = _diff_signatures(
        old.get("embedded_signatures", []),
        new.get("embedded_signatures", []),
    )

    # Heuristic risk scoring (0..100)
    score = 0
    reasons: list[str] = []

    for ch in hardening_changes:
        if not ch["regression"]:
            continue
        feat = ch["feature"]
        if feat == "nx":
            score += 25
            reasons.append("Hardening regression: NX disabled (executable stack)")
        elif feat == "canary":
            score += 20
            reasons.append("Hardening regression: stack canary removed")
        elif feat == "pie":
            score += 15
            reasons.append("Hardening regression: PIE disabled")
        elif feat == "relro":
            delta_pts = 20 if ch["old"] == "full" and ch["new"] == "none" else 12
            score += delta_pts
            reasons.append(f"Hardening regression: RELRO weakened ({ch['old']} -> {ch['new']})")

    if sinks_added:
        hi_sinks = [s for s in sinks_added if s in _HIGH_RISK_SINKS]
        lo_sinks = [s for s in sinks_added if s not in _HIGH_RISK_SINKS]
        sink_pts = min(30, len(hi_sinks) * 10) + min(15, len(lo_sinks) * 5)
        score += sink_pts
        reasons.append(f"New dangerous sinks introduced: {', '.join(sinks_added)}")

    if urls_added:
        url_pts = min(20, len(urls_added) * 5)
        cleartext = [u for u in urls_added if u.lower().startswith(_CLEARTEXT_SCHEMES)]
        if cleartext:
            url_pts += 5
            reasons.append(
                f"New network endpoints added ({len(urls_added)}, including {len(cleartext)} cleartext)"
            )
        else:
            reasons.append(f"New network endpoints added ({len(urls_added)})")
        score += url_pts

    if secrets_added:
        score += 20
        reasons.append(f"New potential hardcoded secrets detected ({len(secrets_added)}, redacted)")

    if entropy_delta >= 0.8:
        score += 15
        reasons.append(f"Significant entropy jump ({entropy_delta:+.4f}; possible packing or encryption)")
    elif entropy_delta >= 0.3:
        score += 8
        reasons.append(f"Moderate entropy increase ({entropy_delta:+.4f})")

    jumped_secs = [s["name"] for s in sections_changed if float(s["entropy_delta"]) >= 1.0]
    if jumped_secs:
        score += 10
        reasons.append(f"High section entropy jump in: {', '.join(jumped_secs[:5])}")

    if signatures_added:
        sig_pts = min(15, len(signatures_added) * 5)
        score += sig_pts
        kinds = sorted({s["kind"] for s in signatures_added})
        reasons.append(f"New embedded signatures added ({len(signatures_added)}: {', '.join(kinds)})")

    risk_score = max(0, min(100, score))

    return {
        "old_path": str(old_path),
        "new_path": str(new_path),
        "old_sha256": old["sha256"],
        "new_sha256": new["sha256"],
        "identical": identical,
        "bytes_changed": bytes_changed,
        "first_difference": first_difference,
        "size_delta": size_delta,
        "entropy_delta": entropy_delta,
        "sections_added": sections_added,
        "sections_removed": sections_removed,
        "sections_changed": sections_changed,
        "symbols_added": symbols_added,
        "symbols_removed": symbols_removed,
        "imports_added": imports_added,
        "imports_removed": imports_removed,
        "hardening_changes": hardening_changes,
        "urls_added": urls_added,
        "urls_removed": urls_removed,
        "sinks_added": sinks_added,
        "sinks_removed": sinks_removed,
        "signatures_added": signatures_added,
        "signatures_removed": signatures_removed,
        "risk_score": risk_score,
        "risk_reasons": reasons,
    }
