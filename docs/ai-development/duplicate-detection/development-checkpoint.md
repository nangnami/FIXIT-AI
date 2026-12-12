# Duplicate Detection Development Checkpoint

Date: December 12, 2026
Project: FIXIT AI
Branch: fixit-ai-v2
Phase: 3 - Duplicate Detection

## Implemented Components

- Multilingual text preprocessing
- TF-IDF feature extraction
- Sparse-vector cosine similarity
- Structured location normalization
- Location conflict detection
- Configurable weighted duplicate scoring
- Duplicate candidate detection and ranking
- Active-report eligibility filtering
- Insufficient-text handling
- Human verification requirements

## Development Datasets

### Main Dataset

- Version: duplicate-development-v0.2
- Total pairs: 150
- Proposed duplicate pairs: 75
- Proposed non-duplicate pairs: 75
- Maintenance categories: 5
- Language combinations: 6
- Source: Synthetic AI-generated maintenance reports

SHA-256:
8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5

### Insufficient-Text Challenge Dataset

- Version: duplicate-challenge-v0.1
- Total pairs: 30
- Proposed duplicate pairs: 15
- Proposed non-duplicate pairs: 15
- Purpose: Evaluate insufficient-text handling separately
- Source: Synthetic AI-generated maintenance reports

SHA-256:
68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b

### Combined Development Inventory

- Total pairs: 180
- Total individual reports: 360
- Proposed duplicate pairs: 90
- Proposed non-duplicate pairs: 90

The main and challenge datasets must remain separately
identifiable during evaluation.

## Dataset Integrity

- Both dataset fingerprints verified
- Five duplicate review CSV files checked against fixtures
- 900 CSV data rows verified
- 8,280 immutable field comparisons completed
- 19 cross-pair lexical overlap comparisons documented
- Cross-pair semantic review remains pending

Lexical overlap screening does not establish semantic
independence or independently verified incident identity.

## Human Review Infrastructure

Two independent reviewers are required.

Stage 1:
- Observed relationship
- Evidence sufficiency
- Location consistency
- Natural language quality of both reports

Stage 2:
- Reviewed incident identity
- Review decision
- Synthetic incident context assessment

The agreement utility calculates observed agreement,
expected chance agreement, and unweighted Cohen's kappa.

Agreement is reported for:
- Overall dataset
- Main development dataset
- Insufficient-text challenge dataset

Total agreement measurements: 21

Incomplete assessments are reported separately.
No completed paired assessments produce N/A.
Single-class chance agreement may make kappa undefined.

Original labels and model predictions must not influence
the initial independent reviewer assessments.

## Automated Regression Results

| Test suite | Passed | Failed |
|---|---:|---:|
| JavaScript AI tests | 270 | 0 |
| Classification reviewer tests | 17 | 0 |
| Duplicate reviewer tests | 16 | 0 |
| Total | 303 | 0 |

Additional verification:
- JavaScript test files: 12
- Original review CSV files preserved: 10
- Dataset fingerprints verified: 2
- Artificial reviewer test answers only
- No actual human review answers fabricated

These results demonstrate tested software behavior,
not duplicate detection accuracy or real-world validity.

## Known Limitations

- Human review remains incomplete.
- Proposed dataset labels are not verified ground truth.
- Cross-pair semantic relationships require resolution.
- Location normalization has known edge cases.
- Duplicate detection scores are not calibrated probabilities.
- TF-IDF similarity depends on the comparison corpus.
- Similar wording does not guarantee identical incidents.
- Different assets in the same room may appear similar.
- Thresholds and scoring weights remain provisional.
- Multi-candidate retrieval requires separate evaluation.
- A separate untouched final test dataset is required.
- Developer review is not external expert validation.
- Production integration and access control remain pending.

## Evaluation Authorization

Human review completed: No
Cross-pair semantic resolution completed: No
Formal threshold evaluation authorized: No
Production integration authorized: No

## Development Progress

Phase 3 major milestones completed: 7 of 12
Phase 3 milestone completion: 58.3 percent

Dataset and human review infrastructure implemented.
Actual human review and sign-off remain pending.

## Next Technical Tasks

1. Correct known location normalization edge cases.
2. Remove unintended repeated location normalization.
3. Add targeted regression tests.
4. Re-run dataset integrity screening.
5. Prepare threshold evaluation infrastructure.
6. Complete human review and resolve disagreements.
7. Authorize evaluation only after review requirements pass.
8. Conduct controlled threshold experiments.
9. Perform error analysis and separate final testing.
10. Design secure application integration.

## Deployment Status

No database schema changes were introduced by this
duplicate detection development checkpoint.

The duplicate detection engine remains an isolated
development component and is not enabled in production.