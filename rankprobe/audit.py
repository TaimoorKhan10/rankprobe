"""Binary retrieval metrics. No network access or third-party dependencies."""
from itertools import groupby
from math import isfinite, log2
from statistics import mean


def parse(lines, *, judgments=False):
    data = {}
    tag = None
    for i, line in enumerate(lines, 1):
        if not line.strip():
            continue
        fields = line.split()
        if len(fields) != (4 if judgments else 6):
            raise ValueError(f"line {i}: expected {'four qrels' if judgments else 'six run'} fields")
        q, _, d, number = fields[:4]
        if judgments:
            value = int(number)
            if abs(value) > 2**53 - 1:
                raise ValueError(f"line {i}: judgment out of range")
            if value < 0:
                continue
        else:
            value = float(fields[4])
            if not isfinite(value) or not 1 <= int(number) <= 2**53 - 1:
                raise ValueError(f"line {i}: invalid rank or score")
            if tag is not None and tag != fields[5]:
                raise ValueError(f"line {i}: multiple run tags")
            tag = fields[5]
        if d in data.setdefault(q, {}):
            raise ValueError(f"line {i}: duplicate topic and document")
        data[q][d] = value
    if judgments and not data:
        raise ValueError("no judged topics")
    return data


def metrics(labels, scores, k):
    relevant = sum(v > 0 for v in labels.values())
    order = sorted(scores, key=lambda d: (scores[d], d), reverse=True)
    weights = [1 / log2(i + 2) for i in range(min(k, len(order)))]
    ideal = sum(1 / log2(i + 2) for i in range(min(k, relevant))) or 1
    low = high = ties = pos = 0
    for _, group in groupby(order, key=scores.get):
        if pos >= k:
            break
        docs = list(group)
        n = len(docs)
        hits = sum(labels.get(d, 0) > 0 for d in docs)
        high += sum(weights[pos:pos + hits])
        low += sum(weights[pos + n - hits:pos + n])
        ties += int(n > 1)
        pos += n
    top = order[:k]
    ranks = [i for i, doc in enumerate(top) if labels.get(doc, 0) > 0]
    return {
        "ndcg": sum(weights[i] for i in ranks) / ideal,
        "low": low / ideal, "high": high / ideal, "ties": ties,
        "recall": len(ranks) / (relevant or 1),
        "precision": len(ranks) / k, "rr": 1 / (1 + ranks[0]) if ranks else 0,
        "unjudged": sum(doc not in labels for doc in top),
        "returned": len(top), "hits": len(ranks),
    }


def compare(qrels, baseline, candidate, k=10):
    if not qrels or type(k) is not int or not 1 <= k <= 10000:
        raise ValueError("need judged queries and an integer cutoff between 1 and 10000")
    rows = []
    for q, labels in sorted(qrels.items()):
        a = metrics(labels, baseline.get(q, {}), k)
        b = metrics(labels, candidate.get(q, {}), k)
        rows.append({"topic": q, "baseline": a, "candidate": b,
                     "delta": b["ndcg"] - a["ndcg"]})
    report = {"k": k, "topics": rows}
    for name, run in [("baseline", baseline), ("candidate", candidate)]:
        observed = [row[name]["ndcg"] for row in rows if run.get(row["topic"])]
        report[name] = {
            "missing": sorted(q for q in qrels if not run.get(q)),
            "extra": sorted(run.keys() - qrels.keys()),
            "present_only": mean(observed) if observed else None,
            **{m: mean(row[name][m] for row in rows)
               for m in ("ndcg", "low", "high", "precision", "recall", "rr")},
        }
    report["delta"] = report["candidate"]["ndcg"] - report["baseline"]["ndcg"]
    return report
