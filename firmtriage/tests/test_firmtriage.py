"""Comprehensive stdlib-only unittest suite for FirmTriage V1."""

from __future__ import annotations

import io
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import firmtriage
from firmtriage import ghidra_bridge, mcp_server, pyghidra_post

REPO_ROOT = Path(__file__).resolve().parent.parent

# Standard AES forward S-box prefix (16 bytes) for synthetic firmware signature testing.
AES_SBOX_PREFIX = bytes(
    [
        0x63, 0x7C, 0x77, 0x7B, 0xF2, 0x6B, 0x6F, 0xC5,
        0x30, 0x01, 0x67, 0x2B, 0xFE, 0xD7, 0xAB, 0x76,
    ]
)


def build_synthetic_elf64(
    *,
    rodata_payload: bytes = b"hello\x00",
    extra_symbols: list[str] | None = None,
    extra_section: tuple[str, bytes] | None = None,
    nx_enabled: bool = True,
    pie: bool = True,
    relro: bool = True,
) -> bytes:
    """Build a minimal, structurally valid little-endian x86_64 ELF64 binary."""
    extra_symbols = extra_symbols or []

    # Build .text, .rodata, .strtab, .symtab, .shstrtab (plus optional extra section)
    text_data = b"\x55\x48\x89\xe5\x31\xc0\x5d\xc3" * 8  # push rbp; mov rbp,rsp; xor eax,eax; pop rbp; ret

    # .strtab (symbol string table)
    strtab = bytearray(b"\x00")
    sym_name_offsets: list[tuple[str, int]] = []
    base_symbols = ["main", "helper_fn"] + extra_symbols
    for sym in base_symbols:
        off = len(strtab)
        strtab.extend(sym.encode("ascii") + b"\x00")
        sym_name_offsets.append((sym, off))

    # .symtab (Elf64_Sym = 24 bytes each: st_name, st_info, st_other, st_shndx, st_value, st_size)
    symtab = bytearray(24)  # STN_UNDEF
    for idx, (_sym, name_off) in enumerate(sym_name_offsets):
        # STB_GLOBAL (1) << 4 | STT_FUNC (2) = 0x12; if starts with "imp_", undefined import (shndx=0)
        is_import = _sym.startswith("imp_")
        st_info = 0x12
        st_shndx = 0 if is_import else 1
        st_value = 0 if is_import else (0x1000 + idx * 16)
        st_size = 0 if is_import else 16
        symtab.extend(struct.pack("<IBBHQQ", name_off, st_info, 0, st_shndx, st_value, st_size))

    # Build sections list: (name, sh_type, sh_flags, sh_addr, data, sh_link, sh_info, sh_entsize)
    # Section 0 is NULL; 1=.text, 2=.rodata, 3=.symtab, 4=.strtab, [5=extra], last=.shstrtab
    sections_spec: list[tuple[str, int, int, int, bytes, int, int, int]] = [
        (".text", 1, 0x6, 0x1000, text_data, 0, 0, 0),
        (".rodata", 1, 0x2, 0x2000, rodata_payload, 0, 0, 0),
        (".symtab", 2, 0x0, 0x0, bytes(symtab), 4, 1, 24),
        (".strtab", 3, 0x0, 0x0, bytes(strtab), 0, 0, 0),
    ]
    if extra_section is not None:
        sec_name, sec_bytes = extra_section
        sections_spec.append((sec_name, 1, 0x2, 0x3000, sec_bytes, 0, 0, 0))

    shstrtab = bytearray(b"\x00")
    sh_name_offsets: list[int] = []
    for spec in sections_spec:
        sh_name_offsets.append(len(shstrtab))
        shstrtab.extend(spec[0].encode("ascii") + b"\x00")
    shstrtab_name_off = len(shstrtab)
    shstrtab.extend(b".shstrtab\x00")

    sections_spec.append((".shstrtab", 3, 0x0, 0x0, bytes(shstrtab), 0, 0, 0))
    sh_name_offsets.append(shstrtab_name_off)

    # Program headers: PT_LOAD + PT_GNU_STACK + optional PT_GNU_RELRO
    phdrs: list[bytes] = []
    # PT_LOAD (1), PF_R|PF_X (5)
    phdrs.append(struct.pack("<IIQQQQQQ", 1, 5, 0, 0x1000, 0x1000, 0x200, 0x200, 0x1000))
    # PT_GNU_STACK (0x6474e551): PF_R|PF_W (6) if NX enabled else PF_R|PF_W|PF_X (7)
    stack_flags = 6 if nx_enabled else 7
    phdrs.append(struct.pack("<IIQQQQQQ", 0x6474E551, stack_flags, 0, 0, 0, 0, 0, 16))
    if relro:
        # PT_GNU_RELRO (0x6474e552)
        phdrs.append(struct.pack("<IIQQQQQQ", 0x6474E552, 4, 0, 0x2000, 0x2000, 0x100, 0x100, 1))

    ehdr_size = 64
    phentsize = 56
    phnum = len(phdrs)
    phoff = ehdr_size

    buf = bytearray(ehdr_size + phnum * phentsize)

    # Place section payloads with 8-byte alignment
    sec_offsets: list[int] = []
    for spec in sections_spec:
        while len(buf) % 8 != 0:
            buf.append(0)
        sec_offsets.append(len(buf))
        buf.extend(spec[4])

    while len(buf) % 8 != 0:
        buf.append(0)
    shoff = len(buf)
    shentsize = 64
    shnum = 1 + len(sections_spec)
    shstrndx = shnum - 1

    # Write section header table: entry 0 = SHT_NULL
    buf.extend(b"\x00" * shentsize)
    for idx, spec in enumerate(sections_spec):
        _name, sh_type, sh_flags, sh_addr, data, sh_link, sh_info, sh_entsize = spec
        buf.extend(
            struct.pack(
                "<IIQQQQIIQQ",
                sh_name_offsets[idx],
                sh_type,
                sh_flags,
                sh_addr,
                sec_offsets[idx],
                len(data),
                sh_link,
                sh_info,
                8,
                sh_entsize,
            )
        )

    # Write ELF64 header
    e_ident = b"\x7fELF" + bytes([2, 1, 1, 0]) + (b"\x00" * 8)
    e_type = 3 if pie else 2  # ET_DYN vs ET_EXEC
    e_machine = 62  # EM_X86_64
    ehdr = struct.pack(
        "<16sHHIQQQIHHHHHH",
        e_ident,
        e_type,
        e_machine,
        1,          # e_version
        0x1000,     # e_entry
        phoff,
        shoff,
        0,          # e_flags
        ehdr_size,
        phentsize,
        phnum,
        shentsize,
        shnum,
        shstrndx,
    )
    buf[0:ehdr_size] = ehdr

    # Write program headers
    cursor = phoff
    for ph in phdrs:
        buf[cursor : cursor + phentsize] = ph
        cursor += phentsize

    return bytes(buf)


def build_synthetic_cortex_m_blob() -> bytes:
    """Build a synthetic raw ARM Cortex-M firmware image with embedded signatures."""
    # Valid Cortex-M vector table:
    # Word 0: Initial SP in SRAM (0x20020000)
    # Words 1..15: Thumb handler addresses in Flash (0x0800xxxx | 1)
    vectors = [0x20020000] + [0x08000101 + (i * 0x10) for i in range(15)]
    blob = bytearray(struct.pack("<16I", *vectors))
    blob.extend(b"\x00" * (0x100 - len(blob)))

    # Pseudo Thumb-2 instructions
    blob.extend(b"\x00\xbf\x70\x47" * 64)

    # Embedded ASCII indicators (AT commands, URLs, sink names)
    blob.extend(
        b"\x00AT+CWJAP=\"test_ssid\",\"demo_pass\"\r\n\x00"
        b"AT+CIPSTART=\"TCP\",\"192.0.2.10\",8080\r\n\x00"
        b"https://firmware.example.invalid/check\x00"
        b"strcpy\x00sprintf\x00system\x00"
    )

    # Pad and embed a Gzip header + pseudo-compressed high-entropy payload
    blob.extend(b"\xff" * 64)
    blob.extend(b"\x1f\x8b\x08\x00\x00\x00\x00\x00\x00\x03")
    blob.extend(bytes((i * 73 + 19) & 0xFF for i in range(512)))

    # Embed AES S-box prefix
    blob.extend(b"\x00" * 32)
    blob.extend(AES_SBOX_PREFIX)
    blob.extend(b"\x00" * 64)
    return bytes(blob)


class TestCoreAndDiff(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="firmtriage-test-")
        self.tmp_dir = Path(self._tmp.name)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_version_contract(self) -> None:
        self.assertEqual(firmtriage.VERSION, "0.1.0")

    def test_scan_synthetic_elf64_and_markdown_report(self) -> None:
        rodata = (
            b"https://api.example.invalid/v1/status\x00"
            b"strcpy\x00memcpy\x00"
            b"API_KEY=demo_placeholder_token_123456\x00"
        )
        elf_path = self.tmp_dir / "sample_v1.elf"
        elf_path.write_bytes(
            build_synthetic_elf64(
                rodata_payload=rodata,
                extra_symbols=["parse_frame", "imp_strcpy"],
                nx_enabled=True,
                pie=True,
                relro=True,
            )
        )

        result = firmtriage.scan_binary(str(elf_path))
        expected_keys = {
            "path",
            "size_bytes",
            "sha256",
            "format",
            "arch",
            "endianness",
            "entry_point",
            "sections",
            "symbols",
            "imports",
            "hardening",
            "embedded_signatures",
            "cortex_m_hint",
            "entropy",
            "strings",
        }
        self.assertTrue(expected_keys.issubset(result.keys()))
        self.assertEqual(result["size_bytes"], elf_path.stat().st_size)
        self.assertEqual(len(result["sha256"]), 64)
        self.assertIn("elf", str(result["format"]).lower())

        report = firmtriage.render_markdown_report(result, token_budget=1000)
        self.assertIsInstance(report, str)
        self.assertGreater(len(report), 40)
        # Rough token-budget guard (~4 chars/token + generous header allowance)
        self.assertLessEqual(len(report), 1000 * 6)

    def test_scan_synthetic_cortex_m_blob(self) -> None:
        blob_path = self.tmp_dir / "cortex_m_fw.bin"
        blob_path.write_bytes(build_synthetic_cortex_m_blob())

        result = firmtriage.scan_binary(str(blob_path))
        self.assertEqual(result["size_bytes"], blob_path.stat().st_size)
        self.assertNotIn("elf", str(result["format"]).lower())
        self.assertIsNotNone(result["cortex_m_hint"])
        self.assertTrue(bool(result["embedded_signatures"]))

        # Verify embedded Gzip or AES S-box signature surfaced
        sigs_text = json.dumps(result["embedded_signatures"]).lower()
        self.assertTrue("gzip" in sigs_text or "aes" in sigs_text)

    def test_scan_real_system_binary_if_present(self) -> None:
        candidate = next((p for p in ("/bin/true", "/usr/bin/true", "/bin/ls") if os.path.isfile(p)), None)
        if candidate is None:
            self.skipTest("No standard system ELF binary found.")

        result = firmtriage.scan_binary(candidate)
        self.assertIn("elf", str(result["format"]).lower())
        self.assertGreater(result["size_bytes"], 0)
        self.assertEqual(len(result["sha256"]), 64)

    def test_diff_v1_to_v2_and_diff_markdown(self) -> None:
        v1_path = self.tmp_dir / "fw_v1.elf"
        v2_path = self.tmp_dir / "fw_v2.elf"

        v1_path.write_bytes(
            build_synthetic_elf64(
                rodata_payload=b"https://v1.example.invalid/ping\x00memcpy\x00",
                extra_symbols=["init_board"],
                nx_enabled=True,
                pie=True,
                relro=True,
            )
        )
        v2_path.write_bytes(
            build_synthetic_elf64(
                rodata_payload=(
                    b"https://v1.example.invalid/ping\x00"
                    b"https://v2.example.invalid/ota\x00"
                    b"memcpy\x00system\x00sprintf\x00"
                    + b"\x1f\x8b\x08\x00"
                    + bytes((i * 97 + 13) & 0xFF for i in range(256))
                ),
                extra_symbols=["init_board", "ota_apply_update"],
                extra_section=(".ota_meta", b"OTA_V2_META" * 16),
                nx_enabled=False,
                pie=True,
                relro=False,
            )
        )

        diff = firmtriage.diff_binaries(str(v1_path), str(v2_path))
        expected_diff_keys = {
            "size_delta",
            "entropy_delta",
            "sections_added",
            "sections_removed",
            "sections_changed",
            "symbols_added",
            "symbols_removed",
            "imports_added",
            "imports_removed",
            "hardening_changes",
            "urls_added",
            "urls_removed",
            "sinks_added",
            "sinks_removed",
            "signatures_added",
            "signatures_removed",
            "risk_score",
            "risk_reasons",
        }
        self.assertTrue(expected_diff_keys.issubset(diff.keys()))
        self.assertGreater(diff["size_delta"], 0)
        self.assertGreaterEqual(diff["risk_score"], 0)
        self.assertTrue(
            any("ota_apply_update" in str(s) for s in diff["symbols_added"])
            or any(".ota_meta" in str(s) for s in diff["sections_added"])
        )

        md = firmtriage.render_diff_markdown(diff, token_budget=1200)
        self.assertIsInstance(md, str)
        self.assertGreater(len(md), 40)
        self.assertLessEqual(len(md), 1200 * 6)

    def test_cli_scan_diff_and_ghidra_integration(self) -> None:
        from firmtriage import cli

        v1 = self.tmp_dir / "cli_v1.elf"
        v2 = self.tmp_dir / "cli_v2.elf"
        out_md = self.tmp_dir / "report.md"
        out_diff = self.tmp_dir / "diff.md"
        v1.write_bytes(build_synthetic_elf64(rodata_payload=b"https://v1.example.invalid\x00"))
        v2.write_bytes(build_synthetic_elf64(rodata_payload=b"https://v2.example.invalid\x00system\x00", nx_enabled=False))

        self.assertEqual(cli.main(["scan", str(v1), "--token-budget", "1200", "--out", str(out_md)]), 0)
        self.assertTrue(out_md.is_file() and out_md.stat().st_size > 20)

        self.assertEqual(cli.main(["diff", str(v1), str(v2), "--token-budget", "1200", "--out", str(out_diff)]), 0)
        self.assertTrue(out_diff.is_file() and out_diff.stat().st_size > 20)

        captured = io.StringIO()
        with (
            mock.patch.object(ghidra_bridge, "detect_ghidra_env", return_value={"ready": False, "issues": ["missing"], "setup_hint": "install"}),
            mock.patch("sys.stdout", captured),
        ):
            rc = cli.main(["ghidra", str(v1), "--lang", "ARM:LE:32:v8", "--base", "0x08000000"])
        self.assertEqual(rc, 1)
        parsed = json.loads(captured.getvalue())
        self.assertFalse(parsed["ok"])
        self.assertEqual(parsed["error"], "ghidra_env_not_ready")


class TestMCPServer(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="firmtriage-mcp-test-")
        self.tmp_dir = Path(self._tmp.name)
        self.bin1 = self.tmp_dir / "a.elf"
        self.bin2 = self.tmp_dir / "b.elf"
        self.bin1.write_bytes(build_synthetic_elf64(rodata_payload=b"https://a.example.invalid\x00strcpy\x00"))
        self.bin2.write_bytes(
            build_synthetic_elf64(
                rodata_payload=b"https://b.example.invalid\x00strcpy\x00system\x00",
                nx_enabled=False,
            )
        )

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_initialize_and_notifications(self) -> None:
        init_resp = mcp_server.handle_request(
            {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {"protocolVersion": "2024-11-05"},
            }
        )
        assert init_resp is not None
        self.assertEqual(init_resp["id"], 1)
        self.assertEqual(init_resp["result"]["serverInfo"]["name"], "firmtriage")
        self.assertEqual(init_resp["result"]["serverInfo"]["version"], firmtriage.VERSION)

        notif_resp = mcp_server.handle_request(
            {"jsonrpc": "2.0", "method": "notifications/initialized", "params": {}}
        )
        self.assertIsNone(notif_resp)

    def test_tools_list(self) -> None:
        resp = mcp_server.handle_request({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        assert resp is not None
        tools = resp["result"]["tools"]
        names = {t["name"] for t in tools}
        self.assertEqual(
            names,
            {"triage_binary", "diff_binaries", "scan_secrets_and_sinks", "check_ghidra_env"},
        )
        for tool in tools:
            self.assertIn("inputSchema", tool)

    def test_tools_call_all_four_tools(self) -> None:
        # 1. triage_binary
        r1 = mcp_server.handle_request(
            {
                "jsonrpc": "2.0",
                "id": 10,
                "method": "tools/call",
                "params": {
                    "name": "triage_binary",
                    "arguments": {"path": str(self.bin1), "token_budget": 1000},
                },
            }
        )
        assert r1 is not None
        self.assertFalse(r1["result"]["isError"])
        self.assertGreater(len(r1["result"]["content"][0]["text"]), 20)

        # 2. diff_binaries
        r2 = mcp_server.handle_request(
            {
                "jsonrpc": "2.0",
                "id": 11,
                "method": "tools/call",
                "params": {
                    "name": "diff_binaries",
                    "arguments": {
                        "old_path": str(self.bin1),
                        "new_path": str(self.bin2),
                        "token_budget": 1000,
                    },
                },
            }
        )
        assert r2 is not None
        self.assertFalse(r2["result"]["isError"])
        self.assertGreater(len(r2["result"]["content"][0]["text"]), 20)

        # 3. scan_secrets_and_sinks
        r3 = mcp_server.handle_request(
            {
                "jsonrpc": "2.0",
                "id": 12,
                "method": "tools/call",
                "params": {"name": "scan_secrets_and_sinks", "arguments": {"path": str(self.bin1)}},
            }
        )
        assert r3 is not None
        self.assertFalse(r3["result"]["isError"])
        parsed_sinks = json.loads(r3["result"]["content"][0]["text"])
        self.assertIn("sha256", parsed_sinks)
        self.assertIn("strings", parsed_sinks)

        # 4. check_ghidra_env
        r4 = mcp_server.handle_request(
            {
                "jsonrpc": "2.0",
                "id": 13,
                "method": "tools/call",
                "params": {"name": "check_ghidra_env", "arguments": {}},
            }
        )
        assert r4 is not None
        self.assertFalse(r4["result"]["isError"])
        parsed_env = json.loads(r4["result"]["content"][0]["text"])
        self.assertIn("ready", parsed_env)
        self.assertIn("setup_hint", parsed_env)

    def test_path_validation_and_error_handling(self) -> None:
        # Non-existent file returns MCP tool error
        r_missing = mcp_server.handle_request(
            {
                "jsonrpc": "2.0",
                "id": 20,
                "method": "tools/call",
                "params": {
                    "name": "triage_binary",
                    "arguments": {"path": str(self.tmp_dir / "does_not_exist.bin")},
                },
            }
        )
        assert r_missing is not None
        self.assertTrue(r_missing["result"]["isError"])

        # Directory rejected
        with self.assertRaises(ValueError):
            mcp_server.validate_binary_path(str(self.tmp_dir))

        # Size limit enforced
        with self.assertRaises(ValueError):
            mcp_server.validate_binary_path(str(self.bin1), max_bytes=16)

        # Unknown method returns -32601
        r_unknown = mcp_server.handle_request({"jsonrpc": "2.0", "id": 21, "method": "nope/foo"})
        assert r_unknown is not None
        self.assertEqual(r_unknown["error"]["code"], -32601)

    def test_serve_stdio_roundtrip(self) -> None:
        lines = "\n".join(
            [
                json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}),
                json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}),
                json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list"}),
                "{not-valid-json",
            ]
        ) + "\n"
        out_buf = io.StringIO()
        mcp_server.serve_stdio(stdin=io.StringIO(lines), stdout=out_buf)

        responses = [json.loads(ln) for ln in out_buf.getvalue().splitlines() if ln.strip()]
        self.assertEqual(len(responses), 3)
        self.assertEqual(responses[0]["id"], 1)
        self.assertEqual(responses[1]["id"], 2)
        self.assertEqual(responses[2]["error"]["code"], -32700)


class TestGhidraBridgeAndPostScript(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="firmtriage-ghidra-test-")
        self.tmp_dir = Path(self._tmp.name)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_detect_ghidra_env_missing_never_crashes(self) -> None:
        with (
            mock.patch.dict(os.environ, {"GHIDRA_INSTALL_DIR": "", "JAVA_HOME": ""}, clear=False),
            mock.patch.object(ghidra_bridge, "_probe_java", return_value=(None, None, None)),
            mock.patch.object(ghidra_bridge, "_probe_pyghidra", return_value=False),
        ):
            env = ghidra_bridge.detect_ghidra_env()

        self.assertFalse(env["ready"])
        self.assertGreaterEqual(len(env["issues"]), 3)
        self.assertIn("GHIDRA_INSTALL_DIR", env["setup_hint"])
        self.assertIn("JDK 25", env["setup_hint"])

    def test_detect_ghidra_env_ready_mock(self) -> None:
        fake_ghidra = self.tmp_dir / "ghidra_12.2_PUBLIC"
        (fake_ghidra / "Ghidra").mkdir(parents=True)
        (fake_ghidra / "ghidraRun").write_text("#!/bin/sh\n", encoding="utf-8")
        (fake_ghidra / "Ghidra" / "application.properties").write_text(
            "application.version=12.2\n", encoding="utf-8"
        )

        with (
            mock.patch.dict(os.environ, {"GHIDRA_INSTALL_DIR": str(fake_ghidra)}, clear=False),
            mock.patch.object(
                ghidra_bridge, "_probe_java", return_value=("/opt/jdk-25/bin/java", 25, 'openjdk version "25.0.1"')
            ),
            mock.patch.object(ghidra_bridge, "_probe_pyghidra", return_value=True),
        ):
            env = ghidra_bridge.detect_ghidra_env()

        self.assertTrue(env["ready"])
        self.assertEqual(env["ghidra_version"], "12.2")
        self.assertEqual(env["required_jdk_major"], 25)
        self.assertEqual(env["issues"], [])

    def test_run_pyghidra_triage_tolerates_cosmetic_shutdown_error(self) -> None:
        fake_bin = self.tmp_dir / "fw.bin"
        fake_bin.write_bytes(b"\x00" * 64)
        out_dir = self.tmp_dir / "ghidra_out"
        seen_proj_dirs: list[Path] = []

        def fake_subprocess_run(_cmd, env=None, **_kwargs):
            seen_proj_dirs.append(Path(env["FIRMTRIAGE_PROJ_DIR"]))
            out_p = Path(env["FIRMTRIAGE_OUT"])
            out_p.mkdir(parents=True, exist_ok=True)
            (out_p / "summary.json").write_text(
                json.dumps({"program_name": "fw.bin", "total_functions": 3, "functions": []}),
                encoding="utf-8",
            )
            return subprocess.CompletedProcess(
                args=[],
                returncode=1,
                stdout="Finished analysis\n",
                stderr="AttributeError: Java slot is null\n",
            )

        with (
            mock.patch.object(ghidra_bridge, "detect_ghidra_env", return_value={"ready": True}),
            mock.patch.object(ghidra_bridge.subprocess, "run", side_effect=fake_subprocess_run),
        ):
            res = ghidra_bridge.run_pyghidra_triage(fake_bin, out_dir, top_k=5)

        self.assertTrue(res["ok"])
        self.assertTrue(res["cosmetic_shutdown_error"])
        self.assertEqual(res["summary"]["total_functions"], 3)
        # Fresh temporary project directory must be cleaned up automatically
        self.assertEqual(len(seen_proj_dirs), 1)
        self.assertFalse(seen_proj_dirs[0].exists())

    def test_pyghidra_post_helpers(self) -> None:
        sinks = pyghidra_post.parse_sink_list("strcpy, system , sprintf,strcpy")
        self.assertEqual(sinks, ["strcpy", "system", "sprintf"])

        ranked = pyghidra_post.rank_functions(
            [
                {"name": "small_clean", "entry": "0x1000", "size_bytes": 32, "in_degree": 1, "out_degree": 0, "sink_hits": []},
                {"name": "cmd_exec", "entry": "0x2000", "size_bytes": 128, "in_degree": 3, "out_degree": 4, "sink_hits": ["system", "sprintf"]},
                {"name": "copy_buf", "entry": "0x3000", "size_bytes": 96, "in_degree": 2, "out_degree": 2, "sink_hits": ["strcpy"]},
            ],
            top_k=2,
        )
        self.assertEqual([r["name"] for r in ranked], ["cmd_exec", "copy_buf"])
        self.assertEqual(pyghidra_post.sanitize_filename("ns::foo/bar(1)"), "ns_foo_bar_1")


class TestRealToolParity(unittest.TestCase):
    """Regressions found by comparing FirmTriage with readelf, strings and cmp."""

    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory(prefix="firmtriage-parity-")
        self.tmp_dir = Path(self._tmp.name)

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def _write(self, name: str, data: bytes) -> str:
        path = self.tmp_dir / name
        path.write_bytes(data)
        return str(path)

    def test_entropy_of_large_input_is_fast(self) -> None:
        from firmtriage.entropy import entropy_profile, shannon_entropy

        data = bytes(range(256)) * (4 * 1024 * 4)  # 4 MiB, uniform histogram
        started = time.perf_counter()
        profile = entropy_profile(data)
        elapsed = time.perf_counter() - started
        self.assertEqual(profile["overall"], 8.0)
        self.assertEqual(shannon_entropy(b"\x00\x01" * 100), 1.0)
        # 256 bytes.count() calls per 4 KiB window took ~1 s/MiB.
        self.assertLess(elapsed, 2.5)

    def _compile(self, name: str, source: str, *flags: str) -> str:
        if shutil.which("gcc") is None:
            self.skipTest("gcc not available")
        src = self.tmp_dir / f"{name}.c"
        src.write_text(source, encoding="ascii")
        out = self.tmp_dir / name
        subprocess.run(["gcc", "-w", *flags, "-o", str(out), str(src)], check=True, capture_output=True)
        return str(out)

    _PROG = '#include <stdio.h>\nint main(){char b[9]; scanf("%8s", b); return b[0];}\n'

    def test_symbol_versions_do_not_duplicate_imports(self) -> None:
        exe = self._compile("ver", self._PROG)
        result = firmtriage.scan_binary(exe)
        self.assertEqual([s for s in result["symbols"] + result["imports"] if "@" in s], [])

    def test_glibc_renamed_scanf_is_reported_as_sink(self) -> None:
        exe = self._compile("scanf", self._PROG)
        self.assertIn("scanf", firmtriage.scan_binary(exe)["strings"]["dangerous_sinks"])

    def test_imports_and_canary_survive_missing_section_headers(self) -> None:
        exe = Path(self._compile("nosec", self._PROG, "-fstack-protector-all"))
        full = firmtriage.scan_binary(str(exe))
        data = bytearray(exe.read_bytes())
        data[40:48] = bytes(8)  # e_shoff
        data[60:64] = bytes(4)  # e_shnum, e_shstrndx
        bare = firmtriage.scan_binary(self._write("bare", bytes(data)))
        self.assertEqual(bare["sections"], [])
        self.assertEqual(bare["imports"], full["imports"])
        self.assertIs(bare["hardening"]["canary"], True)

    def test_unknown_hardening_is_none_not_false(self) -> None:
        # No symbols at all: absence of a canary cannot be concluded.
        stripped = self._compile("st", self._PROG, "-static", "-fstack-protector-all", "-s")
        self.assertIsNone(firmtriage.scan_binary(stripped)["hardening"]["canary"])
        # Relocatable objects have no program headers to judge.
        obj = firmtriage.scan_binary(self._compile("o", self._PROG, "-c"))["hardening"]
        self.assertEqual([obj["nx"], obj["pie"], obj["relro"]], [None, None, None])

    def test_truncated_elf_is_flagged(self) -> None:
        exe = Path(self._compile("trunc", self._PROG))
        result = firmtriage.scan_binary(self._write("cut", exe.read_bytes()[:5000]))
        self.assertTrue(result["warnings"])
        self.assertIsNone(result["hardening"]["stripped"])
        self.assertIsNone(result["hardening"]["canary"])
        self.assertIn("truncated", firmtriage.render_markdown_report(result))
        self.assertEqual(firmtriage.scan_binary(str(exe))["warnings"], [])

    def test_symbol_names_are_bounded_and_single_line(self) -> None:
        elf = build_synthetic_elf64(extra_symbols=["a" * 50_000, "x\n# injected"])
        symbols = firmtriage.scan_binary(self._write("names", elf))["symbols"]
        self.assertLessEqual(max(map(len, symbols)), 1024)
        self.assertFalse([s for s in symbols if "\n" in s])

    def test_diff_sees_changes_beyond_report_caps(self) -> None:
        urls = b"".join(b"https://h%03d.example.invalid/\x00" % i for i in range(60))
        old = self._write("u1", urls)
        new = self._write("u2", urls + b"http://new.example.invalid/\x00")
        self.assertEqual(
            firmtriage.diff_binaries(old, new)["urls_added"], ["http://new.example.invalid/"]
        )

    def test_diff_symbols_beyond_4000(self) -> None:
        names = [f"fn_{i}" for i in range(5000)]
        old = self._write("s1", build_synthetic_elf64(extra_symbols=names))
        new = self._write("s2", build_synthetic_elf64(extra_symbols=["fn_new"] + names))
        diff = firmtriage.diff_binaries(old, new)
        self.assertEqual((diff["symbols_added"], diff["symbols_removed"]), (["fn_new"], []))

    def test_diff_reports_same_size_patch(self) -> None:
        elf = bytearray(build_synthetic_elf64())
        old = self._write("p1", bytes(elf))
        at = elf.index(b"\x55\x48\x89\xe5")
        elf[at : at + 2] = elf[at + 1 : at - 1 : -1]  # swap two bytes: same size and entropy
        diff = firmtriage.diff_binaries(old, self._write("p2", bytes(elf)))
        self.assertFalse(diff["identical"])
        self.assertEqual((diff["bytes_changed"], diff["first_difference"]), (2, at))
        self.assertEqual([s["name"] for s in diff["sections_changed"]], [".text"])
        self.assertIn("2 bytes differ", firmtriage.render_diff_markdown(diff))
        same = firmtriage.diff_binaries(old, old)
        self.assertTrue(same["identical"])
        self.assertIn("identical", firmtriage.render_diff_markdown(same))

    def test_mcp_indicator_output_is_capped(self) -> None:
        path = self._write("many", build_synthetic_elf64(extra_symbols=[f"imp_{'x' * 200}{i}" for i in range(3000)]))
        resp = mcp_server.handle_request(
            {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
             "params": {"name": "scan_secrets_and_sinks", "arguments": {"path": path}}}
        )
        assert resp is not None
        text = resp["result"]["content"][0]["text"]
        self.assertLess(len(text), 100_000)
        payload = json.loads(text)
        self.assertEqual(payload["omitted"]["imports"], 3000 - len(payload["imports"]))

    def test_credentials_never_reach_the_output(self) -> None:
        path = self._write(
            "creds",
            b'\x00AT+CWJAP="homenet","hunter2pw"\x00'
            b"https://admin:s3cretpw@fw.example.invalid/x\x00"
            b"Version 2.1 password=topsecret99\x00",
        )
        result = firmtriage.scan_binary(path)
        text = json.dumps(result) + firmtriage.render_markdown_report(result)
        for secret in ("hunter2pw", "s3cretpw", "topsecret99"):
            self.assertNotIn(secret, text)
        self.assertIn("fw.example.invalid/x", text)
        self.assertGreaterEqual(len(result["strings"]["potential_hardcoded_secrets"]), 3)

    def test_ident_bytes_alone_are_not_a_nested_elf(self) -> None:
        elf = build_synthetic_elf64()
        fake = b"\x00" * 64 + elf[:16] + b"\x00" * 64
        self.assertEqual(firmtriage.scan_binary(self._write("f", fake))["embedded_signatures"], [])
        real = firmtriage.scan_binary(self._write("r", b"\x00" * 64 + elf))["embedded_signatures"]
        self.assertEqual([(s["kind"], s["offset"]) for s in real], [("elf", 64)])

    def test_mcp_survives_hostile_lines(self) -> None:
        lines = b"\xff\xfe\n" + b"[" * 200_000 + b"\n" + b'{"jsonrpc":"2.0","id":7,"method":"ping"}\n'
        proc = subprocess.run(
            [sys.executable, "-m", "firmtriage.mcp_server"],
            input=lines, capture_output=True, cwd=REPO_ROOT, timeout=60,
        )
        replies = [json.loads(line) for line in proc.stdout.splitlines()]
        self.assertEqual([r.get("error", {}).get("code") for r in replies], [-32700, -32700, None])
        self.assertEqual(replies[-1]["id"], 7)
        self.assertEqual(proc.returncode, 0)

    def test_mcp_version_negotiation(self) -> None:
        def negotiated(version: str) -> str:
            resp = mcp_server.handle_request(
                {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": version}}
            )
            assert resp is not None
            return resp["result"]["protocolVersion"]

        self.assertEqual(negotiated("2024-11-05"), "2024-11-05")
        self.assertEqual(negotiated("2025-06-18"), "2025-06-18")
        self.assertEqual(negotiated("1999-01-01"), "2025-11-25")

    def test_cli_failures_have_nonzero_exit_and_no_traceback(self) -> None:
        from firmtriage import cli

        path = self._write("x", b"abc")
        err = io.StringIO()
        with mock.patch("sys.stderr", err), mock.patch.object(Path, "read_bytes", side_effect=PermissionError(13, "Permission denied")):
            self.assertEqual(cli.main(["scan", path]), 1)
        self.assertIn("Permission denied", err.getvalue())
        with (
            mock.patch.object(ghidra_bridge, "detect_ghidra_env", return_value={"ready": False}),
            mock.patch("sys.stdout", io.StringIO()),
        ):
            self.assertEqual(cli.main(["ghidra", path, "--lang", "x"]), 1)

    def test_cli_ghidra_keeps_elf_base_by_default(self) -> None:
        from firmtriage import cli

        self.assertEqual(cli.build_parser().parse_args(["ghidra", "f", "--lang", "x"]).base, "auto")

    def test_cli_output_on_legacy_code_page(self) -> None:
        proc = subprocess.run(
            [sys.executable, "-m", "firmtriage.cli", "scan", self._write("x", b"abc" * 99)],
            capture_output=True, cwd=REPO_ROOT, env={**os.environ, "PYTHONIOENCODING": "cp1252"},
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)

    def test_jdk_requirement_follows_ghidra_version(self) -> None:
        # application.java.min: 21 in Ghidra 12.0 and 12.1, 25 from 12.2.
        for version, jdk in (("12.0.4", 21), ("12.1", 21), ("12.2", 25)):
            with (
                mock.patch.object(ghidra_bridge, "_read_ghidra_version", return_value=version),
                mock.patch.object(ghidra_bridge, "_probe_java", return_value=("java", 21, "x")),
                mock.patch.dict(os.environ, {"GHIDRA_INSTALL_DIR": str(self.tmp_dir)}),
            ):
                (self.tmp_dir / "ghidraRun").touch()
                self.assertEqual(ghidra_bridge.detect_ghidra_env()["required_jdk_major"], jdk)


class TestZeroPIIAndHygiene(unittest.TestCase):
    def test_no_pii_or_private_paths_in_package(self) -> None:
        forbidden_patterns = [
            re.compile(r"/home/[a-zA-Z0-9_.-]+"),
            re.compile(r"/Users/[a-zA-Z0-9_.-]+"),
            re.compile(r"AKIA[0-9A-Z]{16}"),
            re.compile(r"ghp_[0-9A-Za-z]{36}"),
            re.compile(r"sk-[0-9A-Za-z]{20,}"),
        ]

        targets: list[Path] = []
        for path in [REPO_ROOT / "README.md", REPO_ROOT / "pyproject.toml"]:
            if path.is_file():
                targets.append(path)
        pkg_dir = REPO_ROOT / "firmtriage"
        if pkg_dir.is_dir():
            targets.extend(sorted(pkg_dir.glob("*.py")))

        self.assertGreater(len(targets), 0)
        for file_path in targets:
            content = file_path.read_text(encoding="utf-8")
            for pattern in forbidden_patterns:
                self.assertIsNone(
                    pattern.search(content),
                    f"Forbidden pattern {pattern.pattern!r} matched in {file_path}",
                )


if __name__ == "__main__":
    unittest.main()
