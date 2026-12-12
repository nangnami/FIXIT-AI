# Location Normalization Correction

## Development Information

- Project: FIXIT AI
- Branch: fixit-ai-v2
- Development step: 3.8.11
- Date: December 12, 2026
- Status: Technical correction verified
- Formal evaluation: Not authorized

## 1. Identified Problems

The location normalization implementation previously
contained inconsistencies involving:

- Missing-value placeholders with location prefixes.
- Compact room identifiers containing hash symbols.
- Repeated room and floor prefixes.
- Redundant normalization within the duplicate detector.
- Potential differences between direct location comparison
  and duplicate detector integration.

These inconsistencies could affect location similarity
scores and duplicate recommendation decisions.

## 2. Implemented Corrections

The location normalization module was updated to:

- Recognize prefixed missing-value placeholders.
- Support compact room hash formats.
- Remove repeated room and floor prefixes.
- Preserve distinct room identifiers and suffixes.
- Preserve leading zeros in room identifiers.
- Keep ground and first floors distinct.
- Produce consistent results under repeated normalization.

The duplicate detector was updated to preserve raw
structured location values for the scoring component.

Redundant location normalization was removed while
retaining location input validation.

No duplicate scoring weights or thresholds were changed.

## 3. Normalization Policy

Examples:

| Input | Normalized value |
|---|---|
| Engineering Bldg. | engineering building |
| Floor Floor 2 | 2 |
| Floor Unknown | Empty |
| Floor N/A | Empty |
| Room N/A | Empty |
| Room#203 | 203 |
| Rm.#203 | 203 |
| Room Room 203 | 203 |
| Room 0203 | 0203 |
| Room 203-A | 203-a |
| GF | ground |

Unseparated identifiers such as Room203 and RM203
remain unchanged under the current conservative policy.

These normalization rules have not yet been validated
against an authoritative campus location registry.

## 4. Permanent Regression Tests

A new regression test file was created:

tests/ai/location-normalization-regression.test.js

| Test group | Passed |
|---|---:|
| Normalization and idempotence | 45 |
| Direct location comparison | 16 |
| Duplicate detector integration | 16 |
| Invalid target location inputs | 5 |
| Invalid candidate location inputs | 5 |
| Total new tests | 87 |

## 5. Expanded Regression Results

| Test suite | Passed | Failed |
|---|---:|---:|
| JavaScript regression | 357 | 0 |
| Classification reviewer agreement | 17 | 0 |
| Duplicate reviewer agreement | 16 | 0 |
| Total | 390 | 0 |

The JavaScript suite contains 13 test files.

All original review worksheets were preserved.

## 6. Dataset Integrity Re-Audit

The following datasets remain unchanged:

- duplicate-development-v0.2: 150 pairs.
- duplicate-challenge-v0.1: 30 pairs.

Verified results:

- Dataset fingerprints: 2.
- Unique pair IDs: 180.
- Unique report IDs: 360.
- Location normalization checks: 360.
- Idempotence checks passed: 360.
- Location comparison consistency checks: 180.
- Review CSV rows verified: 900.
- Immutable review fields verified: 8280.
- Original review CSV files preserved: 10.
- Protected files verified during re-audit: 20.
- Protected files modified during re-audit: 0.
- Positive location conflicts: 0.
- Positive resolved candidates: 0.
- Resolved targets: 0.

## 7. Location Coverage

| Condition | Main | Challenge | Total |
|---|---:|---:|---:|
| Exact | 111 | 30 | 141 |
| Incomplete | 14 | 0 | 14 |
| Conflicting | 25 | 0 | 25 |
| Total | 150 | 30 | 180 |

## 8. Report Status Coverage

### Target Reports

| Status | Main | Challenge | Total |
|---|---:|---:|---:|
| Pending | 150 | 30 | 180 |
| In Progress | 0 | 0 | 0 |
| Resolved | 0 | 0 | 0 |

### Candidate Reports

| Status | Main | Challenge | Total |
|---|---:|---:|---:|
| Pending | 145 | 30 | 175 |
| In Progress | 0 | 0 | 0 |
| Resolved | 5 | 0 | 5 |

## 9. Identified Dataset Coverage Gap

Neither existing dataset contains In Progress reports.

The duplicate detector supports In Progress reports,
and its existing automated eligibility tests pass.

However, automated eligibility tests do not replace
representative incident-level evaluation coverage.

A separate active-status challenge dataset is proposed
to address this limitation without modifying existing
versioned datasets or reviewer worksheets.

The proposed initial size is 30 synthetic pairs,
subject to further design and review.

This proposed dataset is not yet implemented or reviewed.

## 10. Evaluation Restrictions

The following remain pending:

- Independent human review of synthetic incident labels.
- Cross-pair semantic overlap review.
- Resolution of reviewer disagreements.
- Active-status challenge dataset design and review.
- Threshold calibration.
- Duplicate detection error analysis.
- Independent final evaluation.
- Production integration and access-control verification.

The 390 passing automated tests demonstrate technical
regression success, not duplicate detection accuracy.

No formal accuracy, precision, recall, or F1-score
claims are authorized by this checkpoint.

Human review completed: No.

Threshold evaluation performed: No.

Formal evaluation authorized: No.
