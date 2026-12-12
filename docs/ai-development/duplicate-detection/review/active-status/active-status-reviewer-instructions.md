# Active-Status Independent Human Review

Dataset: duplicate-active-status-v0.1

## Reviewers

- Reviewer 1: Naomi D. Trocio
- Reviewer 2: Vhanjosh Anthony A. Gaviola

Both reviewers must assess all 30 pairs independently.

The proposed labels and context worksheets must remain
unopened until their designated review stages.

## Stage 1: Independent evidence review

Open only the worksheet assigned to your reviewer number.

Allowed values:

Observed Relationship:
- Duplicate
- Non-Duplicate
- Unsure

Evidence Sufficiency:
- Sufficient
- Insufficient
- Unsure

Location Consistency:
- Consistent
- Conflict
- Incomplete
- Unsure

Natural Language A and Natural Language B:
- Yes
- No
- Unsure

Assess natural language based on whether the report is
understandable and plausible as a maintenance report.

Do not assume that similar text necessarily describes
the same incident.

Do not assume that different wording necessarily describes
different incidents.

Reviewer Notes are required for any Unsure, Insufficient,
Conflict, Incomplete, or No response.

Complete Stage 1 before opening the context worksheet.

Preserve Stage 1 answers after reading the context.

## Stage 2: Context-assisted review

Open the context worksheet assigned to your reviewer number.

Read the synthetic incident context and compare it with
the corresponding Stage 1 report evidence.

Reviewed Incident Identity:
- Duplicate
- Non-Duplicate
- Unsure

Review Decision:
- Accept
- Revise
- Reject
- Unsure

Accept means the synthetic pair is suitable for its
context-assisted incident identity.

It does not mean agreement with an unseen proposed label.

Reviewer Notes are required for Unsure, Revise, Reject,
or a change from the Stage 1 observed relationship.

## Reconciliation

After both reviewers finish both stages:

1. Compare the independent answers.
2. Calculate observed agreement and Cohen's kappa.
3. Record incomplete and uncertain responses.
4. Investigate disagreements and quality concerns.
5. Compare reviewed identities with the proposed labels.
6. Resolve the separate active-status overlap worksheet.
7. Record final decisions and reasons.

Do not overwrite independent reviewer answers during
reconciliation.

## Cross-dataset overlap

The separate worksheet is:

../active-status-overlap-review.csv

Review AS-OV-001 only after independent within-pair review.

Allowed Reviewed Relationship values:

- Same Incident
- Different Incident
- Uncertain

Allowed Recommended Action values:

- Retain
- Revise
- Exclude
- Needs Clarification

Reviewer Notes are mandatory.

The provisional technical disposition is not a human
review decision.

## File preservation

Do not edit report IDs, report text, locations, categories,
statuses, synthetic contexts, headers, or proposed labels.

Only the designated reviewer answer fields may be edited.

Preserve CSV encoding and all 30 pair IDs.

The initial worksheet hashes identify blank templates.
They will naturally change after legitimate reviewer edits.

The dataset fingerprint and immutable fields must remain
unchanged unless a documented dataset revision is made.

## Limitations

The reviewers are also project developers.

The reports are synthetic and are not representative
evidence of actual campus maintenance incidents.

The fixed target-candidate language orientation is not
independently balanced by status.

Dataset identifiers and filenames reveal dataset membership.

Separate worksheets reduce label exposure but cannot
guarantee reviewer blinding.

## Authorization

Human review completed: False.
Threshold evaluation performed: False.
Evaluation authorized: False.
