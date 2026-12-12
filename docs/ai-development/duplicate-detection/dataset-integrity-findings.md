# Duplicate Detection Dataset Integrity Findings

## Dataset identification

- Version: duplicate-development-v0.2
- SHA-256: 8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5
- Source: AI-generated synthetic development dataset
- Total pairs: 150
- Individual reports: 300
- Proposed duplicate pairs: 75
- Proposed non-duplicate pairs: 75
- Categories: 5
- Language combinations: 6

## Automated integrity audit

- Total report comparisons: 44,850
- Within-pair comparisons: 150
- Within-pair exact text matches: 22
- Cross-pair comparisons: 44,700
- Cross-pair exact text matches: 8
- Cross-pair high token overlap: 11
- Automated scenario review flags: 0
- Schema integrity: PASS
- Distribution integrity: PASS

Three Electrical incident contexts were clarified in v0.2.
These are synthetic scenario definitions, not independently
verified incident evidence.

## Cross-pair overlap distribution

| Category | Exact text | High overlap | Total |
|---|---:|---:|---:|
| Electrical | 2 | 1 | 3 |
| Plumbing | 3 | 7 | 10 |
| Structural | 2 | 0 | 2 |
| Others | 1 | 1 | 2 |
| Furniture | 0 | 2 | 2 |
| Total | 8 | 11 | 19 |

## Location screening

- Explicit location conflict: 7
- Exact normalized location: 11
- Incomplete location: 1

Location screening is not an incident identity judgment.

## Scenario coverage

| Scenario | Pairs |
|---|---:|
| identical-description | 5 |
| paraphrase | 14 |
| alternative-location-format | 5 |
| different-room | 10 |
| different-asset-same-room | 30 |
| missing-room | 5 |
| different-floor | 10 |
| negation-and-different-asset | 1 |
| word-order | 6 |
| category-disagreement | 5 |
| recurrence-after-resolution | 5 |
| cross-language | 15 |
| cross-language-paraphrase | 6 |
| different-building | 5 |
| different-electrical-problem | 2 |
| missing-floor | 5 |
| ai-category-fallback | 5 |
| negation-and-different-problem | 4 |
| different-plumbing-problem | 2 |
| missing-building | 4 |
| different-furniture-problem | 2 |
| different-structural-problem | 2 |
| different-miscellaneous-problem | 2 |

The planned insufficient-text scenario is not explicitly
represented in the current pair dataset. Existing unit tests
cover insufficient text, but those tests do not substitute
for dataset-level evaluation.

Additional controlled scenario coverage should be prepared
before threshold experiments.

## Cross-pair review procedure

Review all 19 flagged comparisons using
review/cross-pair-overlap-review.csv.

Reviewed Relationship values:

- Same Incident
- Different Incident
- Uncertain

Recommended Action values:

- Retain
- Revise
- Exclude
- Needs Clarification

Reviewer notes must explain the relationship and action.

Identical descriptions at different locations may be
intentional negative examples. Similar descriptions at
the same location may represent repeated incident templates.

Cross-pair relationships must not be inferred from the
original within-pair labels.

## Methodological limitations

The Jaccard screening threshold of 0.80 is provisional.
Lexical overlap does not establish semantic independence.

Unique report IDs do not establish unique underlying incidents.

The 150 pairs must be evaluated as individual pairwise cases.
They must not be treated as a fully labeled retrieval corpus.

Potentially related incident templates must be grouped or
separated appropriately when constructing a final holdout.

Incident context, proposed labels, scenario names, and review
metadata must not be provided as model input.

The dataset is intended for development and threshold
selection, not final independent performance reporting.

Known location normalization issues must be corrected
and regression-tested before threshold experiments.

## Review authorization

- Automated integrity audit: Passed
- Cross-pair semantic review: Pending
- Independent within-pair label review: Pending
- Human review sign-off: Pending
- Threshold evaluation authorized: No
- Production integration authorized: No

Zero automated scenario flags does not mean zero semantic
ambiguities or establish model accuracy.
