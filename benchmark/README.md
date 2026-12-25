# When leaving out a topic looks like progress

The baseline is the [NIST trec_eval test fixture](https://github.com/usnistgov/trec_eval/tree/5a3423cf19024371c2ca8c666ac70d83b4a36b71/test). It contains 3,681 judgments and 1,500 scored entries across three topics. The candidate is a controlled intervention. Remove all 500 results for topic 303 and leave everything else untouched.

| Cutoff | Original nDCG | Candidate on returned topics | Candidate on all judged topics |
|---:|---:|---:|---:|
| 5 | 0.276807 | 0.415210 | 0.276807 |
| 10 | 0.301577 | 0.452366 | 0.301577 |
| 20 | 0.352543 | 0.503352 | 0.335568 |
| 50 | 0.379901 | 0.462817 | 0.308545 |
| 100 | 0.391620 | 0.410597 | 0.273731 |

At 50, topic 303 contributes 0.214069 approximately. Dropping it reduces the numerator, but dividing by two instead of three conceals the loss. At 5 and 10 its score was already zero. An aggregate regression check alone misses the outage at those cutoffs.

## Reproduce

From the project root with Python 3.10 or later, run the commands below. The first command downloads two pinned test files and verifies their SHA-256 digests. To stay offline, append a directory containing qrels.test and results.test to that command.

```sh
python -m benchmark.reproduce
node tests/web.cjs
git diff --exit-code -- benchmark/measured.json web/sample.js
```

The [paired reports](measured.json) use the same judgments for both runs. The browser fixture stores only rank labels, tie positions and positive counts. Each topic's rank aliases preserve the original tie order. The optional tied-score scenario groups consecutive distinct scores into bands of ten and keeps existing ties intact. It is a controlled sensitivity check.

The reference comparison uses pytrec-eval-terrier 0.5.11 on the original run. Run `python -m benchmark.reference` after installing that optional package. The 45 checks cover three metrics at five cutoffs on three topics.

This small fixture demonstrates an averaging failure. It says nothing about the quality of any production retriever.
