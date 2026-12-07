import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from scripts.export_gdb_geoparquet import safe_name, resolve_gdb


class GdbExportUtilityTests(unittest.TestCase):
    def test_safe_name_removes_path_unsafe_characters(self):
        self.assertEqual(safe_name("园区/产业 用地"), "园区_产业_用地")

    def test_resolve_gdb_rejects_unsupported_source(self):
        with TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                resolve_gdb(Path(tmp) / "source.rar", Path(tmp))


if __name__ == "__main__":
    unittest.main()
