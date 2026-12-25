# Rankprobe

**Would your search metrics improve if your hardest queries stopped returning results?**

Compare two retrieval runs against the same judgments. Inspect missing topics, see how tied scores affect nDCG, and fail a build if a candidate silently drops queries.

[Open the browser tool](https://rankprobe.publicmug1.chatgpt.site) · [Reproduce the benchmark](benchmark) · [BEIR contribution](https://github.com/beir-cellar/beir/pull/241)

[![Topic 303 disappears from the candidate, yielding two different means](benchmark/ranks.svg)](https://rankprobe.publicmug1.chatgpt.site)

In the [NIST test run](benchmark), removing topic 303 makes nDCG@50 appear to rise from **0.380 to 0.463** when averaging only returned topics. Scoring all three judged topics reveals a drop to **0.309**. No other ranking changed.

## Use your own data

Open the [web app](https://rankprobe.publicmug1.chatgpt.site) or open `web/index.html` offline. Select **Open files** and choose a qrels file and two TREC runs. Files stay in your tab. The browser accepts 5 MiB per file and 3,000 judged topics. JSON exports include topic IDs.

Install from GitHub with Python 3.10 or newer. No runtime dependencies are required.

```sh
python -m pip install git+https://github.com/TaimoorKhan10/rankprobe.git
rankprobe qrels.txt baseline.run candidate.run -k 50 --json --gate > audit.json
```

The gate exits 1 if a judged topic is absent in the candidate or mean binary nDCG falls by more than 1e-12. Invalid inputs exit 2. Without the gate, a completed comparison exits 0. Files are read into memory.

| Input | Fields separated by whitespace | Example |
| --- | --- | --- |
| Judgments | topic, iteration, document, integer grade | `301 0 doc7 1` |
| Run | topic, iteration, document, positive rank, score, run tag | `301 Q0 doc7 1 0.95 baseline` |

Scores determine order, with descending document IDs breaking ties. Use ASCII IDs for identical ordering across platforms. A positive grade counts as relevant. Negative grades are skipped. Zero is judged nonrelevant. Unjudged documents contribute no gain. Duplicate topic-document rows and mixed run tags are rejected.

Mean scores include all judged topics. Extra run topics are reported separately. Precision divides by the cutoff even for short lists. Recall and nDCG are zero for topics without positive labels. The nDCG range places hits first and last within each tied score group, including groups that cross the cutoff.

## Test an evaluator

```sh
# Run inside an environment with the target evaluator installed
rankprobe-check beir.retrieval.evaluation:EvaluateRetrieval.evaluate
```

Rankprobe imports a trusted Python callable taking judgments, scores and cutoffs. It compares six transformations across eight fixtures, including repeated cutoffs, reversed document insertion order and replicated queries. A difference signals an assumption to investigate. For example, a total is expected to change when query counts double. See the [BEIR experiment](https://runspan.publicmug1.chatgpt.site/cutoff.html) for an example that exposed a scoring error.

## Verify

```sh
python -m unittest discover -s tests
node tests/web.cjs
python -m benchmark.reproduce
```

The tests compare Python and JavaScript reports and enumerate possible tie orders on small random fixtures. [Reference scorer instructions](benchmark) cover an optional independent check against pytrec-eval-terrier.
