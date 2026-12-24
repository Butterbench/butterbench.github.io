"""Shannon entropy analysis and sliding-window entropy profiling."""

from __future__ import annotations

import math
from collections import Counter
from typing import Any

_SPARK_CHARS = "▁▂▃▄▅▆▇█"
_HIGH_ENTROPY_THRESHOLD = 7.2
_MAX_SPARKLINE_BINS = 64
_MAX_HIGH_REGIONS = 64


def _entropy_from_counts(counts: Counter[int], length: int) -> float:
    if length == 0:
        return 0.0
    entropy = 0.0
    inv_len = 1.0 / length
    for count in counts.values():
        p = count * inv_len
        entropy -= p * math.log2(p)
    # Clamp tiny floating-point overshoot (e.g. -0.0 or 8.000000000000002)
    return round(min(8.0, max(0.0, entropy)), 4)


def shannon_entropy(data: bytes) -> float:
    """Compute Shannon entropy in bits per byte (0.0 .. 8.0)."""
    return _entropy_from_counts(Counter(data), len(data))


def _render_sparkline(values: list[float], max_bins: int = _MAX_SPARKLINE_BINS) -> str:
    """Render a list of entropy values (0.0..8.0) into a compact Unicode sparkline."""
    if not values:
        return ""

    if len(values) > max_bins:
        binned: list[float] = []
        step = len(values) / max_bins
        for i in range(max_bins):
            start = int(i * step)
            end = max(start + 1, int((i + 1) * step))
            chunk = values[start:end]
            binned.append(sum(chunk) / len(chunk))
        values = binned

    levels = len(_SPARK_CHARS) - 1
    chars: list[str] = []
    for val in values:
        norm = max(0.0, min(1.0, val / 8.0))
        idx = int(round(norm * levels))
        chars.append(_SPARK_CHARS[idx])
    return "".join(chars)


def entropy_profile(data: bytes, window: int = 4096) -> dict[str, Any]:
    """Compute overall entropy, sparkline, high-entropy regions, and zero-padding ratio."""
    total = len(data)
    if total == 0:
        return {
            "overall": 0.0,
            "sparkline": "",
            "high_entropy_regions": [],
            "zero_padding_ratio": 0.0,
        }

    win = max(1, int(window))
    zero_padding_ratio = round(data.count(0) / total, 4)

    # One histogram pass per window; the totals are the sums of the windows.
    total_counts: Counter[int] = Counter()
    window_entropies: list[float] = []
    raw_high_spans: list[tuple[int, int, Counter[int]]] = []

    for offset in range(0, total, win):
        end = min(offset + win, total)
        chunk = data[offset:end]
        counts = Counter(chunk)
        total_counts.update(counts)
        ent = _entropy_from_counts(counts, len(chunk))
        window_entropies.append(ent)
        if ent >= _HIGH_ENTROPY_THRESHOLD:
            if raw_high_spans and raw_high_spans[-1][1] == offset:
                span_counts = raw_high_spans[-1][2]
                span_counts.update(counts)
                raw_high_spans[-1] = (raw_high_spans[-1][0], end, span_counts)
            else:
                raw_high_spans.append((offset, end, counts))

    overall = _entropy_from_counts(total_counts, total)

    high_entropy_regions: list[dict[str, Any]] = []
    for start, end, span_counts in raw_high_spans[:_MAX_HIGH_REGIONS]:
        high_entropy_regions.append(
            {
                "offset": start,
                "end": end,
                "entropy": _entropy_from_counts(span_counts, end - start),
            }
        )

    return {
        "overall": overall,
        "sparkline": _render_sparkline(window_entropies),
        "high_entropy_regions": high_entropy_regions,
        "zero_padding_ratio": zero_padding_ratio,
    }
