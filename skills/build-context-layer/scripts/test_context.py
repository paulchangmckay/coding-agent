#!/usr/bin/env python3
"""Synthetic checks for context.py. Run: python3 -B scripts/test_context.py"""
import contextlib
import copy
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import context

CONFIG = {
    "record_dirs": ["items"], "index_path": "knowledge/context-index.md",
    "types": {"thing": "A thing"}, "relations": {"uses": "Source uses target"},
    "statuses": {"proposed": "Intended", "accepted": "Agreed"},
    "bases": {"documented": "Written", "inferred": "Guessed"},
    "forbidden": [{"basis": "inferred", "status": "accepted"}],
}
EDGE = {"type": "uses", "to": "thing:b", "status": "proposed", "basis": "documented",
        "as_of": "2026-01-10", "sources": ["evidence.md#evidence"], "note": "Synthetic."}


class ContextTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        (self.root / "items").mkdir()
        (self.root / "evidence.md").write_text("# Evidence\n")
        self.config(CONFIG)
        self.record("a", [EDGE])
        self.record("b", [])

    def config(self, value):
        (self.root / context.CONFIG).write_text(json.dumps(value))

    def record(self, slug, relations):
        data = {"schema": 1, "id": "thing:" + slug, "type": "thing", "name": "Thing " + slug,
                "aliases": [], "sections": ["scope"], "relations": relations}
        (self.root / "items" / (slug + ".md")).write_text(
            "# T\n\n## Scope\n\nText.\n\n" + context.MARKER + "\n" + context.FENCE + "json\n"
            + json.dumps(data) + "\n" + context.FENCE + "\n")

    def run_cli(self, *args):
        out = io.StringIO()
        with mock.patch("sys.argv", ["context.py", "--root", str(self.root), *args]):
            with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
                return context.main(), out.getvalue()

    def test_index_validate_and_retrieve(self):
        self.assertEqual(self.run_cli("index", "--write")[0], 0)
        self.assertEqual(self.run_cli("validate")[0], 0)
        self.assertIn("uses", self.run_cli("show", "thing:b")[1])
        self.assertIn("Text.", self.run_cli("section", "Thing a", "scope")[1])
        self.assertIn("thing:a", self.run_cli("find", "thing a")[1])

    def test_bad_relationships_fail(self):
        changes = [{"type": "owns"}, {"status": "done"}, {"basis": "rumor"}, {"to": "thing:z"},
                   {"sources": []}, {"sources": ["missing.md"]}, {"sources": ["../x.md"]},
                   {"as_of": "2026-02-30"}, {"basis": "inferred", "status": "accepted"}]
        for change in changes:
            with self.subTest(change=change):
                self.record("a", [dict(EDGE, **change)])
                self.assertEqual(self.run_cli("validate")[0], 1)

    def test_bad_config_fails(self):
        changes = [{"index_path": "../out.md"}, {"index_path": "items/a.md"},
                   {"record_dirs": ["nowhere"]}, {"types": {}},
                   {"forbidden": [{"basis": "x", "status": "accepted"}]}]
        for change in changes:
            with self.subTest(change=change):
                self.config(dict(copy.deepcopy(CONFIG), **change))
                self.assertEqual(self.run_cli("validate")[0], 1)

    def test_changed_config_makes_index_stale(self):
        self.run_cli("index", "--write")
        changed = copy.deepcopy(CONFIG)
        changed["relations"]["uses"] = "New meaning"
        self.config(changed)
        self.assertIn("stale", self.run_cli("validate")[1])

    def test_never_overwrites_a_hand_written_file(self):
        target = self.root / "knowledge/context-index.md"
        target.parent.mkdir()
        target.write_text("My notes\n")
        self.assertEqual(self.run_cli("index", "--write")[0], 1)
        self.assertEqual(target.read_text(), "My notes\n")


if __name__ == "__main__":
    unittest.main()
