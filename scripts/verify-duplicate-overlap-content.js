import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { TextDecoder } from "node:util";

import {
    insufficientTextChallengePairs,
    challengeDatasetVersion
} from "../tests/fixtures/duplicates/insufficient-text.js";

import {
    duplicateDataset,
    duplicateDatasetVersion
} from "../tests/fixtures/duplicates/index.js";

import {
    activeStatusChallengePairs,
    activeStatusDatasetVersion
} from "../tests/fixtures/duplicates/active-status.js";

import {
    preprocessText
} from "../server/ml/preprocessing/text-preprocessor.js";

import {
    normalizeLocation,
    locationSimilarity
} from "../server/ml/similarity/location-similarity.js";

const root = resolve(
    "docs/ai-development/duplicate-detection"
);

const reviewDirectory = resolve(
    process.argv[2] ?? resolve(root, "review")
);

const mainHash =
    "8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5";

const activeHash =
    "fd17f381307134b5eef1ad291b5d43e8a4428a5f339bd8f0fc74660cdf574776";

function fingerprint(value) {
    return createHash("sha256")
        .update(JSON.stringify(value), "utf8")
        .digest("hex");
}

assert.equal(fingerprint(duplicateDataset), mainHash);
assert.equal(
    fingerprint(activeStatusChallengePairs),
    activeHash
);

assert.equal(
    fingerprint(insufficientTextChallengePairs),
    "68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b"
);

assert.equal(insufficientTextChallengePairs.length, 30);
assert.equal(challengeDatasetVersion, "duplicate-challenge-v0.1");

assert.equal(duplicateDataset.length, 150);
assert.equal(activeStatusChallengePairs.length, 30);

assert.equal(
    duplicateDatasetVersion,
    "duplicate-development-v0.2"
);

assert.equal(
    activeStatusDatasetVersion,
    "duplicate-active-status-v0.1"
);

function readUTF8(path) {
    return new TextDecoder("utf-8", {
        fatal: true
    }).decode(readFileSync(path));
}

function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");

    const rows = [];
    let row = [];
    let field = "";
    let state = "start";

    function finishField() {
        row.push(field);
        field = "";
        state = "start";
    }

    function finishRow() {
        finishField();
        rows.push(row);
        row = [];
    }

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];

        if (state === "quoted") {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i++;
                } else {
                    state = "closed";
                }
            } else {
                field += ch;
            }

            continue;
        }

        if (ch === ",") {
            finishField();
            continue;
        }

        if (ch === "\r" || ch === "\n") {
            if (ch === "\r" && text[i + 1] === "\n") {
                i++;
            }

            finishRow();
            continue;
        }

        assert.notEqual(
            state,
            "closed",
            "Unexpected character after quoted field."
        );

        if (ch === '"') {
            assert.equal(
                state,
                "start",
                "Unexpected quote in CSV field."
            );

            state = "quoted";
        } else {
            state = "unquoted";
            field += ch;
        }
    }

    assert.notEqual(
        state,
        "quoted",
        "Unterminated quoted CSV field."
    );

    if (
        row.length > 0 ||
        field.length > 0 ||
        state !== "start"
    ) {
        finishRow();
    }

    assert.ok(rows.length > 0, "CSV file is empty.");

    const headers = rows.shift();

    assert.ok(
        headers.every(header => header.trim().length > 0),
        "Blank CSV header."
    );

    assert.equal(
        new Set(headers.map(h => h.toLowerCase())).size,
        headers.length,
        "Duplicate CSV header."
    );

    for (const values of rows) {
        assert.equal(
            values.length,
            headers.length,
            "Incorrect CSV row width."
        );
    }

    return { headers, rows };
}

const mutableHeaders = [
    "Reviewed Relationship",
    "Recommended Action",
    "Reviewer Notes"
];

const mainHeaders = [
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
    ...mutableHeaders
];

const activeHeaders = [
    "Review ID",
    "Dataset A",
    "Dataset B",
    "Match Type",
    "Pair A",
    "Pair B",
    "Report A ID",
    "Report B ID",
    "Category A",
    "Category B",
    "Language A",
    "Language B",
    "Title A",
    "Title B",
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
    "Conflicting Fields",
    ...mutableHeaders
];

function normalizeText(text) {
    return text.normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

function reportText(report) {
    return `${report.title ?? ""} ${report.description ?? ""}`;
}

function mainTokens(report) {
    return new Set(preprocessText(reportText(report), {
        normalizeVocabulary: true,
        removeStopWords: true,
        includeBigrams: false
    }));
}

function basicTokens(report) {
    return new Set(
        normalizeText(reportText(report))
            .split(/\s+/)
            .filter(Boolean)
    );
}

function jaccard(a, b) {
    const union = new Set([...a, ...b]);

    if (union.size === 0) {
        return 0;
    }

    let intersection = 0;

    for (const token of a) {
        if (b.has(token)) {
            intersection++;
        }
    }

    return intersection / union.size;
}

function buildReportMap(pairs) {
    const map = new Map();

    for (const pair of pairs) {
        for (const report of [pair.reportA, pair.reportB]) {
            assert.ok(!map.has(report.id));

            map.set(report.id, {
                pairID: pair.id,
                category: pair.category,
                report
            });
        }
    }

    return map;
}

const mainMap = buildReportMap(duplicateDataset);
const activeMap = buildReportMap(activeStatusChallengePairs);

assert.equal(mainMap.size, 300);
assert.equal(activeMap.size, 60);

const audit = readUTF8(resolve(
    root,
    "dataset-integrity-audit-v0.2.txt"
));

assert.ok(audit.includes(mainHash));

function readSection(start, end) {
    const first = audit.indexOf(start);
    const last = audit.indexOf(end, first + start.length);

    assert.ok(first >= 0 && last > first);

    return JSON.parse(
        audit.slice(first + start.length, last).trim()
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

function comparisonKey(a, b) {
    return [a, b].sort().join("|");
}

const auditKeys = new Set(
    [...exact, ...similar].map(match =>
        comparisonKey(match.ReportA, match.ReportB)
    )
);

assert.equal(auditKeys.size, 19);

// Independently confirm the complete main overlap set.
const reports = [...mainMap.values()].map(entry => ({
    ...entry,
    normalized: normalizeText(reportText(entry.report)),
    tokens: mainTokens(entry.report)
}));

const recalculatedKeys = new Set();

let recalculatedExact = 0;
let recalculatedSimilar = 0;

for (let i = 0; i < reports.length; i++) {
    for (let j = i + 1; j < reports.length; j++) {
        const a = reports[i];
        const b = reports[j];

        if (a.pairID === b.pairID) {
            continue;
        }

        if (a.normalized === b.normalized) {
            recalculatedExact++;
        } else if (jaccard(a.tokens, b.tokens) >= 0.80) {
            recalculatedSimilar++;
        } else {
            continue;
        }

        recalculatedKeys.add(
            comparisonKey(a.report.id, b.report.id)
        );
    }
}

assert.equal(recalculatedExact, 8);
assert.equal(recalculatedSimilar, 11);
assert.deepEqual(recalculatedKeys, auditKeys);

function classifyMainLocation(a, b) {
    const fields = ["building", "floor", "room"];

    const conflicts = fields.filter(field =>
        a[field] && b[field] && a[field] !== b[field]
    );

    if (conflicts.length > 0) {
        return [
            "Explicit conflict",
            conflicts.join(", ")
        ];
    }

    const missing = fields.filter(field =>
        !a[field] || !b[field]
    );

    if (missing.length > 0) {
        return [
            "Incomplete location",
            missing.join(", ")
        ];
    }

    return ["Exact location", ""];
}

const mainExpected = new Map();

const matches = [
    ...exact.map(match => ({
        ...match,
        type: "Exact normalized text"
    })),
    ...similar.map(match => ({
        ...match,
        type: "High token overlap"
    }))
];

const locationCounts = {
    "Explicit conflict": 0,
    "Exact location": 0,
    "Incomplete location": 0
};

for (const [index, match] of matches.entries()) {
    const a = mainMap.get(match.ReportA);
    const b = mainMap.get(match.ReportB);

    assert.ok(a && b);
    assert.notEqual(a.pairID, b.pairID);
    assert.equal(a.category, b.category);

    const ra = a.report;
    const rb = b.report;

    assert.equal(ra.description, match.DescriptionA);
    assert.equal(rb.description, match.DescriptionB);
    assert.equal(ra.language, match.LanguageA);
    assert.equal(rb.language, match.LanguageB);
    assert.equal(ra.status, match.StatusA);
    assert.equal(rb.status, match.StatusB);

    const similarity = Number(
        jaccard(mainTokens(ra), mainTokens(rb)).toFixed(4)
    );

    assert.equal(similarity, match.Jaccard);

    const location = classifyMainLocation(
        normalizeLocation(ra),
        normalizeLocation(rb)
    );

    const historicalLocation = classifyMainLocation(
        match.LocationA,
        match.LocationB
    );

    assert.deepEqual(location, historicalLocation);

    locationCounts[location[0]]++;

    const id = `OVERLAP-${String(index + 1).padStart(3, "0")}`;

    mainExpected.set(id, [
        id,
        duplicateDatasetVersion,
        match.type,
        a.pairID,
        b.pairID,
        ra.id,
        rb.id,
        a.category,
        ra.language,
        rb.language,
        ra.description,
        rb.description,
        ra.building,
        ra.floor,
        ra.room,
        rb.building,
        rb.floor,
        rb.room,
        ra.status,
        rb.status,
        similarity,
        ...location
    ]);
}

assert.deepEqual(locationCounts, {
    "Explicit conflict": 7,
    "Exact location": 11,
    "Incomplete location": 1
});


const challengeMap = buildReportMap(
    insufficientTextChallengePairs
);

assert.equal(challengeMap.size, 60);

const allPairs = [
    ...duplicateDataset,
    ...insufficientTextChallengePairs,
    ...activeStatusChallengePairs
];

assert.equal(allPairs.length, 210);
assert.equal(new Set(allPairs.map(p => p.id)).size, 210);

const allReports = [
    ...[...mainMap.values()].map(entry => ({
        ...entry,
        dataset: duplicateDatasetVersion
    })),
    ...[...challengeMap.values()].map(entry => ({
        ...entry,
        dataset: challengeDatasetVersion
    })),
    ...[...activeMap.values()].map(entry => ({
        ...entry,
        dataset: activeStatusDatasetVersion
    }))
];

assert.equal(allReports.length, 420);
assert.equal(
    new Set(allReports.map(e => e.report.id)).size,
    420
);

function fieldTokens(text) {
    return new Set(
        normalizeText(text ?? "")
            .split(/\s+/)
            .filter(Boolean)
    );
}

function screenText(a, b) {
    const na = normalizeText(a ?? "");
    const nb = normalizeText(b ?? "");

    if (!na || !nb) {
        return { match: false, score: null };
    }

    const score = jaccard(
        fieldTokens(a),
        fieldTokens(b)
    );

    return {
        match: na === nb || score >= 0.80,
        exact: na === nb,
        score
    };
}

const combinedMatches = new Map();
const descriptionMatches = new Map();
const titleMatches = new Map();

let activeComparisons = 0;

for (let i = 0; i < allReports.length; i++) {
    for (let j = i + 1; j < allReports.length; j++) {
        const a = allReports[i];
        const b = allReports[j];

        if (
            a.dataset !== activeStatusDatasetVersion &&
            b.dataset !== activeStatusDatasetVersion
        ) {
            continue;
        }

        activeComparisons++;

        const key = comparisonKey(
            a.report.id,
            b.report.id
        );

        const combined = screenText(
            reportText(a.report),
            reportText(b.report)
        );

        const description = screenText(
            a.report.description,
            b.report.description
        );

        const title = screenText(
            a.report.title,
            b.report.title
        );

        if (combined.match) {
            combinedMatches.set(key, combined);
        }

        if (description.match) {
            descriptionMatches.set(key, description);
        }

        if (title.match) {
            titleMatches.set(key, title);
        }
    }
}

assert.equal(activeComparisons, 23370);

const specifications = [
    {
        id: "AS-OV-001",
        active: "DUP-AS-012-A",
        main: "DUP-PL-008-A",
        type: "HighOverlap",
        score: 0.90,
        digits: 2,
        conflicts: ["building", "floor", "room"]
    },
    {
        id: "AS-OV-002",
        active: "DUP-AS-004-B",
        main: "DUP-EL-006-A",
        type: "DescriptionHighOverlap",
        score: 0.875,
        digits: 3,
        conflicts: ["room"]
    },
    {
        id: "AS-OV-003",
        active: "DUP-AS-030-A",
        main: "DUP-OT-016-B",
        type: "DescriptionHighOverlap",
        score: 0.875,
        digits: 3,
        conflicts: ["floor", "room"]
    }
];

const expectedCombinedKeys = new Set([
    comparisonKey(
        specifications[0].active,
        specifications[0].main
    )
]);

const expectedDescriptionKeys = new Set(
    specifications.map(spec =>
        comparisonKey(spec.active, spec.main)
    )
);

assert.deepEqual(
    new Set(combinedMatches.keys()),
    expectedCombinedKeys
);

assert.deepEqual(
    new Set(descriptionMatches.keys()),
    expectedDescriptionKeys
);

assert.equal(titleMatches.size, 0);

const activeExpected = new Map();

for (const spec of specifications) {
    const a = activeMap.get(spec.active);
    const b = mainMap.get(spec.main);

    assert.ok(a && b);

    const ra = a.report;
    const rb = b.report;

    const key = comparisonKey(ra.id, rb.id);

    const match = spec.type === "HighOverlap"
        ? combinedMatches.get(key)
        : descriptionMatches.get(key);

    assert.ok(match);
    assert.equal(match.exact, false);
    assert.equal(match.score, spec.score);

    if (spec.type === "DescriptionHighOverlap") {
        assert.ok(!combinedMatches.has(key));
    }

    const location = locationSimilarity(ra, rb);

    assert.equal(location.hasConflict, true);
    assert.equal(location.score, 0);

    assert.deepEqual(
        location.conflictingFields,
        spec.conflicts
    );

    activeExpected.set(spec.id, [
        spec.id,
        activeStatusDatasetVersion,
        duplicateDatasetVersion,
        spec.type,
        a.pairID,
        b.pairID,
        ra.id,
        rb.id,
        ra.category_name,
        rb.category_name,
        ra.language,
        rb.language,
        ra.title,
        rb.title,
        ra.description,
        rb.description,
        ra.building,
        ra.floor,
        ra.room,
        rb.building,
        rb.floor,
        rb.room,
        ra.status,
        rb.status,
        match.score.toFixed(spec.digits),
        "Conflict",
        location.conflictingFields.join("; ")
    ]);
}

assert.equal(activeExpected.size, 3);

console.log("PASS: Complete active overlap set recalculated");

const relationships = new Set([
    "Same Incident",
    "Different Incident",
    "Uncertain"
]);

const actions = new Set([
    "Retain",
    "Revise",
    "Exclude",
    "Needs Clarification"
]);

let immutableFields = 0;
let mutableFields = 0;
let blankFields = 0;
let populatedFields = 0;

const completion = [];

function verifyWorksheet(filename, headers, expected) {
    const parsed = parseCSV(
        readUTF8(resolve(reviewDirectory, filename))
    );

    assert.deepEqual(
        parsed.headers,
        headers,
        `${filename}: incorrect headers.`
    );

    assert.equal(
        parsed.rows.length,
        expected.size,
        `${filename}: incorrect row count.`
    );

    const seen = new Set();

    for (const row of parsed.rows) {
        const id = row[0];

        assert.ok(
            expected.has(id),
            `${filename}: unknown Review ID ${id}`
        );

        assert.ok(
            !seen.has(id),
            `${filename}: duplicate Review ID ${id}`
        );

        seen.add(id);

        const values = expected.get(id);

        assert.equal(values.length, headers.length - 3);

        for (let i = 0; i < values.length; i++) {
            assert.equal(
                row[i],
                String(values[i] ?? ""),
                `${filename}: ${id}: ${headers[i]} modified.`
            );

            immutableFields++;
        }

        const answers = row.slice(-3).map(value => value.trim());

        const [relationship, action, notes] = answers;

        for (const answer of answers) {
            mutableFields++;

            if (answer === "") {
                blankFields++;
            } else {
                populatedFields++;
            }
        }

        assert.ok(
            relationship === "" ||
            relationships.has(relationship),
            `${id}: invalid Reviewed Relationship.`
        );

        assert.ok(
            action === "" || actions.has(action),
            `${id}: invalid Recommended Action.`
        );

        const blank = answers.every(value => value === "");
        const complete = answers.every(value => value !== "");

        completion.push({
            ReviewID: id,
            Status: blank
                ? "Blank"
                : complete
                    ? "Complete"
                    : "Incomplete",
            RequiresReconciliation:
                complete && (
                    relationship === "Uncertain" ||
                    action !== "Retain"
                )
        });
    }

    assert.equal(seen.size, expected.size);

    console.log(`PASS: ${filename}`);
}

verifyWorksheet(
    "cross-pair-overlap-review.csv",
    mainHeaders,
    mainExpected
);

verifyWorksheet(
    "active-status-overlap-review.csv",
    activeHeaders,
    activeExpected
);

assert.equal(immutableFields, 518);
assert.equal(mutableFields, 66);
assert.equal(completion.length, 22);

console.log("\nOVERLAP COMPLETION RECORDS");
console.table(completion);

console.log("\nOVERLAP CONTENT VERIFICATION SUMMARY");

console.table({
    DatasetFingerprintsVerified: 3,
    OriginalOverlapSetRecalculated: true,
    OriginalExactMatches: recalculatedExact,
    OriginalHighOverlapMatches: recalculatedSimilar,
    KnownActiveOverlapRecalculated: true,
    CompleteActiveOverlapSetRecalculated: true,
    ActiveStatusComparisons: activeComparisons,
    ActiveCombinedOverlapMatches: combinedMatches.size,
    ActiveDescriptionOverlapMatches: descriptionMatches.size,
    ActiveTitleOverlapMatches: titleMatches.size,
    OriginalOverlapRows: mainExpected.size,
    ActiveStatusOverlapRows: activeExpected.size,
    TotalOverlapRows: completion.length,
    ImmutableFieldsVerified: immutableFields,
    MutableAnswerFields: mutableFields,
    BlankAnswerFields: blankFields,
    PopulatedAnswerFields: populatedFields,
    BlankReviewRecords: completion.filter(
        row => row.Status === "Blank"
    ).length,
    IncompleteReviewRecords: completion.filter(
        row => row.Status === "Incomplete"
    ).length,
    CompleteReviewRecords: completion.filter(
        row => row.Status === "Complete"
    ).length,
    ExactHeadersVerified: true,
    StrictUTF8DecodingEnabled: true,
    RowReorderingAllowed: true,
    ReviewerAnswerValuesValidated: true,
    ReconciliationCompleted: false,
    EvaluationAuthorized: false
});

console.log("\nOVERLAP CONTENT VERIFIED");