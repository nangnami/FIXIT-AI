# Active-Status Challenge Dataset Integrity Findings

## Dataset identification

- Dataset version: duplicate-active-status-v0.1
- Source: synthetic-ai-generated
- Pairs: 30
- Report instances: 60
- Proposed duplicates: 15
- Proposed non-duplicates: 15
- Human review status: Pending

## Structural integrity

The active-status dataset contains six pairs per maintenance
category and five pairs per language combination.

Each category contains three proposed duplicate pairs and
three proposed non-duplicate pairs.

All 30 targets have Pending status.
All 30 candidates have In Progress status.

The combined duplicate detection datasets contain 210 unique
pair IDs and 420 unique report IDs.

Location verification identified:

- 20 exact-location pairs
- 5 incomplete-location pairs
- 5 conflicting-location pairs
- 60 successful location normalization idempotence checks

No proposed duplicate pair has an explicit location conflict.

## Lexical overlap audit

The audit used Unicode NFKC normalization, lowercase text,
letter-and-number tokenization, and token-set Jaccard similarity.

The screening threshold was 0.80.

This threshold is an audit criterion and is not a duplicate
detection recommendation threshold.

| Comparison group | Comparisons | Exact | High overlap |
|---|---:|---:|---:|
| Within active-status pairs | 30 | 0 | 0 |
| Active-status cross-pair | 1740 | 0 | 0 |
| Active-status versus main | 18000 | 0 | 1 |
| Active-status versus insufficient-text | 3600 | 0 | 0 |
| Total | 23370 | 0 | 1 |

No repeated report signature groups involving the active-status
dataset were detected.

No automated structural review flags were identified.

## Cross-dataset overlap AS-OV-001

The following reports have a Jaccard similarity of 0.90:

- DUP-AS-012-A
- DUP-PL-008-A

Both reports describe leaking pipes underneath sinks.

The active-status report identifies Main Academic Building,
second floor, Room 219.

The main development report identifies Science Building,
first floor, Room 105.

All four cross-pair location comparisons have explicit
location conflicts and location scores of zero.

The active-status pair has an exact within-pair location
score of 1.00.

The main development pair has an incomplete within-pair
location score of 0.65 because report B omits its room.

### Provisional technical disposition

Retain both pairs without changing their report text,
incident contexts, or proposed within-pair labels.

The structured locations support a provisional interpretation
that the pairs describe different incidents.

This is a technical screening conclusion, not a completed
human semantic review.

The overlap must be independently reviewed and recorded in:

review/active-status-overlap-review.csv

The final reviewed relationship and recommended action
remain pending.

## Incomplete-location context verification

All five incomplete-location scenarios were inspected:

- DUP-AS-003: missing room
- DUP-AS-008: missing floor
- DUP-AS-013: missing room
- DUP-AS-024: missing floor
- DUP-AS-029: missing room

All five synthetic contexts agree with their structured
missing-location fields.

## Language orientation limitation

The dataset contains 20 report instances per language.

However, language distributions differ between targets
and candidates.

| Language | Pending targets | In Progress candidates |
|---|---:|---:|
| English | 15 | 5 |
| Cebuano | 10 | 10 |
| Mixed | 5 | 15 |

The dataset does not independently balance language and
report status.

Performance differences between target and candidate
languages must not be attributed solely to report status.

The existing assignment matrix is preserved.

## Evaluation limitations

- All reports are synthetic.
- Incident identities remain provisional.
- Lexical screening cannot establish semantic equivalence.
- Natural-language quality requires independent human review.
- Similar reports across datasets may introduce dependence.
- Cross-dataset reports must not be treated as an independently
  labeled retrieval corpus without additional ground truth.
- Pending targets and In Progress candidates cover only one
  direction of active-status comparisons.
- This challenge is not an untouched final evaluation dataset.

## Dataset fingerprint

The audited serialized dataset SHA-256 fingerprint is:

fd17f381307134b5eef1ad291b5d43e8a4428a5f339bd8f0fc74660cdf574776

This fingerprint identifies the current synthetic content.
It does not certify human-reviewed ground truth.

## Authorization

Dataset integrity audit: Completed.
Technical overlap investigation: Completed.
Provisional overlap disposition: Retain pending human review.
Independent human review: Pending.
Threshold evaluation: Not performed.
Formal evaluation authorization: False.
