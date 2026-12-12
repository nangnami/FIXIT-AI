# FIXIT AI - Duplicate Detection Human Review Guide

## 1. Purpose

This review examines the quality of the synthetic
duplicate detection development and challenge datasets.

The objective is to assess incident identity,
observable evidence, location consistency, and
natural-language quality before threshold evaluation.

This is developer-led human review, not independent
external expert validation.

## 2. Dataset identification

Main dataset: duplicate-development-v0.2
Main development pairs: 150

Challenge dataset: duplicate-challenge-v0.1
Challenge pairs: 30

Total pairs per reviewer: 180

Cross-pair overlap comparisons: 19

## 3. Reviewer assignment

Reviewer 1: Naomi Trocio
Reviewer 2: Vhanjosh Gaviola

Initial review files:

- duplicate-reviewer-1.csv
- duplicate-reviewer-2.csv

Context review files:

- duplicate-context-reviewer-1.csv
- duplicate-context-reviewer-2.csv

Both reviewers must work independently before
agreement calculation.

Do not discuss individual answers before submitting
the initial independent assessments.

Do not consult detector predictions, similarity
scores, fixture source files, or original proposed
labels during the initial review.

## 4. File handling

Open CSV files using Microsoft Excel or another
spreadsheet application that supports UTF-8.

Preserve all original columns and report values.

Only edit the designated reviewer answer columns.

Do not change pair IDs, descriptions, locations,
categories, statuses, or synthetic incident contexts.

Do not delete or add rows.

Save completed files using UTF-8 CSV encoding.

Keep an unchanged backup of each original worksheet.

## 5. Stage 1 - Observable evidence assessment

Use only the information contained in the initial
review worksheet.

Report A is the target report.
Report B is the existing candidate report.

### Observed Relationship

Accepted values:

- Duplicate
- Non-Duplicate
- Unsure

Duplicate:

Available information reasonably supports that
both reports describe the same underlying incident.

Non-Duplicate:

Available information reasonably supports that
the reports describe distinct incidents.

Unsure:

Available information cannot reliably distinguish
a duplicate from a separate incident.

Identical wording alone does not establish identity.

Different wording or language alone does not
establish that incidents are different.

### Evidence Sufficiency

Accepted values:

- Sufficient
- Insufficient
- Unsure

Sufficient:

The available information reasonably supports
a definite relationship judgment.

Insufficient:

Important incident information is missing,
ambiguous, or too limited.

Unsure:

The reviewer cannot confidently determine
whether the evidence is sufficient.

If evidence is insufficient, the observed
relationship should normally be Unsure.

A definite relationship with insufficient
evidence requires an explanation.

### Location Consistency

Accepted values:

- Consistent
- Conflict
- Incomplete
- Unsure

Consistent:

Both reports identify compatible locations,
including equivalent formatting.

Conflict:

At least one explicitly identified location
field differs materially.

Incomplete:

No explicit conflict is established, but
important location information is missing.

Unsure:

Location terminology cannot be interpreted
confidently.

An explicit conflict takes precedence over
missing location information.

Location consistency alone does not establish
incident identity.

### Natural Language A and B

Accepted values:

- Yes
- No
- Unsure

Yes:

The description is understandable and reasonably
natural for a maintenance report.

No:

The description is unnatural, misleading,
unintelligible, or requires language correction.

Unsure:

The reviewer cannot confidently assess
the naturalness of the description.

Short descriptions may be natural but insufficient.

English, Cebuano, and mixed-language descriptions
must not be penalized merely for their language.

### Reviewer Notes

Notes are required when:

- Any answer is Unsure.
- Evidence Sufficiency is Insufficient.
- Location Consistency is Conflict or Incomplete.
- Either Natural Language answer is No.
- A definite relationship is selected despite
  insufficient or uncertain evidence.

Notes should identify the specific issue.

## 6. Stage 1 examples

These examples are instructional and are not
review answers for the actual dataset.

Example A:

Report A: The fan beside the door is broken.
Report B: Guba ang bentilador dapit sa pultahan.

Both reports identify the same room.

The descriptions may support a duplicate judgment
if the asset and reported condition are compatible.

Example B:

Report A: The left classroom fan is broken.
Report B: The right classroom fan is broken.

Both reports identify the same room.

The different assets support a non-duplicate judgment.

Example C:

Report A: Problem.
Report B: The classroom fan has stopped rotating.

The first description provides insufficient
incident information.

An Unsure relationship is appropriate unless
other observable information establishes identity.

## 7. Stage 2 - Synthetic context assessment

Complete and preserve Stage 1 before opening
the context review worksheet.

Use Pair ID to locate the corresponding initial
review row.

Read the synthetic incident context, if available.

Synthetic context describes an assumed scenario.
It is not independently verified real-world evidence.

Do not revise Stage 1 answers after seeing context.

### Reviewed Incident Identity

Accepted values:

- Duplicate
- Non-Duplicate
- Unsure

Duplicate:

The scenario reasonably defines both reports
as referring to the same underlying incident.

Non-Duplicate:

The scenario reasonably defines separate incidents.

Unsure:

The scenario remains ambiguous or contradictory.

If synthetic context is blank, use the original
observable information. Do not invent context.

### Review Decision

Accepted values:

- Accept
- Revise
- Reject
- Unsure

Accept:

The case is suitable for its intended review
purpose without changes.

Revise:

The case requires clarification or correction.

Reject:

The case is unsuitable and should be considered
for exclusion or replacement.

Unsure:

Additional review is required.

Accept does not mean agreement with an unseen
original proposed label.

### Reviewer Notes

Notes are required when:

- Reviewed Incident Identity is Unsure.
- Review Decision is not Accept.
- Reviewed Incident Identity differs from
  the Stage 1 Observed Relationship.

Explain whether context clarified the identity
or whether the case remains ambiguous.

## 8. Cross-pair overlap review

Review cross-pair-overlap-review.csv separately
after independent within-pair assessments.

This worksheet contains 19 flagged comparisons.

Reviewed Relationship values:

- Same Incident
- Different Incident
- Uncertain

Recommended Action values:

- Retain
- Revise
- Exclude
- Needs Clarification

Reviewer Notes are required for every comparison.

Lexical overlap is not proof of shared identity.

Different locations may explain identical wording.

Similar wording at the same location may require
additional synthetic context.

Do not infer cross-pair relationships from
the original within-pair labels.

## 9. Reviewer agreement

Agreement must be calculated before reviewers
resolve their disagreements together.

Calculate observed agreement and unweighted
Cohen's kappa separately for:

- Observed Relationship
- Evidence Sufficiency
- Location Consistency
- Natural Language A
- Natural Language B
- Reviewed Incident Identity
- Review Decision

Unsure is a valid review response and must not
be silently discarded.

Report missing or incomplete assessments.

Report main development and challenge agreement
separately, in addition to overall agreement.

If kappa is mathematically undefined, report
it as undefined rather than zero or perfect.

Agreement measures consistency between reviewers,
not proof that the reviewed labels are correct.

## 10. Disagreement resolution

Preserve original independent reviewer answers.

After agreement calculation, compare the reviewed
incident identities against the original proposed
labels.

Record disagreements, ambiguous cases, proposed
revisions, and exclusion reasons.

Do not automatically select the original label.

Do not automatically select one reviewer's answer.

A separate resolution record must document
the final agreed decision and justification.

Any dataset revision requires a new version,
fingerprint, and appropriate integrity audit.

## 11. Evaluation restrictions

Human review is not complete merely because
the review worksheets exist.

Unresolved ambiguous cases must not be silently
included in definitive binary classification metrics.

Challenge handling results must be reported
separately from main duplicate classification results.

Known location normalization issues must be
corrected and regression-tested.

Threshold experiments require reviewed labels,
documented resolutions, and explicit sign-off.

Final performance claims require a separate
untouched test dataset.

No production integration is authorized
by this review guide.

## 12. Current status

Reviewer instructions: Prepared
Independent human review: Pending
Reviewer agreement calculation: Pending
Cross-pair semantic review: Pending
Disagreement resolution: Pending
Human review sign-off: Pending
Threshold evaluation authorized: No
Production integration authorized: No