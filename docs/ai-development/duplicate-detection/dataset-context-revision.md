# Duplicate Dataset Context Revision

## Version

- Previous: duplicate-development-v0.1
- Revised: duplicate-development-v0.2
- Total pairs: 150
- Proposed duplicate pairs: 75
- Proposed non-duplicate pairs: 75

## Revised scenarios

### DUP-EL-007

The synthetic scenario defines both reports as referring
to the same noisy electric fan. Report B omits the room.

### DUP-EL-015

The synthetic scenario defines the earlier incident as
successfully repaired before a new failure occurred.

### DUP-EL-022

The synthetic scenario defines both reports as referring
to the same flickering light. Report B omits the floor.

## Preservation

Only three incidentContext values were revised.
All report descriptions, locations, statuses, IDs,
categories, and proposed labels remain unchanged.

## Research limitations

The added contexts are synthetic scenario definitions,
not independently verified incident evidence.

Incident context is review metadata and must not be
provided as input to the duplicate detection algorithm.

Cross-pair text overlap remains subject to semantic review.
Independent pairs must not be treated as a fully labeled
multi-candidate retrieval corpus.

All proposed labels remain pending human review.
Threshold evaluation is not authorized.
Production integration is not authorized.

The original v0.1 audit is retained for traceability.