import argparse
import json
import sys
from pathlib import Path
from .audit import compare, parse


def main():
    parser = argparse.ArgumentParser(description="Compare two TREC runs on a fixed set of judgments.")
    for name in ("qrels", "baseline", "candidate"):
        parser.add_argument(name, type=Path)
    parser.add_argument("-k", type=int, default=10)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--gate", action="store_true", help="fail on missing candidate topics or a lower mean nDCG")
    args = parser.parse_args()
    def read(path, judgments=False):
        with path.open(encoding="utf-8-sig") as file:
            return parse(file, judgments=judgments)
    try:
        report = compare(read(args.qrels, True), read(args.baseline), read(args.candidate), args.k)
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print(f"{len(report['topics'])} judged topics | binary nDCG@{args.k}")
        for name in ("baseline", "candidate"):
            m = report[name]
            print(f"{name:10} {m['ndcg']:.5f}  tie range [{m['low']:.5f}, {m['high']:.5f}]"
                  f"  missing {len(m['missing'])}  extra {len(m['extra'])}")
        print(f"Change {report['delta']:+.5f}")
        for row in sorted(report["topics"], key=lambda x: x["delta"])[:5]:
            print(f"{row['topic']}  {row['delta']:+.5f}")
    return int(args.gate and (bool(report["candidate"]["missing"]) or report["delta"] < -1e-12))


if __name__ == "__main__":
    sys.exit(main())
