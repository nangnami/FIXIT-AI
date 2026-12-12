import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
    readFileSync,
    writeFileSync,
    mkdirSync,
    existsSync
} from "node:fs";

import { resolve } from "node:path";

import {
    duplicateDataset,
    duplicateDatasetVersion
} from "../tests/fixtures/duplicates/index.js";

const directory = resolve(
    "docs/ai-development/duplicate-detection"
);

const auditPath = resolve(
    directory,
    "dataset-integrity-audit-v0.2.txt"
);

const reviewDirectory = resolve(directory, "review");

const reviewPath = resolve(
    reviewDirectory,
    "cross-pair-overlap-review.csv"
);

const findingsPath = resolve(
    directory,
    "dataset-integrity-findings.md"
);

assert.equal(
    duplicateDatasetVersion,
    "duplicate-development-v0.2"
);

assert.equal(duplicateDataset.length, 150);

const audit = readFileSync(auditPath, "utf8");

const hash = createHash("sha256")
    .update(JSON.stringify(duplicateDataset))
    .digest("hex");

assert.ok(
    audit.includes(hash),
    "Audit does not match current dataset."
);

function readSection(start, end) {
    const startIndex = audit.indexOf(start);
    const endIndex = audit.indexOf(end, startIndex);

    assert.ok(startIndex >= 0);
    assert.ok(endIndex > startIndex);

    return JSON.parse(
        audit.slice(
            startIndex + start.length,
            endIndex
        ).trim()
    );
}

const exact = readSection(
    "CROSS-PAIR EXACT TEXT MATCHES",
    "CROSS-PAIR HIGH TOKEN OVERLAP"
);

const similar = readSection(
    "CROSS-PAIR HIGH TOKEN OVERLAP",
    "SCENARIO REVIEW FLAGS"
);

assert.equal(exact.length, 8);
assert.equal(similar.length, 11);

const matches = [
    ...exact.map(match => ({
        ...match,
        MatchType: "Exact normalized text"
    })),
    ...similar.map(match => ({
        ...match,
        MatchType: "High token overlap"
    }))
];

const reportMap = new Map();

for (const pair of duplicateDataset) {
    for (const report of [pair.reportA, pair.reportB]) {
        assert.ok(!reportMap.has(report.id));

        reportMap.set(report.id, {
            pairID: pair.id,
            category: pair.category,
            report
        });
    }
}

function classifyLocation(a, b) {
    const fields = ["building", "floor", "room"];

    const conflicts = fields.filter(field =>
        a[field] &&
        b[field] &&
        a[field] !== b[field]
    );

    if (conflicts.length > 0) {
        return {
            type: "Explicit conflict",
            fields: conflicts.join(", ")
        };
    }

    const missing = fields.filter(field =>
        !a[field] || !b[field]
    );

    if (missing.length > 0) {
        return {
            type: "Incomplete location",
            fields: missing.join(", ")
        };
    }

    return {
        type: "Exact location",
        fields: ""
    };
}

const locationCounts = {
    "Explicit conflict": 0,
    "Exact location": 0,
    "Incomplete location": 0
};

const categoryCounts = {};

const headers = [
    "Review ID",
    "Dataset Version",
    "Match Type",
    "Pair A",
    "Pair B",
    "Report A",
    "Report B",
    "Category",
    "Language A",
    "Language B",
    "Description A",
    "Description B",
    "Building A",
    "Floor A",
    "Room A",
    "Building B",
    "Floor B",
    "Room B",
    "Status A",
    "Status B",
    "Jaccard",
    "Location Screening",
    "Location Fields",
    "Reviewed Relationship",
    "Recommended Action",
    "Reviewer Notes"
];

const rows = [];
const comparisonKeys = new Set();

for (const [index, match] of matches.entries()) {
    const a = reportMap.get(match.ReportA);
    const b = reportMap.get(match.ReportB);

    assert.ok(a && b);
    assert.notEqual(a.pairID, b.pairID);
    assert.equal(a.category, b.category);

    assert.equal(
        a.report.description,
        match.DescriptionA
    );

    assert.equal(
        b.report.description,
        match.DescriptionB
    );

    const key = [
        match.ReportA,
        match.ReportB
    ].sort().join("|");

    assert.ok(!comparisonKeys.has(key));
    comparisonKeys.add(key);

    const location = classifyLocation(
        match.LocationA,
        match.LocationB
    );

    locationCounts[location.type]++;

    categoryCounts[a.category] ??= {
        Exact: 0,
        HighOverlap: 0,
        Total: 0
    };

    const distribution = categoryCounts[a.category];

    distribution.Total++;

    if (match.MatchType === "Exact normalized text") {
        distribution.Exact++;
    } else {
        distribution.HighOverlap++;
    }

    rows.push([
        `OVERLAP-${String(index + 1).padStart(3, "0")}`,
        duplicateDatasetVersion,
        match.MatchType,
        a.pairID,
        b.pairID,
        match.ReportA,
        match.ReportB,
        a.category,
        match.LanguageA,
        match.LanguageB,
        match.DescriptionA,
        match.DescriptionB,
        a.report.building,
        a.report.floor,
        a.report.room,
        b.report.building,
        b.report.floor,
        b.report.room,
        match.StatusA,
        match.StatusB,
        match.Jaccard,
        location.type,
        location.fields,
        "",
        "",
        ""
    ]);
}

assert.equal(rows.length, 19);

for (const row of rows) {
    assert.equal(row.length, headers.length);
    assert.deepEqual(row.slice(-3), ["", "", ""]);
}

function csvCell(value) {
    return '"' +
        String(value ?? "").replace(/"/g, '""') +
        '"';
}

const csv = "\uFEFF" +
    [headers, ...rows]
        .map(row => row.map(csvCell).join(","))
        .join("\r\n") +
    "\r\n";

const scenarioCounts = {};

for (const pair of duplicateDataset) {
    scenarioCounts[pair.scenario] =
        (scenarioCounts[pair.scenario] ?? 0) + 1;
}

const categoryTable = Object.entries(categoryCounts)
    .map(([category, counts]) =>
        `| ${category} | ${counts.Exact} | ` +
        `${counts.HighOverlap} | ${counts.Total} |`
    ).join("\n");

const scenarioTable = Object.entries(scenarioCounts)
    .map(([scenario, count]) =>
        `| ${scenario} | ${count} |`
    ).join("\n");

const findings = `# Duplicate Detection Dataset Integrity Findings

## Dataset identification

- Version: ${duplicateDatasetVersion}
- SHA-256: ${hash}
- Source: AI-generated synthetic development dataset
- Total pairs: 150
- Individual reports: 300
- Proposed duplicate pairs: 75
- Proposed non-duplicate pairs: 75
- Categories: 5
- Language combinations: 6

## Automated integrity audit

- Total report comparisons: 44,850
- Within-pair comparisons: 150
- Within-pair exact text matches: 22
- Cross-pair comparisons: 44,700
- Cross-pair exact text matches: ${exact.length}
- Cross-pair high token overlap: ${similar.length}
- Automated scenario review flags: 0
- Schema integrity: PASS
- Distribution integrity: PASS

Three Electrical incident contexts were clarified in v0.2.
These are synthetic scenario definitions, not independently
verified incident evidence.

## Cross-pair overlap distribution

| Category | Exact text | High overlap | Total |
|---|---:|---:|---:|
${categoryTable}
| Total | 8 | 11 | 19 |

## Location screening

- Explicit location conflict: ${locationCounts["Explicit conflict"]}
- Exact normalized location: ${locationCounts["Exact location"]}
- Incomplete location: ${locationCounts["Incomplete location"]}

Location screening is not an incident identity judgment.

## Scenario coverage

| Scenario | Pairs |
|---|---:|
${scenarioTable}

The planned insufficient-text scenario is not explicitly
represented in the current pair dataset. Existing unit tests
cover insufficient text, but those tests do not substitute
for dataset-level evaluation.

Additional controlled scenario coverage should be prepared
before threshold experiments.

## Cross-pair review procedure

Review all 19 flagged comparisons using
review/cross-pair-overlap-review.csv.

Reviewed Relationship values:

- Same Incident
- Different Incident
- Uncertain

Recommended Action values:

- Retain
- Revise
- Exclude
- Needs Clarification

Reviewer notes must explain the relationship and action.

Identical descriptions at different locations may be
intentional negative examples. Similar descriptions at
the same location may represent repeated incident templates.

Cross-pair relationships must not be inferred from the
original within-pair labels.

## Methodological limitations

The Jaccard screening threshold of 0.80 is provisional.
Lexical overlap does not establish semantic independence.

Unique report IDs do not establish unique underlying incidents.

The 150 pairs must be evaluated as individual pairwise cases.
They must not be treated as a fully labeled retrieval corpus.

Potentially related incident templates must be grouped or
separated appropriately when constructing a final holdout.

Incident context, proposed labels, scenario names, and review
metadata must not be provided as model input.

The dataset is intended for development and threshold
selection, not final independent performance reporting.

Known location normalization issues must be corrected
and regression-tested before threshold experiments.

## Review authorization

- Automated integrity audit: Passed
- Cross-pair semantic review: Pending
- Independent within-pair label review: Pending
- Human review sign-off: Pending
- Threshold evaluation authorized: No
- Production integration authorized: No

Zero automated scenario flags does not mean zero semantic
ambiguities or establish model accuracy.
`;

for (const path of [reviewPath, findingsPath]) {
    assert.ok(!existsSync(path), `File exists: ${path}`);
}

mkdirSync(reviewDirectory, { recursive: true });

writeFileSync(reviewPath, csv, "utf8");
writeFileSync(findingsPath, findings, "utf8");

console.log("\nCATEGORY OVERLAP DISTRIBUTION");
console.table(categoryCounts);

console.log("\nLOCATION SCREENING DISTRIBUTION");
console.table(locationCounts);

console.log("\nREVIEW PREPARATION SUMMARY");

console.table({
    DatasetVersion: duplicateDatasetVersion,
    DatasetHashVerified: true,
    DatasetPairs: duplicateDataset.length,
    CrossPairExactMatches: exact.length,
    CrossPairHighOverlap: similar.length,
    UniqueReviewComparisons: comparisonKeys.size,
    ReviewWorksheetRows: rows.length,
    CompletedHumanReviews: 0,
    DatasetModified: false,
    EvaluationAuthorized: false
});

console.log("\nFINDINGS SAVED:", findingsPath);
console.log("REVIEW WORKSHEET SAVED:", reviewPath);
console.log("\nCROSS-PAIR REVIEW PREPARATION COMPLETED");