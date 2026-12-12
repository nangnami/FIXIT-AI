# FIXIT AI - Independent Validation Protocol

## Frozen implementation

Git commit: f6f2faf234a95db57f63d72b008e1eaafe73560f
Training dataset: multilingual-v0.1
Training samples: 180
Development samples: 45
Proposed independent validation samples: 150

## Candidate configurations

Candidate D:
- Weighted Naive Bayes
- Unigrams
- Normalized TF-IDF vectors
- Alpha: 1

Candidate F:
- Weighted Naive Bayes
- Unigrams
- Raw TF-IDF vectors
- Alpha: 1

Candidate J:
- Complement Naive Bayes
- Unigrams
- Raw TF-IDF vectors
- Complement normalization: false
- Alpha: 1

Candidate N:
- Complement Naive Bayes
- Unigrams
- Raw TF-IDF vectors
- Complement normalization: true
- Alpha: 1

All candidates use vocabulary normalization
and stop-word removal.

## Proposed dataset distribution

Languages:
- English: 50
- Cebuano: 50
- Mixed: 50

Categories:
- Electrical: 30
- Plumbing: 30
- Furniture: 30
- Structural: 30
- Others: 30

Priorities:
- Low: 50
- Medium: 50
- High: 50

## Evaluation rules

1. Do not include validation reports in training.
2. Reject exact duplicates and review near duplicates.
3. Review labels before generating predictions.
4. Do not modify models during evaluation.
5. Record all incorrect and unclassified reports.
6. Evaluate category and priority independently.
7. Report accuracy, precision, recall and macro F1.
8. Report high-priority recall and missed urgent reports.
9. Report language-specific performance.
10. Treat model scores as uncalibrated scores.
11. Require human review of maintenance recommendations.
12. Do not claim real-world accuracy from synthetic data.
13. If models are changed after evaluation, use a new holdout.
14. Document the origin and review status of every sample.

## Status

Protocol prepared.
Dataset collection pending.
Independent label review pending.
Validation pending.
Production deployment not authorized.

## Validation Infrastructure Checkpoint

Date: 2026-12-12

### Dataset status

- Training dataset: multilingual-v0.1
- Training samples: 180
- Development samples: 45
- Candidate selection dataset: synthetic-validation-v0.2
- Candidate selection samples: 150
- Total current dataset inventory: 375

### Completed infrastructure

- Multilingual validation dataset generation
- Structural dataset validation
- Cross-dataset lexical contamination audit
- Replacement of two flagged validation samples
- Contamination findings documentation
- Human review worksheet generation
- Reviewer agreement analysis utility
- Automated reviewer agreement testing

### Contamination audit

- Pairwise comparisons: 53,025
- Normalized exact duplicates: 0
- Remaining flagged validation pairs: 0
- Remaining flagged development pairs: 4

Lexical screening does not establish semantic independence.
Historical development performance may be optimistic.

### Reviewer agreement testing

- Artificial test cases: 17
- Passed: 17
- Failed: 0
- Original review worksheets unchanged

Artificial test responses are not human review evidence.

### Methodological clarification

The 150-sample synthetic validation dataset is intended
for candidate model comparison and selection.

Because model selection will depend on its results,
it must not be presented as an untouched final test set.

A separate final test dataset must be prepared and
reviewed before final model performance is reported.

Reviews by project developers constitute separate
developer assessments, not independent external
expert validation.

### Pending requirements

- Human category and priority verification
- Cross-language semantic overlap investigation
- Reviewer disagreement resolution
- Final reviewed dataset sign-off
- Candidate model comparison
- Separate final test evaluation

Candidate evaluation authorized: No
Production integration authorized: No
