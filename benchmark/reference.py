"""Optional reference scorer. Run with python -m benchmark.reference [fixture directory]."""
import pytrec_eval
from rankprobe import compare
from .reproduce import load

qrels, run = load("qrels.test"), load("results.test")
checks = 0
for k in (5, 10, 20, 50, 100):
    ref = pytrec_eval.RelevanceEvaluator(qrels, {f"ndcg_cut.{k}", f"recall.{k}", f"P.{k}"}).evaluate(run)
    for row in compare(qrels, run, run, k)["topics"]:
        for name, key in [("ndcg", "ndcg_cut"), ("precision", "P"), ("recall", "recall")]:
            expected = ref[row["topic"]][f"{key}_{k}"]
            if abs(row["baseline"][name] - expected) > 1e-10:
                raise ValueError((k, row["topic"], name))
            checks += 1
print(f"{checks} reference comparisons passed")
