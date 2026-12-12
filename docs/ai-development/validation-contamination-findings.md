# FIXIT AI - Dataset Contamination Findings

## Dataset inventory

- Training dataset: multilingual-v0.1
- Training samples: 180
- Development samples: 45
- Validation samples: 150
- Current validation version: synthetic-validation-v0.2

## Audit methodology

The audit performed 53,025 pairwise comparisons using:

1. Normalized exact-text matching
2. Word-set Jaccard similarity
3. Word-frequency cosine similarity

Screening thresholds:

- Jaccard similarity: 0.60
- Cosine similarity: 0.80

These thresholds are experimental screening criteria,
not validated semantic duplicate thresholds.

## Original audit results

- Exact duplicates: 0
- Training vs Development flagged pairs: 4
- Training vs Validation flagged pairs: 2
- Development vs Validation flagged pairs: 0
- Within Validation flagged pairs: 0

## Corrective actions

The following validation reports were replaced:

- VAL-CE003: Electrical / High
- VAL-CE010: Plumbing / High

Their original IDs, languages, categories and priorities
were preserved.

The validation dataset version was incremented
from v0.1 to v0.2.

## Updated audit results

- Total comparisons: 53,025
- Exact duplicates: 0
- Training vs Development flagged pairs: 4
- Training vs Validation flagged pairs: 0
- Development vs Validation flagged pairs: 0
- Within Validation flagged pairs: 0

## Historical development dataset limitations

The following development reports remain flagged:

- CE02 compared with TR-CEB-0003
- CE11 compared with TR-CEB-0021
- CE09 compared with TR-CEB-0017
- MX02 compared with TR-MX-0005

The first three pairs exhibit substantial textual
and scenario similarity.

The fourth pair describes different equipment and
locations but uses similar maintenance language.

The original development dataset is preserved to
maintain reproducibility of Experiments 01-04.

Previous development performance may be optimistic
because of these similarities.

## Remaining limitations

Lexical similarity does not establish semantic
independence across English, Cebuano and mixed-language
reports.

Some replacement reports may describe scenarios
already represented in other languages.

All validation labels remain provisional.

The dataset is synthetic and cannot establish
real-world predictive performance.

## Evaluation policy

The 150-sample validation dataset will be used for
candidate model comparison and selection.

A separate untouched final test dataset is required
for an unbiased estimate after model selection.

## Current status

- Structural validation: Passed
- Exact-match audit: Passed
- Validation lexical screening: Passed
- Semantic review: Pending
- Human label verification: Pending
- Candidate evaluation: Not authorized
- Production integration: Not authorized