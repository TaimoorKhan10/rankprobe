"""Run from repo root with python -m benchmark.reproduce [local fixture directory]."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.request import urlopen
from rankprobe import compare, parse

REV = "5a3423cf19024371c2ca8c666ac70d83b4a36b71"
DIGESTS = {"qrels.test": "6c44a070a10bfb14b123cadc597227fc63c1acec109bc6d1e5a6bc4763906698",
           "results.test": "69019319f6cb9ce861b4ad08d90898170d3d2b27da580fb3cba59e557ff2fd20"}


def load(name):
    if len(sys.argv) > 1:
        data = (Path(sys.argv[1]) / name).read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/usnistgov/trec_eval/{REV}/test/{name}"
        with urlopen(url, timeout=30) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != DIGESTS[name]:
        raise ValueError("fixture digest mismatch")
    return parse(data.decode().splitlines(), judgments=name == "qrels.test")


if __name__ == "__main__":
    qrels, run = load("qrels.test"), load("results.test")
    # Export rank judgments, not the source files. Preserve exact score groups.
    sample = {}
    for q, docs in run.items():
        ranking = sorted(docs, key=lambda d: (docs[d], d), reverse=True)
        sample[q] = {
            "positive": sum(v > 0 for v in qrels[q].values()),
            "grades": "".join("+" if qrels[q].get(d, 0) > 0 else "-" if d in qrels[q] else "?" for d in ranking),
            "tie": [i for i in range(1, len(ranking)) if docs[ranking[i]] == docs[ranking[i-1]]],
        }
    Path("web/sample.js").write_text("const sample = " + json.dumps(sample, sort_keys=True) + ";\n")
    result = {}
    for k in [5, 10, 20, 50, 100]:
        report = compare(qrels, run, {q: docs for q, docs in run.items() if q != "303"}, k)
        result[k] = report
        print(k, *[round(x, 6) for x in [report["baseline"]["ndcg"], report["candidate"]["present_only"], report["candidate"]["ndcg"]]])
    Path("benchmark/measured.json").write_text(json.dumps(result, indent=2) + "\n")
