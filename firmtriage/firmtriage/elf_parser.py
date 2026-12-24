"""Zero-dependency ELF32/ELF64 and raw firmware binary parser."""

from __future__ import annotations

import hashlib
import struct
from pathlib import Path
from typing import Any

from .entropy import shannon_entropy

# ELF constants
_ELF_MAGIC = b"\x7fELF"
_ELFCLASS32 = 1
_ELFCLASS64 = 2
_ELFDATA2LSB = 1
_ELFDATA2MSB = 2

_ET_REL = 1
_ET_EXEC = 2
_ET_DYN = 3

_PT_LOAD = 1
_PT_DYNAMIC = 2
_PT_INTERP = 3
_PT_GNU_STACK = 0x6474E551
_PT_GNU_RELRO = 0x6474E552

_PF_X = 0x1

_SHT_SYMTAB = 2
_SHT_STRTAB = 3
_SHT_DYNAMIC = 6
_SHT_NOBITS = 8
_SHT_DYNSYM = 11

_SHF_WRITE = 0x1
_SHF_ALLOC = 0x2
_SHF_EXECINSTR = 0x4
_SHF_MERGE = 0x10
_SHF_STRINGS = 0x20
_SHF_TLS = 0x400

_SHN_UNDEF = 0
_STT_NOTYPE = 0
_STT_FUNC = 2

_DT_NULL = 0
_DT_HASH = 4
_DT_STRTAB = 5
_DT_SYMTAB = 6
_DT_STRSZ = 10
_DT_BIND_NOW = 24
_DT_FLAGS = 30
_DT_FLAGS_1 = 0x6FFFFFFB
_DF_BIND_NOW = 0x8
_DF_1_NOW = 0x1
_DF_1_PIE = 0x08000000

_ELF_MACHINES: dict[int, str] = {
    0: "none",
    2: "sparc",
    3: "x86",
    4: "m68k",
    8: "mips",
    10: "mips-rs3-le",
    20: "powerpc",
    21: "powerpc64",
    22: "s390",
    40: "arm",
    42: "sh",
    43: "sparcv9",
    50: "ia64",
    62: "x86_64",
    83: "avr",
    94: "xtensa",
    105: "msp430",
    183: "aarch64",
    243: "riscv",
    247: "bpf",
    258: "loongarch",
}

_CANARY_SYMBOLS = frozenset(
    {
        "__stack_chk_fail",
        "__stack_chk_guard",
        "__stack_smash_handler",
        "__intel_security_cookie",
    }
)

_PEM_HEADERS: tuple[tuple[bytes, str], ...] = (
    (b"-----BEGIN CERTIFICATE-----", "X.509 certificate"),
    (b"-----BEGIN PRIVATE KEY-----", "PKCS#8 private key"),
    (b"-----BEGIN RSA PRIVATE KEY-----", "RSA private key"),
    (b"-----BEGIN EC PRIVATE KEY-----", "EC private key"),
    (b"-----BEGIN ENCRYPTED PRIVATE KEY-----", "Encrypted private key"),
    (b"-----BEGIN OPENSSH PRIVATE KEY-----", "OpenSSH private key"),
    (b"-----BEGIN PUBLIC KEY-----", "Public key"),
)

# Memory guards only: a diff on capped lists invents or hides changes.
_MAX_SYMBOLS = 100_000
_MAX_IMPORTS = 100_000
_MAX_SIGNATURES = 100
_MAX_NAME_BYTES = 1024


def _read_cstr(blob: bytes, offset: int) -> str:
    if offset < 0 or offset >= len(blob):
        return ""
    limit = min(len(blob), offset + _MAX_NAME_BYTES)
    end = blob.find(b"\x00", offset, limit)
    text = blob[offset : limit if end == -1 else end].decode("utf-8", errors="replace")
    # Names come from an untrusted file and end up in Markdown: keep them on one line.
    return text if text.isprintable() else "".join(c if c.isprintable() else "\ufffd" for c in text)


def _format_sh_flags(flags: int) -> str:
    chars: list[str] = []
    if flags & _SHF_WRITE:
        chars.append("W")
    if flags & _SHF_ALLOC:
        chars.append("A")
    if flags & _SHF_EXECINSTR:
        chars.append("X")
    if flags & _SHF_MERGE:
        chars.append("M")
    if flags & _SHF_STRINGS:
        chars.append("S")
    if flags & _SHF_TLS:
        chars.append("T")
    return "".join(chars)


def _scan_embedded_signatures(data: bytes) -> list[dict[str, Any]]:
    """Scan raw bytes for common firmware filesystems, archives, certs, and images."""
    found: list[dict[str, Any]] = []
    total = len(data)

    def _add(kind: str, offset: int, detail: str) -> None:
        if len(found) < _MAX_SIGNATURES * 2:
            found.append({"kind": kind, "offset": offset, "detail": detail})

    # 1. SquashFS (LE/BE magics)
    for magic, label in (
        (b"hsqs", "SquashFS (little-endian)"),
        (b"sqsh", "SquashFS (big-endian)"),
        (b"shsq", "SquashFS (LE/alt)"),
        (b"qshs", "SquashFS (BE/alt)"),
    ):
        pos = 0
        while True:
            idx = data.find(magic, pos)
            if idx == -1:
                break
            pos = idx + 4
            valid = True
            detail = label
            if idx + 32 <= total:
                endian = "<" if magic in (b"hsqs", b"shsq") else ">"
                ver_major, ver_minor = struct.unpack_from(f"{endian}HH", data, idx + 28)
                if 1 <= ver_major <= 4 and ver_minor <= 16:
                    detail = f"{label} v{ver_major}.{ver_minor}"
                elif total - idx >= 96:
                    # Full superblock should have valid version if enough bytes exist
                    valid = False
            if valid:
                _add("squashfs", idx, detail)

    # 2. Gzip
    pos = 0
    while True:
        idx = data.find(b"\x1f\x8b\x08", pos)
        if idx == -1:
            break
        pos = idx + 3
        if idx + 10 <= total:
            flg = data[idx + 3]
            os_byte = data[idx + 9]
            if (flg & 0xE0) == 0 and (os_byte <= 13 or os_byte == 255):
                _add("gzip", idx, f"Gzip compressed stream (flags=0x{flg:02x})")
        elif idx + 4 <= total and (data[idx + 3] & 0xE0) == 0:
            _add("gzip", idx, "Gzip header")

    # 3. XZ
    pos = 0
    while True:
        idx = data.find(b"\xfd7zXZ\x00", pos)
        if idx == -1:
            break
        pos = idx + 6
        _add("xz", idx, "XZ compressed stream")

    # 4. LZMA (alone format with common lc=3,lp=0,pb=2 -> 0x5d, dict power-of-2)
    pos = 0
    while True:
        idx = data.find(b"\x5d\x00\x00", pos)
        if idx == -1:
            break
        pos = idx + 3
        if idx + 13 <= total:
            dict_size = struct.unpack_from("<I", data, idx + 1)[0]
            uncomp_size = struct.unpack_from("<Q", data, idx + 5)[0]
            is_pow2 = dict_size >= 4096 and (dict_size & (dict_size - 1)) == 0 and dict_size <= (1 << 28)
            valid_size = uncomp_size == 0xFFFFFFFFFFFFFFFF or (0 < uncomp_size <= (1 << 30))
            if is_pow2 and valid_size:
                _add("lzma", idx, f"LZMA stream (dict={dict_size})")

    # 5. U-Boot uImage
    pos = 0
    while True:
        idx = data.find(b"\x27\x05\x19\x56", pos)
        if idx == -1:
            break
        pos = idx + 4
        detail = "U-Boot legacy uImage"
        if idx + 64 <= total:
            img_size = struct.unpack_from(">I", data, idx + 12)[0]
            name_raw = data[idx + 32 : idx + 64].split(b"\x00", 1)[0]
            name = name_raw.decode("ascii", errors="ignore").strip()
            if name:
                detail = f"U-Boot uImage '{name}' (size={img_size})"
            else:
                detail = f"U-Boot uImage (size={img_size})"
        _add("uimage", idx, detail)

    # 6. FDT / DTB (Flattened Device Tree)
    pos = 0
    while True:
        idx = data.find(b"\xd0\x0d\xfe\xed", pos)
        if idx == -1:
            break
        pos = idx + 4
        if idx + 40 <= total:
            totalsize, off_struct, off_strings, _off_rsv, version = struct.unpack_from(
                ">5I", data, idx + 4
            )
            if 40 <= totalsize <= 64 * 1024 * 1024 and version <= 20 and off_struct < totalsize and off_strings <= totalsize:
                _add("dtb", idx, f"Flattened Device Tree v{version} (size={totalsize})")
        elif idx + 8 <= total:
            totalsize = struct.unpack_from(">I", data, idx + 4)[0]
            if 40 <= totalsize <= 64 * 1024 * 1024:
                _add("dtb", idx, f"Flattened Device Tree (size={totalsize})")

    # 7. PEM certificates / keys
    for marker, desc in _PEM_HEADERS:
        pos = 0
        while True:
            idx = data.find(marker, pos)
            if idx == -1:
                break
            pos = idx + len(marker)
            _add("pem", idx, f"PEM {desc}")

    # 8. Nested ELF (offset > 0)
    pos = 1
    while True:
        idx = data.find(_ELF_MAGIC, pos)
        if idx == -1:
            break
        pos = idx + 4
        if idx + 24 <= total:
            ei_class = data[idx + 4]
            ei_data = data[idx + 5]
            ei_ver = data[idx + 6]
            if ei_class in (_ELFCLASS32, _ELFCLASS64) and ei_data in (_ELFDATA2LSB, _ELFDATA2MSB) and ei_ver == 1:
                # libc and loaders carry bare e_ident templates: check the next fields too.
                order = "<" if ei_data == _ELFDATA2LSB else ">"
                nested_type, nested_machine, nested_version = struct.unpack_from(f"{order}HHI", data, idx + 16)
                if nested_type not in (1, 2, 3, 4) or nested_machine == 0 or nested_version != 1:
                    continue
                bits = "64" if ei_class == _ELFCLASS64 else "32"
                _add("elf", idx, f"Nested ELF{bits}")

    # 9. ZIP local file header
    pos = 0
    while True:
        idx = data.find(b"PK\x03\x04", pos)
        if idx == -1:
            break
        pos = idx + 4
        if idx + 30 <= total:
            ver_needed, _gp_flag, comp_method = struct.unpack_from("<HHH", data, idx + 4)
            fname_len = struct.unpack_from("<H", data, idx + 26)[0]
            if ver_needed <= 63 and comp_method in (0, 8, 9, 12, 14) and 0 < fname_len <= 512:
                fname = ""
                if idx + 30 + fname_len <= total:
                    fname = data[idx + 30 : idx + 30 + fname_len].decode("utf-8", errors="ignore")
                detail = f"ZIP entry '{fname}'" if fname else "ZIP archive"
                _add("zip", idx, detail)

    found.sort(key=lambda item: (item["offset"], item["kind"]))
    return found[:_MAX_SIGNATURES]


def _detect_cortex_m(data: bytes) -> dict[str, Any]:
    """Heuristically detect an ARM Cortex-M vector table at offset 0 of a raw binary."""
    empty = {
        "detected": False,
        "initial_sp": None,
        "reset_handler": None,
        "guessed_base": None,
    }
    if len(data) < 16:
        return empty

    initial_sp, reset_handler = struct.unpack_from("<II", data, 0)

    # Initial SP must be 4-byte aligned in typical Cortex-M SRAM region (0x10000000..0x30000000)
    if initial_sp == 0 or (initial_sp & 0x3) != 0:
        return empty
    if not (0x10000000 <= initial_sp <= 0x30000000):
        return empty

    # Reset handler must have Thumb bit set (odd) and live in valid code address space
    if (reset_handler & 0x1) == 0:
        return empty
    reset_addr = reset_handler & ~1
    if reset_addr < 0x10 or reset_addr >= 0x40000000:
        return empty

    # Validate additional core exception vectors (NMI, HardFault, MemManage, BusFault) if present
    check_words = min(6, len(data) // 4)
    for i in range(2, check_words):
        vec = struct.unpack_from("<I", data, i * 4)[0]
        if vec != 0:
            if (vec & 0x1) == 0:
                return empty
            # Non-zero exception handlers should be within 32MB of reset_handler
            if abs((vec & ~1) - reset_addr) > 0x02000000:
                return empty

    # Infer flash base address from reset_handler and image size
    guessed_base_int: int | None = None
    candidate_bases = (
        0x08040000,
        0x08020000,
        0x08010000,
        0x08008000,
        0x08004000,
        0x08000000,
        0x10000000,
        0x20000000,
        0x00020000,
        0x00010000,
        0x00004000,
        0x00000000,
    )
    img_span = max(len(data), 0x10000)
    # Prefer standard base where reset_addr lies within image size
    for base in sorted(candidate_bases):
        if base <= reset_addr < base + len(data):
            guessed_base_int = base
            break
    if guessed_base_int is None:
        for base in candidate_bases:
            if base <= reset_addr < base + img_span:
                guessed_base_int = base
                break
    if guessed_base_int is None:
        guessed_base_int = reset_addr & 0xFFFF0000

    return {
        "detected": True,
        "initial_sp": f"0x{initial_sp:08x}",
        "reset_handler": f"0x{reset_handler:08x}",
        "guessed_base": f"0x{guessed_base_int:08x}",
    }


def _parse_elf(data: bytes) -> dict[str, Any] | None:
    """Parse ELF32/ELF64 headers, sections, symbols, imports, and hardening flags."""
    total = len(data)
    if total < 52 or not data.startswith(_ELF_MAGIC):
        return None

    ei_class = data[4]
    ei_data = data[5]
    if ei_class not in (_ELFCLASS32, _ELFCLASS64) or ei_data not in (_ELFDATA2LSB, _ELFDATA2MSB):
        return None

    is_64 = ei_class == _ELFCLASS64
    endian = "<" if ei_data == _ELFDATA2LSB else ">"
    endian_name = "little" if ei_data == _ELFDATA2LSB else "big"
    fmt_name = "elf64" if is_64 else "elf32"

    if is_64:
        if total < 64:
            return None
        (
            e_type,
            e_machine,
            _e_version,
            e_entry,
            e_phoff,
            e_shoff,
            _e_flags,
            _e_ehsize,
            e_phentsize,
            e_phnum,
            e_shentsize,
            e_shnum,
            e_shstrndx,
        ) = struct.unpack_from(f"{endian}HHIQQQIHHHHHH", data, 16)
    else:
        (
            e_type,
            e_machine,
            _e_version,
            e_entry,
            e_phoff,
            e_shoff,
            _e_flags,
            _e_ehsize,
            e_phentsize,
            e_phnum,
            e_shentsize,
            e_shnum,
            e_shstrndx,
        ) = struct.unpack_from(f"{endian}HHIIIIIHHHHHH", data, 16)

    arch = _ELF_MACHINES.get(e_machine, f"machine-{e_machine}")

    # Parse Program Headers for hardening & dynamic info
    has_gnu_stack = False
    gnu_stack_exec = False
    has_gnu_relro = False
    has_interp = False
    pt_dynamic_range: tuple[int, int] | None = None
    load_segments: list[tuple[int, int, int]] = []  # (vaddr, file offset, file size)
    warnings: list[str] = []
    ph_missing = False

    ph_min_size = 56 if is_64 else 32
    if e_phoff and e_phnum and e_phentsize >= ph_min_size:
        max_ph = min(e_phnum, 1024)
        for i in range(max_ph):
            off = e_phoff + i * e_phentsize
            if off + ph_min_size > total:
                ph_missing = True
                break
            if is_64:
                p_type, p_flags, p_offset, p_vaddr, _p_paddr, p_filesz = struct.unpack_from(
                    f"{endian}IIQQQQ", data, off
                )
            else:
                p_type, p_offset, p_vaddr, _p_paddr, p_filesz, _p_memsz, p_flags = struct.unpack_from(
                    f"{endian}IIIIIII", data, off
                )
            if p_type == _PT_LOAD:
                load_segments.append((p_vaddr, p_offset, p_filesz))
            elif p_type == _PT_GNU_STACK:
                has_gnu_stack = True
                gnu_stack_exec = bool(p_flags & _PF_X)
            elif p_type == _PT_GNU_RELRO:
                has_gnu_relro = True
            elif p_type == _PT_INTERP:
                has_interp = True
            elif p_type == _PT_DYNAMIC:
                pt_dynamic_range = (p_offset, p_filesz)

    # Parse Section Headers
    raw_sections: list[dict[str, Any]] = []
    sh_missing = False
    sh_min_size = 64 if is_64 else 40
    if e_shoff and e_shnum and e_shentsize >= sh_min_size:
        max_sh = min(e_shnum, 4096)
        for i in range(max_sh):
            off = e_shoff + i * e_shentsize
            if off + sh_min_size > total:
                sh_missing = True
                break
            if is_64:
                (
                    sh_name,
                    sh_type,
                    sh_flags,
                    sh_addr,
                    sh_offset,
                    sh_size,
                    sh_link,
                    _sh_info,
                    _sh_addralign,
                    sh_entsize,
                ) = struct.unpack_from(f"{endian}IIQQQQIIQQ", data, off)
            else:
                (
                    sh_name,
                    sh_type,
                    sh_flags,
                    sh_addr,
                    sh_offset,
                    sh_size,
                    sh_link,
                    _sh_info,
                    _sh_addralign,
                    sh_entsize,
                ) = struct.unpack_from(f"{endian}IIIIIIIIII", data, off)
            raw_sections.append(
                {
                    "sh_name": sh_name,
                    "sh_type": sh_type,
                    "sh_flags": sh_flags,
                    "sh_addr": sh_addr,
                    "sh_offset": sh_offset,
                    "sh_size": sh_size,
                    "sh_link": sh_link,
                    "sh_entsize": sh_entsize,
                }
            )

    # Resolve section header string table
    shstrtab = b""
    if 0 <= e_shstrndx < len(raw_sections):
        sec = raw_sections[e_shstrndx]
        s_off, s_size = sec["sh_offset"], sec["sh_size"]
        if 0 <= s_off < total:
            shstrtab = data[s_off : min(total, s_off + s_size)]

    sections: list[dict[str, Any]] = []
    has_symtab = False
    dynamic_ranges: list[tuple[int, int]] = []
    if pt_dynamic_range is not None:
        dynamic_ranges.append(pt_dynamic_range)

    symbols_seen: set[str] = set()
    symbols: list[str] = []
    imports_seen: set[str] = set()
    imports: list[str] = []

    def _read_symbols(start: int, stop: int, ent_size: int, strtab: bytes) -> None:
        min_ent = 24 if is_64 else 16
        ent_size = ent_size or min_ent
        if ent_size < min_ent or not 0 <= start < total:
            return
        for pos in range(start, min(total, stop) - min_ent + 1, ent_size):
            if is_64:
                st_name, st_info, _other, st_shndx = struct.unpack_from(f"{endian}IBBH", data, pos)
            else:
                st_name, _value, _size, st_info, _other, st_shndx = struct.unpack_from(
                    f"{endian}IIIBBH", data, pos
                )
            if st_name == 0:
                continue
            sym_name = _read_cstr(strtab, st_name)
            # .symtab spells versioned imports "name@GLIBC_x"; .dynsym just "name".
            sym_name = sym_name[:1] + sym_name[1:].split("@", 1)[0]
            if not sym_name:
                continue
            if sym_name not in symbols_seen and len(symbols) < _MAX_SYMBOLS:
                symbols_seen.add(sym_name)
                symbols.append(sym_name)
            if st_shndx == _SHN_UNDEF and (st_info & 0xF) in (_STT_FUNC, _STT_NOTYPE):
                if sym_name not in imports_seen and len(imports) < _MAX_IMPORTS:
                    imports_seen.add(sym_name)
                    imports.append(sym_name)

    for sec in raw_sections:
        name = _read_cstr(shstrtab, sec["sh_name"])
        s_off = sec["sh_offset"]
        s_size = sec["sh_size"]
        if sec["sh_type"] == _SHT_NOBITS or s_size == 0 or s_off >= total:
            sec_entropy = 0.0
            sec_sha256 = None
        else:
            sec_bytes = data[s_off : min(total, s_off + s_size)]
            sec_entropy = shannon_entropy(sec_bytes)
            sec_sha256 = hashlib.sha256(sec_bytes).hexdigest()

        if name or sec["sh_type"] != 0:
            sections.append(
                {
                    "name": name or f"sec_{s_off:x}",
                    "offset": s_off,
                    "size": s_size,
                    "vaddr": sec["sh_addr"],
                    "flags": _format_sh_flags(sec["sh_flags"]),
                    "entropy": sec_entropy,
                    "sha256": sec_sha256,
                }
            )

        if sec["sh_type"] == _SHT_DYNAMIC and pt_dynamic_range is None:
            dynamic_ranges.append((s_off, s_size))

        if sec["sh_type"] in (_SHT_SYMTAB, _SHT_DYNSYM):
            if sec["sh_type"] == _SHT_SYMTAB and s_size > 0:
                has_symtab = True
            link = sec["sh_link"]
            if 0 <= link < len(raw_sections):
                str_sec = raw_sections[link]
                str_off, str_size = str_sec["sh_offset"], str_sec["sh_size"]
                strtab = data[str_off : min(total, str_off + str_size)] if 0 <= str_off < total else b""
            else:
                strtab = b""

            _read_symbols(s_off, s_off + s_size, sec["sh_entsize"], strtab)

    # Parse dynamic entries for BIND_NOW and DF_1_PIE
    has_bind_now = False
    has_df_1_pie = False
    dyn_values: dict[int, int] = {}
    dyn_step = 16 if is_64 else 8
    dyn_fmt = f"{endian}qQ" if is_64 else f"{endian}iI"
    for d_off, d_size in dynamic_ranges:
        if d_off < 0 or d_off >= total:
            continue
        d_end = min(total, d_off + d_size)
        pos = d_off
        while pos + dyn_step <= d_end:
            d_tag, d_val = struct.unpack_from(dyn_fmt, data, pos)
            pos += dyn_step
            if d_tag == _DT_NULL:
                break
            dyn_values.setdefault(d_tag, d_val)
            if d_tag == _DT_BIND_NOW:
                has_bind_now = True
            elif d_tag == _DT_FLAGS and (d_val & _DF_BIND_NOW):
                has_bind_now = True
            elif d_tag == _DT_FLAGS_1:
                if d_val & _DF_1_NOW:
                    has_bind_now = True
                if d_val & _DF_1_PIE:
                    has_df_1_pie = True

    # Without a section table (sstrip, some vendor images) the loader's own view
    # in PT_DYNAMIC still names the dynamic symbols.
    if not raw_sections and _DT_SYMTAB in dyn_values and _DT_STRTAB in dyn_values:

        def _file_offset(vaddr: int) -> int:
            for seg_vaddr, seg_off, seg_size in load_segments:
                if seg_vaddr <= vaddr < seg_vaddr + seg_size:
                    return seg_off + vaddr - seg_vaddr
            return -1

        sym_off = _file_offset(dyn_values[_DT_SYMTAB])
        str_off = _file_offset(dyn_values[_DT_STRTAB])
        hash_off = _file_offset(dyn_values.get(_DT_HASH, -1))
        sym_ent = 24 if is_64 else 16
        if hash_off >= 0 and hash_off + 8 <= total:
            sym_end = sym_off + sym_ent * struct.unpack_from(f"{endian}I", data, hash_off + 4)[0]
        else:
            # DT_GNU_HASH gives no direct count; linkers place .dynstr right after .dynsym.
            sym_end = str_off
        if sym_off >= 0 and 0 <= str_off < total:
            str_end = str_off + dyn_values.get(_DT_STRSZ, 0)
            _read_symbols(sym_off, sym_end, sym_ent, data[str_off:str_end])

    if ph_missing or sh_missing or any(off + size > total for _, off, size in load_segments):
        warnings.append("ELF file is truncated: headers point past the end of the file")

    # Hardening flags (None = cannot be determined from this file)
    nx: bool | None = (not gnu_stack_exec) if has_gnu_stack else False
    pie: bool | None = (e_type == _ET_DYN) and (has_interp or has_df_1_pie or e_entry != 0 or not raw_sections)
    if e_type == _ET_DYN and not pie:
        # Shared library / minimal ET_DYN ELF still compiled position-independently
        pie = True
    relro: str | None
    if has_gnu_relro:
        relro = "full" if has_bind_now else "partial"
    else:
        relro = "none"

    canary: bool | None = any(
        sym in _CANARY_SYMBOLS or sym.startswith("__stack_chk_fail")
        for sym in symbols_seen
    )
    stripped: bool | None = not has_symtab
    if not canary and not has_symtab and not imports:
        canary = None
    if sh_missing:
        stripped = None
        if not canary:
            canary = None
    if e_type == _ET_REL or not e_phnum or ph_missing:
        nx = relro = None
        if e_type != _ET_DYN:
            pie = None

    return {
        "format": fmt_name,
        "arch": arch,
        "endianness": endian_name,
        "entry_point": f"0x{e_entry:x}",
        "sections": sections,
        "symbols": symbols,
        "imports": sorted(imports),
        "hardening": {
            "nx": nx,
            "pie": pie,
            "relro": relro,
            "canary": canary,
            "stripped": stripped,
        },
        "warnings": warnings,
    }


def parse_binary(path: str | Path) -> dict[str, Any]:
    """Parse an ELF or raw firmware binary into a structured metadata dictionary."""
    file_path = Path(path)
    data = file_path.read_bytes()
    return parse_binary_bytes(data, str(file_path))


def parse_binary_bytes(data: bytes, path_str: str) -> dict[str, Any]:
    """Parse raw bytes with an associated path string (internal helper)."""
    sha256 = hashlib.sha256(data).hexdigest()
    embedded = _scan_embedded_signatures(data)
    elf_info = _parse_elf(data)

    if elf_info is not None:
        return {
            "path": path_str,
            "size_bytes": len(data),
            "sha256": sha256,
            "format": elf_info["format"],
            "arch": elf_info["arch"],
            "endianness": elf_info["endianness"],
            "entry_point": elf_info["entry_point"],
            "sections": elf_info["sections"],
            "symbols": elf_info["symbols"],
            "imports": elf_info["imports"],
            "hardening": elf_info["hardening"],
            "warnings": elf_info["warnings"],
            "embedded_signatures": embedded,
            "cortex_m_hint": {
                "detected": False,
                "initial_sp": None,
                "reset_handler": None,
                "guessed_base": None,
            },
        }

    cortex_m = _detect_cortex_m(data)
    return {
        "path": path_str,
        "size_bytes": len(data),
        "sha256": sha256,
        "format": "raw",
        "arch": "arm-cortex-m" if cortex_m["detected"] else "unknown",
        "endianness": "little" if cortex_m["detected"] else "unknown",
        "entry_point": None,
        "sections": [],
        "symbols": [],
        "imports": [],
        "hardening": {
            "nx": None,
            "pie": None,
            "relro": None,
            "canary": None,
            "stripped": None,
        },
        "warnings": ["ELF magic present, but the header is incomplete or invalid"]
        if data.startswith(_ELF_MAGIC)
        else [],
        "embedded_signatures": embedded,
        "cortex_m_hint": cortex_m,
    }
