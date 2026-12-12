# FIXIT AI - Duplicate Detection Evaluation Protocol

## Versions

Dataset: duplicate-development-v0.2
Engine: duplicate-detector-v0.1

## Objective

Evaluate multilingual detection of reports describing
the same underlying maintenance incident.

## Dataset Design

- 150 synthetic report pairs
- 75 duplicate pairs
- 75 non-duplicate pairs
- 300 unique report IDs
- 30 pairs per maintenance category
- 25 pairs per language combination

Categories:
Electrical, Plumbing, Furniture, Structural, Others.

Language combinations:
en-en, ceb-ceb, mixed-mixed,
en-ceb, en-mixed, ceb-mixed.

## Ground Truth

Duplicate reports describe the same underlying incident.

Non-duplicate reports describe distinct incidents.

Labels must be assigned independently of algorithm scores.

Ambiguous relationships require human review before
inclusion in definitive binary metrics.

Synthetic incident context must be documented when
report descriptions alone cannot establish identity.

## Evaluation Scenarios

- Identical descriptions
- Paraphrasing
- Cross-language descriptions
- Alternative location formatting
- Missing location information
- Different buildings, floors and rooms
- Different assets within the same room
- Similar vocabulary with different meanings
- Negation and contradictory descriptions
- Recurrence after verified repair
- Insufficient textual information
- Category disagreement

## Baseline Scoring Configuration

Text weight: 0.70
Location weight: 0.20
Category weight: 0.10

Minimum text similarity: 0.40
Minimum location similarity: 0.65

Possible threshold: 0.65
Strong threshold: 0.85

All weights and thresholds are experimental.

## Evaluation Metrics

- Accuracy
- Precision
- Recall
- Specificity
- F1-score
- False positive rate
- False negative rate
- Confusion matrix
- Manual review rate
- Exclusion rate
- Results by language combination
- Results by maintenance category
- Results by scenario
- Average and percentile execution latency

Evaluate Strong and Possible recommendations
both jointly and separately.

Manual-review and excluded cases must be reported
explicitly rather than silently removed.

## Threshold Selection

Compare predefined configurations using the same
development dataset.

Do not change labels to improve model performance.

Record false positives and false negatives.

Use a separate untouched test dataset after
configuration and threshold selection.

## Corpus Dependence

TF-IDF weights depend on the eligible report corpus.

Pairwise evaluation and multi-candidate retrieval
evaluation must be reported separately.

Retrieval evaluation must include unrelated reports
and difficult non-duplicate candidates.

## Human Review

All synthetic labels are provisional.

Reviewers must assess incident identity, language
quality and scenario consistency.

Synthetic evaluation does not establish real-world
campus maintenance performance.

## Operational Safeguards

- No automatic merging
- No automatic deletion
- No automatic rejection
- No automatic resolution
- Human verification required
- Access control required before integration
- No private report exposure to reporters

## Known Limitations

TF-IDF does not fully understand semantic meaning.

Different assets in the same room may receive
high similarity scores.

Negation and paraphrasing may cause errors.

Balanced synthetic data does not represent actual
duplicate prevalence.

Similarity scores are not calibrated probabilities.

## Current Status

Main development dataset: 150 pairs generated
All five maintenance categories generated
Human label review: Pending
Threshold evaluation: Pending
Final test dataset: Pending
Production integration: Not authorized

## Dataset Integrity Checkpoint

Main development dataset: duplicate-development-v0.2

SHA-256:
8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5

- Total pairs: 150
- Individual reports: 300
- Proposed duplicate pairs: 75
- Proposed non-duplicate pairs: 75
- Automated report comparisons: 44,850
- Schema integrity: Passed
- Distribution integrity: Passed
- Automated scenario review flags: 0
- Cross-pair exact text matches: 8
- Cross-pair high token overlap: 11
- Cross-pair review worksheet: 19 comparisons
- Completed human reviews: 0 at checkpoint

Three Electrical incident contexts were clarified
in dataset v0.2. These are synthetic assumptions,
not independently verified incident evidence.

The original v0.1 audit is retained for traceability.

## Supplementary Insufficient-Text Challenge Dataset

Planned version: duplicate-challenge-v0.1

Planned dataset size: 30 synthetic report pairs.

Distribution:

- 6 pairs per maintenance category
- 5 pairs per language combination
- 15 proposed duplicate pairs
- 15 proposed non-duplicate pairs

Challenge conditions:

- Insufficient target text
- Insufficient candidate text
- Insufficient text on both reports

Each challenge case must record incident identity
separately from expected algorithm handling.

Incident identity must be defined by the synthetic
scenario rather than inferred from similarity scores.

Expected handling must distinguish target manual
review from candidate exclusion.

Challenge cases must be reported separately from
the primary threshold-selection dataset.

Report manual review, exclusion, inappropriate
candidate recommendations, and handling correctness.

Do not silently omit challenge cases or combine
their handling accuracy with binary duplicate
classification accuracy.

The challenge dataset must not be used to claim
real-world maintenance reporting performance.

Challenge dataset generation: Completed (30 pairs; integrity audit passed)
Challenge label review: Pending

## Evaluation Readiness Requirements

Before threshold experiments:

- Complete supplementary scenario coverage.
- Complete independent within-pair label review.
- Review the 19 flagged cross-pair comparisons.
- Resolve or explicitly document ambiguous cases.
- Correct known location normalization issues.
- Complete regression testing.
- Freeze the reviewed development dataset.
- Predefine all candidate scoring configurations.
- Record human review sign-off.

Incident context, scenario names, expected labels,
and review metadata must not be passed to the
duplicate detection algorithm.

The main development dataset is not a fully
labeled multi-candidate retrieval corpus.

Final performance reporting requires a separate
untouched test dataset with semantic overlap checks.

Automated integrity checks do not establish
semantic independence or model accuracy.

Threshold evaluation authorized: No
Production integration authorized: No

## Challenge Dataset Integrity Checkpoint

- Version: duplicate-challenge-v0.1
- Challenge pairs: 30
- Challenge reports: 60
- Combined development and challenge pairs: 180
- Combined unique report IDs: 360
- Challenge integrity audit: Passed
- Expected target manual reviews: 20
- Expected candidate exclusions: 10
- Main dataset fingerprint: Unchanged

Challenge SHA-256:
68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b

Repeated observable inputs are intentional in this
controlled challenge fixture.

The challenge dataset is not an independent
natural-language performance benchmark.

Human review remains pending.
Detector evaluation has not been performed.
Threshold evaluation remains unauthorized.
Production integration remains unauthorized.
