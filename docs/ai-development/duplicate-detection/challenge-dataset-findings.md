# Insufficient-Text Challenge Dataset Findings

## Dataset identification

- Version: duplicate-challenge-v0.1
- Source: AI-generated synthetic challenge cases
- Total pairs: 30
- Individual reports: 60
- Proposed duplicate pairs: 15
- Proposed non-duplicate pairs: 15

SHA-256:
68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b

## Scenario distribution

| Condition | Pairs |
|---|---:|
| Insufficient target text | 10 |
| Insufficient candidate text | 10 |
| Insufficient text on both sides | 10 |

Each condition contains five proposed duplicate
and five proposed non-duplicate pairs.

## Expected handling

- Target Manual Review: 20 cases
- Candidate Exclusion: 10 cases

These are predefined expectations, not measured
duplicate detector results.

## Integrity verification

- Schema integrity: Passed
- Distribution integrity: Passed
- Preprocessing token conditions: Passed
- Main dataset fingerprint: Verified
- Challenge dataset fingerprint: Verified
- Conflicting handling expectations: None

The audit output records repeated report signatures,
repeated pair signatures, and any conflicting proposed
incident identities.

## Interpretation

The challenge fixture intentionally reuses descriptions
and location metadata to simulate insufficient evidence.

Unique report IDs do not imply independent incidents.

Identical observable inputs can represent different
underlying incidents according to the synthetic context.

This is why the detector should abstain rather than
force a duplicate or non-duplicate decision.

The challenge cases are not a natural-language
benchmark or an independent statistical sample.

## Limitations

Language labels represent intended language conditions.
Extremely short descriptions may not establish language
identity or mixed-language capability.

The cases use empty titles and very short descriptions.
These may not satisfy current report submission rules.

The fixture therefore tests detector-level defensive
handling, not end-to-end report submission behavior.

Additional valid-length low-information examples
should be considered for future evaluation.

Repeated templates must not be treated as independent
evidence of real-world model generalization.

Incident context and expected labels are review metadata
and must not be supplied to the detector.

## Evaluation policy

Report challenge handling separately from primary
binary duplicate classification metrics.

For insufficient targets, verify manual review and
absence of candidate recommendations.

For sufficient targets with insufficient candidates,
verify candidate exclusion and absence of inappropriate
recommendations.

For both-insufficient cases, target manual review takes
precedence. Candidate processing may not occur.

## Review status

- Automated integrity audit: Passed
- Human label review: Pending
- Detector evaluation: Not performed
- Threshold evaluation authorized: No
- Production integration authorized: No