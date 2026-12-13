# Active-Status Duplicate Detection Audit Checkpoint

## 1. Checkpoint Information

- Project: FIXIT AI
- Developers: Vhanjosh Anthony A. Gaviola and Naomi D. Trocio
- Branch: fixit-ai-v2
- Date: December 13, 2026
- Development step: 3.8.12.7.6
- Status: Automated integrity and regression verification passed
- Human review: Pending
- Evaluation authorization: False

## 2. Purpose

This checkpoint records the development and verification of the
active-status duplicate detection dataset, extended integrity audit,
review worksheets, permanent content verifiers, and regression tests.

The work strengthens dataset integrity and reproducibility before
human label reconciliation and duplicate detection experiments.

## 3. Dataset Inventory

| Dataset | Pairs | Reports |
|---|---:|---:|
| duplicate-development-v0.2 | 150 | 300 |
| duplicate-challenge-v0.1 | 30 | 60 |
| duplicate-active-status-v0.1 | 30 | 60 |
| Total | 210 | 420 |

All three dataset fingerprints were verified.

The active-status dataset contains 15 proposed duplicate pairs
and 15 proposed non-duplicate pairs.

The active-status dataset covers Pending targets and In Progress
candidates. Its proposed labels remain subject to human review.

## 4. Implementation Changes

### 4.1 Overlap Worksheet Expansion

The active-status overlap worksheet was expanded from one to three
records while preserving the existing record and reviewer fields.

The combined overlap review inventory now contains:

- 19 original overlap records.
- 3 active-status overlap records.
- 22 total overlap records.
- 66 blank reviewer answer fields.

### 4.2 Permanent Overlap Verification

The permanent verifier recalculates the complete active-status
overlap set and validates worksheet content against the datasets.

Verification includes exact headers, strict UTF-8 decoding,
immutable fields, reviewer answer values, and row identities.

Authorized reviewer answers and row reordering remain supported.

### 4.3 Audit Helper Refactoring

Audit helpers were made importable without automatically executing
the complete audit.

Report signatures preserve title and description boundaries and
exclude report status from incident-content identity screening.

Ordered and unordered pair signatures support repeated-content
and reversed-pair inspection.

### 4.4 Unicode and Text Field Validation

Eight fixture source files passed strict UTF-8 validation.

All 840 report text fields were classified:

| Classification | Fields |
|---|---:|
| Empty | 360 |
| Low information | 40 |
| Informative | 440 |
| Invalid Unicode | 0 |
| Missing | 0 |

All 40 intentionally insufficient challenge reports were verified.
No unexpected challenge classification mismatches were detected.

### 4.5 Exact Overlap Baseline Assertions

The audit now asserts the expected overlap sets, similarity
values, and location conflicts.

These assertions detect unexpected changes to the established
lexical screening baseline.

### 4.6 Windows PowerShell Encoding Correction

Permanent UTF-8 output configuration was installed in the
duplicate review integrity regression script.

This corrected summary parsing failures observed under
Windows PowerShell 5.1.

The corrected regression suite passed all 30 tests.

## 5. Extended Integrity Audit Results

| Measurement | Result |
|---|---:|
| Verified dataset fingerprints | 3 |
| Unique pair IDs | 210 |
| Unique report IDs | 420 |
| Location idempotence checks | 60 |
| Combined-text comparisons | 23370 |
| Independent field comparison attempts | 46740 |
| Total screening attempts | 70110 |
| Exact combined-text matches | 0 |
| High combined-text overlaps | 1 |
| Exact title matches | 0 |
| High title overlaps | 0 |
| Exact description matches | 0 |
| High description overlaps | 3 |
| Independent-only overlaps | 2 |
| Structural review flags | 0 |
| Unicode integrity findings | 0 |

The combined-text and independent-field screenings are lexical
integrity checks, not duplicate detector accuracy measurements.

Of the title comparison attempts, 1770 were comparable and
21600 were not comparable because of empty title fields.

All 23370 description comparisons were comparable.

## 6. Active-Status Overlap Findings

| Review ID | Report A | Report B | Jaccard | Conflicting fields |
|---|---|---|---:|---|
| AS-OV-001 | DUP-AS-012-A | DUP-PL-008-A | 0.90 | Building, floor, room |
| AS-OV-002 | DUP-AS-004-B | DUP-EL-006-A | 0.875 | Room |
| AS-OV-003 | DUP-AS-030-A | DUP-OT-016-B | 0.875 | Floor, room |

AS-OV-001 was identified through combined-text screening.

AS-OV-002 and AS-OV-003 were additional findings identified
through independent description screening.

All three records remain provisionally retained for human review.
Lexical similarity alone does not establish incident identity.

## 7. Repeated Content and Signature Findings

| Measurement | Result |
|---|---:|
| Report signatures | 420 |
| Ordered pair signatures | 210 |
| Unordered pair signatures | 210 |
| Combined repeated report groups | 35 |
| Combined ordered pair groups | 0 |
| Combined unordered pair groups | 3 |
| Active-status repeated report groups | 0 |
| Active-status ordered pair groups | 0 |
| Active-status unordered pair groups | 0 |
| Active-status reversed pair matches | 0 |
| Active-status conflicting label groups | 0 |

Repeated challenge examples must not be treated as statistically
independent observations.

The three combined unordered pair groups remain documented
challenge cases requiring appropriate interpretation.

## 8. Review Content Verification

| Worksheet group | Files | Rows | Immutable fields |
|---|---:|---:|---:|
| Original duplicate review | 5 | 900 | 8280 |
| Active-status review | 5 | 150 | 1530 |
| Overlap review | 2 | 22 | 518 |
| Total | 12 | 1072 | 10328 |

All three permanent content verifiers passed.

The active-status worksheets contain 540 blank human answer fields.
The overlap worksheets contain 66 blank human answer fields.

No actual reviewer answers were modified by regression testing.

## 9. Automated Regression Results

| Suite | Tests | Passed | Failed |
|---|---:|---:|---:|
| JavaScript AI regression | 389 | 389 | 0 |
| Classification reviewer agreement | 17 | 17 | 0 |
| Original duplicate reviewer agreement | 16 | 16 | 0 |
| Active-status reviewer agreement | 30 | 30 | 0 |
| Duplicate review integrity | 30 | 30 | 0 |
| Total | 482 | 482 | 0 |

Additional verification:

- Permanent content verifiers: 3 of 3 passed.
- Extended integrity audit: Passed.
- Protected files verified: 186.
- Protected files modified: False.
- Working tree changes before regression: 5.
- Working tree changes after regression: 5.

The JavaScript suite includes 32 permanent audit regression tests.

Regression evidence:
FIXIT-AI-full-regression-20261213-111629.txt

The regression log was generated outside the repository and
reviewed during checkpoint preparation.

## 10. Limitations

- All datasets are synthetic development or challenge datasets.
- Proposed incident labels have not completed human review.
- Empty titles in the original datasets limit title-only screening.
- Insufficient-text challenge reports are defensive detector tests
  and are not necessarily valid production submissions.
- Repeated challenge examples limit statistical independence.
- Lexical overlap does not establish semantic incident identity.
- Automated regression success does not establish model accuracy.
- Campus-specific location naming conventions require validation.
- Active-status dataset orientation does not represent every
  possible target and candidate status combination.
- Duplicate detection thresholds remain provisional.
- Production integration and access-control validation remain
  separate development activities.

## 11. Remaining Requirements

1. Complete independent human reviews.
2. Calculate reviewer agreement using completed paired answers.
3. Reconcile label disagreements and quality concerns.
4. Resolve all 22 overlap review records.
5. Document any dataset revisions and updated fingerprints.
6. Record reviewer sign-off before threshold experiments.
7. Conduct duplicate detection development experiments.
8. Perform error analysis and threshold selection.
9. Preserve a separate untouched final evaluation dataset.
10. Validate production integration and access control.

## 12. Checkpoint Conclusion

The active-status audit and review infrastructure passed the
recorded automated regression and content verification checks.

The datasets and actual reviewer answers were preserved.

Automated tests passed: 482 of 482.

HumanReviewCompleted: False
ReconciliationCompleted: False
ThresholdEvaluationPerformed: False
EvaluationAuthorized: False

This checkpoint establishes an automated integrity baseline.
It does not authorize model evaluation or establish real-world
duplicate detection performance.
