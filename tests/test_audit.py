import itertools
import json
import math
import random
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from rankprobe import compare, parse
from rankprobe.audit import metrics


class AuditTests(unittest.TestCase):
    def test_missing_and_extra(self):
        qrels = {"a": {"d": 1}, "b": {"e": 1}}
        report = compare(qrels, qrels, {"a": {"d": 1}, "extra": {"d": 1}})
        self.assertEqual(report["candidate"]["missing"], ["b"])
        self.assertEqual(report["candidate"]["extra"], ["extra"])
        self.assertEqual(report["candidate"]["present_only"], 1)
        self.assertEqual(report["delta"], -0.5)
        self.assertIsNone(compare(qrels, qrels, {})["candidate"]["present_only"])

    def test_all_tie_orders(self):
        rng = random.Random(13)
        for _ in range(120):
            scores = {str(i): rng.randrange(3) for i in range(6)}
            labels = {d: rng.randrange(2) for d in scores}
            k = rng.randrange(1, 7)
            groups = [itertools.permutations([d for d in scores if scores[d] == v]) for v in (2, 1, 0)]
            values = []
            for order in itertools.product(*groups):
                ranked = sum(order, ())
                values.append(sum(labels[d] / math.log2(i+2) for i, d in enumerate(ranked[:k])) /
                              (sum(1 / math.log2(i+2) for i in range(min(k, sum(labels.values())))) or 1))
            m = metrics(labels, scores, k)
            self.assertAlmostEqual(m["low"], min(values))
            self.assertAlmostEqual(m["high"], max(values))

    def test_short_results(self):
        m = metrics({"a": 2, "c": 1}, {"b": 3, "a": 1}, 10)
        self.assertEqual((m["precision"], m["recall"], m["rr"], m["unjudged"]), (0.1, 0.5, 0.5, 1))
        self.assertEqual(metrics({}, {"a": 0}, 1)["ndcg"], 0)

    def test_invalid(self):
        for raw in ["1 Q0 a 1 nan t", "1 Q0 a 1 0 t\n1 Q0 a 2 0 t",
                    "1 Q0 a 1 0 t\n2 Q0 b 1 0 u", "1 Q0 a 0 0 t", "x"]:
            with self.assertRaises(ValueError):
                parse(raw.splitlines())
        for k in [0, 10001, False, 0.1]:
            with self.assertRaises(ValueError):
                compare({"q": {}}, {}, {}, k)

    def test_gate(self):
        with tempfile.TemporaryDirectory() as tmp:
            a, b, q = [Path(tmp) / f for f in "abq"]
            q.write_text("1 0 a 1\n2 0 b 0\n")
            a.write_text("1 Q0 a 1 3 x\n2 Q0 b 1 3 x\n")
            b.write_text("1 Q0 a 1 3 x\n")
            def run(candidate):
                return subprocess.run([sys.executable, "-m", "rankprobe", q, a, candidate, "--gate", "--json"],
                                      capture_output=True, text=True)
            self.assertEqual(run(a).returncode, 0)
            self.assertEqual(run(b).returncode, 1)
            self.assertEqual(json.loads(run(b).stdout)["delta"], 0)
            self.assertEqual(run(q).returncode, 2)
