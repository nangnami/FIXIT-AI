# Active-Status Duplicate Detection Challenge Dataset

## 1. Development Information

- Project: FIXIT AI
- Development branch: fixit-ai-v2
- Development step: 3.8.12.1
- Proposed dataset version: duplicate-active-status-v0.1
- Date: December 12, 2026
- Dataset status: Design only
- Formal evaluation authorized: No

## 2. Background

The location normalization correction checkpoint
identified a report-status coverage limitation.

The existing main development dataset contains
150 pairs, with 145 Pending candidates and
5 Resolved candidates.

The insufficient-text challenge dataset contains
30 pairs, all with Pending candidates.

Neither dataset contains In Progress reports.

The duplicate detector supports Pending and
In Progress reports as active reports.

Existing automated eligibility tests pass,
but these tests do not replace incident-level
evaluation coverage.

## 3. Objective

Develop a separate synthetic challenge dataset
representing newly submitted maintenance reports
compared with ongoing maintenance incidents.

The dataset will assess coverage of In Progress
candidate reports without modifying the existing
versioned datasets.

## 4. Dataset Composition

Proposed dataset size: 30 pairs.

Total report instances: 60.

| Category | Duplicate | Non-duplicate | Total |
|---|---:|---:|---:|
| Electrical | 3 | 3 | 6 |
| Plumbing | 3 | 3 | 6 |
| Furniture | 3 | 3 | 6 |
| Structural | 3 | 3 | 6 |
| Others | 3 | 3 | 6 |
| Total | 15 | 15 | 30 |

All labels are provisional until independently reviewed.

## 5. Language Distribution

| Language combination | Pairs |
|---|---:|
| English-English | 5 |
| Cebuano-Cebuano | 5 |
| Mixed-Mixed | 5 |
| English-Cebuano | 5 |
| English-Mixed | 5 |
| Cebuano-Mixed | 5 |
| Total | 30 |

Each category contains one pair from every
language combination.

The orientation of cross-language pairs must
be recorded explicitly.

Duplicate and non-duplicate labels must be
represented in every language combination.

## 6. Report Status Distribution

| Status | Target | Candidate |
|---|---:|---:|
| Pending | 30 | 0 |
| In Progress | 0 | 30 |
| Resolved | 0 | 0 |

This challenge focuses on new Pending reports
compared with existing In Progress incidents.

In Progress targets and Resolved candidates
remain outside this specific challenge scope.

## 7. Scenario Distribution

| Scenario | Proposed identity | Pairs |
|---|---|---:|
| same-ongoing-incident | Duplicate | 5 |
| paraphrased-ongoing-incident | Duplicate | 5 |
| ongoing-incident-incomplete-location | Duplicate | 5 |
| different-asset-same-room | Non-duplicate | 5 |
| similar-issue-different-location | Non-duplicate | 5 |
| different-problem-same-location | Non-duplicate | 5 |

Each maintenance category contains one pair
from each scenario type.

Scenario-to-language assignments should rotate
across categories to reduce systematic confounding.

## 8. Report Schema

Each pair should contain:

- id
- category
- languageCombination
- expectedDuplicate
- scenario
- incidentContext
- source
- labelReviewStatus
- reportA
- reportB

Pair IDs:

DUP-AS-001 through DUP-AS-030.

Report IDs:

Pair ID followed by -A or -B.

Report A represents the target.
Report B represents the existing candidate.

Report objects must follow the existing duplicate
detection fixture schema.

## 9. Text Requirements

Reports should contain natural maintenance
descriptions in the assigned language.

English, Cebuano and mixed-language reports
must represent plausible campus maintenance concerns.

Titles and descriptions should satisfy production
submission length requirements.

Reports should contain sufficient meaningful
text for ordinary duplicate comparison.

Insufficient-text cases are covered by the
separate insufficient-text challenge dataset.

Avoid unnecessary reuse of existing dataset text.

Do not insert expected labels or synthetic incident
context into model input fields.

## 10. Incident Identity Policy

Duplicate means both reports describe the same
underlying unresolved maintenance incident.

Non-duplicate means the reports describe
different incidents.

An In Progress status does not establish
incident identity by itself.

Similar wording does not establish identity.

Incomplete location information does not
automatically establish non-duplicate identity.

Incident identity must remain separate from
detector recommendation and evidence sufficiency.

## 11. Dataset Integrity Requirements

Before human review:

- Verify 30 unique pair IDs.
- Verify 60 unique report IDs.
- Verify category and language distributions.
- Verify proposed label balance.
- Verify scenario distributions.
- Verify target and candidate statuses.
- Verify report field types and text lengths.
- Verify location normalization consistency.
- Audit exact and near-duplicate text overlap.
- Audit overlap with the existing 180 pairs.
- Record potential semantic overlap for review.
- Generate a reproducible SHA-256 fingerprint.

Existing datasets must remain unchanged.

## 12. Human Review Requirements

Two reviewers independently inspect each pair.

Stage 1 evaluates observable report evidence:

- Observed relationship.
- Evidence sufficiency.
- Location consistency.
- Natural language quality.
- Reviewer notes.

Stage 2 evaluates synthetic incident context:

- Reviewed incident identity.
- Review decision.
- Reviewer notes.

Original proposed labels and detector predictions
must not be used to guide independent review.

Reviewer disagreement must be documented
and resolved before formal evaluation.

Reviewers are project developers, not independent
external maintenance experts.

## 13. Evaluation Protocol

Evaluate this challenge separately from the
main development dataset and insufficient-text
challenge dataset.

Report duplicate recommendation outcomes,
manual-review outcomes and exclusion outcomes.

For reviewed binary incident labels, report:

- True positives.
- False positives.
- True negatives.
- False negatives.
- Precision.
- Recall.
- Specificity.
- F1-score.

Strong and possible recommendations should
be reported both separately and together.

Manual-review outcomes must be reported
explicitly rather than silently removed.

Unresolved or uncertain human labels must
be documented and excluded from definitive
binary metrics with denominators reported.

This dataset must not be used as an independent
final test set if it influences threshold selection.

## 14. Limitations

The proposed dataset is synthetic.

Thirty pairs do not establish representative
real-world maintenance performance.

The balanced label distribution does not
represent actual campus duplicate prevalence.

The challenge focuses on In Progress candidates,
not every possible report-status combination.

Repeated or related synthetic incidents may
reduce statistical independence.

Actual campus location conventions and
maintenance incident records remain unverified.

## 15. Evaluation Authorization

Dataset implemented: No.

Dataset fingerprint generated: No.

Human review completed: No.

Threshold evaluation performed: No.

Formal evaluation authorized: No.
