"""The privacy check must find list entries whatever their capitals. Only made-up words here."""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_mmwave_pro_pack as pack


class AuditTest(unittest.TestCase):
    def test_entries_match_whatever_their_capitals(self):
        with tempfile.TemporaryDirectory() as tmp:
            denylist = Path(tmp) / "list.txt"
            denylist.write_text("# comment\n\nZorblaxian Q\n", encoding="utf-8")
            tokens = pack._load_forbidden_tokens(denylist)
        with mock.patch.object(pack, "FORBIDDEN_TOKENS", tokens):
            for text in ("by Zorblaxian Q", "by zorblaxian q", "BY ZORBLAXIAN Q"):
                with self.assertRaises(RuntimeError):
                    pack.audit_text(text, "sample")
            pack.audit_text("# comment, nothing private", "sample")


if __name__ == "__main__":
    unittest.main()
