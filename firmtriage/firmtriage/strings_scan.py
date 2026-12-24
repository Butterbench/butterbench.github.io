"""High-signal string extraction, categorization, and cryptographic constant scanning."""

from __future__ import annotations

import re
import struct
from typing import Any

# Regex patterns for string extraction
_ASCII_RE = re.compile(rb"[\x20-\x7e]{5,}")
_UTF16LE_RE = re.compile(rb"(?:[\x20-\x7e]\x00){5,}")

# Categorization patterns
_URL_RE = re.compile(
    r"\b(?:https?|mqtts?|wss?|ftp|coaps?|rtsp|telnet)://[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]{3,200}",
    re.IGNORECASE,
)
_IPV4_RE = re.compile(
    r"(?<!\d\.)\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b(?!\.\d)"
)
_PATH_RE = re.compile(
    r"(?<![A-Za-z0-9_.:/-])/(?:etc|dev|var|tmp|usr|bin|sbin|proc|sys|opt|root|home|mnt|lib|run|boot|config|nvram|flash|firmware|www|cgi-bin)(?:/[A-Za-z0-9._@+-]+){0,8}"
)
_AT_CMD_RE = re.compile(
    r"\bAT(?:\+|[&$%^#])[A-Z0-9_]{1,24}(?:=[?A-Za-z0-9_,\"-]{0,32}|\?)?|\bAT(?:E[01]|Z0?|I[0-9]?)\b"
)
_BLE_UUID_RE = re.compile(
    r"\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b"
)

# RTOS fingerprints (canonical name -> regex)
_RTOS_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("FreeRTOS", re.compile(r"\b(?:FreeRTOS|xTaskCreate|vTaskStartScheduler|pxCurrentTCB|pvPortMalloc)\b", re.IGNORECASE)),
    ("Zephyr", re.compile(r"\b(?:Zephyr|k_thread_create|CONFIG_ZEPHYR|z_sys_init)\b", re.IGNORECASE)),
    ("ThreadX", re.compile(r"\b(?:ThreadX|tx_thread_create|tx_kernel_enter|Express Logic)\b", re.IGNORECASE)),
    ("NuttX", re.compile(r"\b(?:NuttX|nx_start|nsh_main)\b", re.IGNORECASE)),
    ("ESP-IDF", re.compile(r"\b(?:ESP-IDF|esp_idf|esp_wifi_init|espressif)\b", re.IGNORECASE)),
    ("mbedOS", re.compile(r"\b(?:mbed[- ]?os|mbed_die|armmbed)\b", re.IGNORECASE)),
    ("ChibiOS", re.compile(r"\b(?:ChibiOS|chSysInit|chThdCreate)\b", re.IGNORECASE)),
)

# Dangerous C library sinks
DANGEROUS_SINKS: frozenset[str] = frozenset(
    {
        "strcpy",
        "strcat",
        "sprintf",
        "vsprintf",
        "gets",
        "system",
        "popen",
        "memcpy",
        "scanf",
    }
)
_UNAMBIGUOUS_SINK_RE = re.compile(
    r"\b(strcpy|strcat|sprintf|vsprintf|popen|memcpy)\b"
)
_EXACT_SINK_RE = re.compile(
    r"^_*(strcpy|strcat|sprintf|vsprintf|gets|system|popen|memcpy|scanf)(?:@[A-Za-z0-9_.-]+)?$"
)
_CALL_SINK_RE = re.compile(r"\b(gets|system|scanf)\s*\(")
_RAW_GETS_RE = re.compile(rb"(?:\x00|^)gets(?:\x00|@|\()")

# Potential hardcoded secret patterns (values are always redacted in output!)
_SECRET_ASSIGN_RE = re.compile(
    r"\b((?:api[_-]?key|apikey|password|passwd|pwd|secret(?:[_-]?key)?|auth[_-]?token|access[_-]?token|access[_-]?key|private[_-]?key|client[_-]?secret|jwt[_-]?secret|bearer[_-]?token|psk|wifi[_-]?pass(?:word)?))\s*([:=])\s*([^\s'\"`,;]{3,128}|['\"][^'\"]{3,128}['\"])",
    re.IGNORECASE,
)
_PEM_PRIVATE_RE = re.compile(
    r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----"
)
# Credentials that would otherwise leave through the URL, AT command and banner lists.
_URL_PASSWORD_RE = re.compile(r"(://[^/\s:@]*):[^/\s@]+@")
_AT_CREDENTIAL_RE = re.compile(
    r"\b(AT\+(?:CWJAP|CWSAP|CGAUTH|CSTT|UAUTHREQ|MQTTUSERCFG|MQTTPASSWORD|CMQTTCONNECT|UMQTTC?|HTTPAUTH)[A-Z_]*=)[^?\s].*"
)
_AWS_KEY_RE = re.compile(r"\b(AKIA[0-9A-Z]{16})\b")

# Interesting version / build / compiler banners
_BANNER_RE = re.compile(
    r"(?:GCC:\s*\(|clang version\s+|U-Boot\s+\d|Linux version\s+\d|BusyBox\s+v\d|OpenSSL\s+\d|mbed\s*TLS\s+\d|lwIP\s+\d|FreeRTOS\s+V?\d|Zephyr\s+OS|ESP-IDF\s+v?\d|(?:Firmware|Build|Release|Version)\s*(?:v?\d+\.\d+|date[: ]))",
    re.IGNORECASE,
)

# Binary cryptographic constant tables
_AES_SBOX_PREFIX = bytes(
    [
        0x63, 0x7C, 0x77, 0x7B, 0xF2, 0x6B, 0x6F, 0xC5,
        0x30, 0x01, 0x67, 0x2B, 0xFE, 0xD7, 0xAB, 0x76,
    ]
)
_AES_INV_SBOX_PREFIX = bytes(
    [
        0x52, 0x09, 0x6A, 0xD5, 0x30, 0x36, 0xA5, 0x38,
        0xBF, 0x40, 0xA3, 0x9E, 0x81, 0xF3, 0xD7, 0xFB,
    ]
)
_SHA256_H0_WORDS = (0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A)
_SHA256_H0_BE = struct.pack(">4I", *_SHA256_H0_WORDS)
_SHA256_H0_LE = struct.pack("<4I", *_SHA256_H0_WORDS)

_SHA256_K_WORDS = (0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5)
_SHA256_K_BE = struct.pack(">4I", *_SHA256_K_WORDS)
_SHA256_K_LE = struct.pack("<4I", *_SHA256_K_WORDS)

_CHACHA_SIGMA = b"expand 32-byte k"

_CRYPTO_SIGNATURES: tuple[tuple[bytes, str], ...] = (
    (_AES_SBOX_PREFIX, "AES S-box"),
    (_AES_INV_SBOX_PREFIX, "AES Inverse S-box"),
    (_SHA256_H0_BE, "SHA-256 H0 (BE)"),
    (_SHA256_H0_LE, "SHA-256 H0 (LE)"),
    (_SHA256_K_BE, "SHA-256 K-table (BE)"),
    (_SHA256_K_LE, "SHA-256 K-table (LE)"),
    (_CHACHA_SIGMA, "ChaCha20/Salsa20 constant"),
)

# Memory guards only; reports and MCP output shorten these lists themselves.
_CAPS = {
    "urls": 5000,
    "ipv4s": 5000,
    "paths": 5000,
    "at_commands": 5000,
    "ble_uuids": 5000,
    "rtos_hints": 20,
    "crypto_constants": 30,
    "dangerous_sinks": 30,
    "potential_hardcoded_secrets": 1000,
    "interesting_banners": 1000,
}


def _scan_crypto_constants(data: bytes) -> list[str]:
    findings: list[str] = []
    for pattern, label in _CRYPTO_SIGNATURES:
        pos = 0
        while len(findings) < _CAPS["crypto_constants"]:
            idx = data.find(pattern, pos)
            if idx == -1:
                break
            findings.append(f"{label} @ 0x{idx:x}")
            pos = idx + len(pattern)
    return findings


def _redact(s: str) -> tuple[str, list[str]]:
    """Remove credential values from a string; return it with a label per kind found."""
    labels: list[str] = []
    s, hits = _URL_PASSWORD_RE.subn(r"\1:***@", s)
    if hits:
        labels.append("URL password=<REDACTED>")
    match = _AT_CREDENTIAL_RE.search(s)
    if match:
        labels.append(f"{match.group(1)}<REDACTED>")
        s = _AT_CREDENTIAL_RE.sub(r"\1<REDACTED>", s)
    s = _SECRET_ASSIGN_RE.sub(r"\1\2<REDACTED>", s)
    return _AWS_KEY_RE.sub("<REDACTED>", s), labels


def _append_unique(bucket: list[str], seen: set[str], value: str, cap: int) -> None:
    if value and value not in seen and len(bucket) < cap:
        seen.add(value)
        bucket.append(value)


def scan_strings(data: bytes, min_len: int = 5) -> dict[str, Any]:
    """Extract and categorize high-signal strings and raw crypto constants."""
    min_n = max(1, int(min_len))
    ascii_re = _ASCII_RE if min_n == 5 else re.compile(rb"[\x20-\x7e]{" + str(min_n).encode() + rb",}")
    utf16_re = _UTF16LE_RE if min_n == 5 else re.compile(rb"(?:[\x20-\x7e]\x00){" + str(min_n).encode() + rb",}")

    extracted: list[str] = []
    for m in ascii_re.finditer(data):
        extracted.append(m.group(0).decode("ascii", errors="ignore"))
    for m in utf16_re.finditer(data):
        extracted.append(m.group(0).decode("utf-16le", errors="ignore"))

    urls: list[str] = []
    urls_seen: set[str] = set()
    ipv4s: list[str] = []
    ipv4s_seen: set[str] = set()
    paths: list[str] = []
    paths_seen: set[str] = set()
    at_commands: list[str] = []
    at_seen: set[str] = set()
    ble_uuids: list[str] = []
    ble_seen: set[str] = set()
    rtos_hints: list[str] = []
    rtos_seen: set[str] = set()
    dangerous_sinks: list[str] = []
    sinks_seen: set[str] = set()
    secrets: list[str] = []
    secrets_seen: set[str] = set()
    banners: list[str] = []
    banners_seen: set[str] = set()

    for raw_s in extracted:
        s = raw_s.strip()
        if len(s) < min_n:
            continue

        # Potential hardcoded secrets: collect labels, then drop the values from s
        # so that no later category can print them.
        for m in _SECRET_ASSIGN_RE.finditer(s):
            key_name, sep = m.group(1), m.group(2)
            _append_unique(
                secrets,
                secrets_seen,
                f"{key_name}{sep}<REDACTED>",
                _CAPS["potential_hardcoded_secrets"],
            )
        has_aws_key = "AKIA" in s and _AWS_KEY_RE.search(s) is not None
        s, credential_labels = _redact(s)
        for label in credential_labels:
            _append_unique(secrets, secrets_seen, label, _CAPS["potential_hardcoded_secrets"])

        # URLs
        if "://" in s:
            for m in _URL_RE.finditer(s):
                _append_unique(urls, urls_seen, m.group(0), _CAPS["urls"])

        # IPv4s
        if "." in s:
            for m in _IPV4_RE.finditer(s):
                _append_unique(ipv4s, ipv4s_seen, m.group(0), _CAPS["ipv4s"])

        # Filesystem paths
        if "/" in s:
            for m in _PATH_RE.finditer(s):
                _append_unique(paths, paths_seen, m.group(0), _CAPS["paths"])

        # AT commands
        if "AT" in s:
            for m in _AT_CMD_RE.finditer(s):
                _append_unique(at_commands, at_seen, m.group(0), _CAPS["at_commands"])

        # BLE 128-bit UUIDs
        if "-" in s and len(s) >= 36:
            for m in _BLE_UUID_RE.finditer(s):
                _append_unique(ble_uuids, ble_seen, m.group(0).lower(), _CAPS["ble_uuids"])

        # RTOS hints
        for rtos_name, rtos_re in _RTOS_PATTERNS:
            if rtos_name not in rtos_seen and rtos_re.search(s):
                _append_unique(rtos_hints, rtos_seen, rtos_name, _CAPS["rtos_hints"])

        # Dangerous sinks
        exact_m = _EXACT_SINK_RE.match(s)
        if exact_m:
            _append_unique(dangerous_sinks, sinks_seen, exact_m.group(1), _CAPS["dangerous_sinks"])
        else:
            for m in _UNAMBIGUOUS_SINK_RE.finditer(s):
                _append_unique(dangerous_sinks, sinks_seen, m.group(1), _CAPS["dangerous_sinks"])
            for m in _CALL_SINK_RE.finditer(s):
                _append_unique(dangerous_sinks, sinks_seen, m.group(1), _CAPS["dangerous_sinks"])

        for m in _PEM_PRIVATE_RE.finditer(s):
            _append_unique(
                secrets,
                secrets_seen,
                f"{m.group(0)} <REDACTED>",
                _CAPS["potential_hardcoded_secrets"],
            )
        if has_aws_key:
            _append_unique(
                secrets,
                secrets_seen,
                "AWS_ACCESS_KEY_ID=<REDACTED>",
                _CAPS["potential_hardcoded_secrets"],
            )

        # Interesting version / build / compiler banners
        if len(s) <= 200 and _BANNER_RE.search(s):
            _append_unique(banners, banners_seen, s, _CAPS["interesting_banners"])

    crypto_constants = _scan_crypto_constants(data)
    if "gets" not in sinks_seen and _RAW_GETS_RE.search(data):
        _append_unique(dangerous_sinks, sinks_seen, "gets", _CAPS["dangerous_sinks"])

    return {
        "total_strings": len(extracted),
        "urls": urls,
        "ipv4s": ipv4s,
        "paths": paths,
        "at_commands": at_commands,
        "ble_uuids": ble_uuids,
        "rtos_hints": rtos_hints,
        "crypto_constants": crypto_constants,
        "dangerous_sinks": sorted(dangerous_sinks),
        "potential_hardcoded_secrets": secrets,
        "interesting_banners": banners,
    }
