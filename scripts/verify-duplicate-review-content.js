import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
    duplicateDataset,
    duplicateDatasetVersion
} from "../tests/fixtures/duplicates/index.js";

import {
    insufficientTextChallengePairs,
    challengeDatasetVersion
} from "../tests/fixtures/duplicates/insufficient-text.js";

const directory = path.resolve(
    process.argv[2] ??
    "docs/ai-development/duplicate-detection/review"
);

function fingerprint(data) {
    return createHash("sha256")
        .update(JSON.stringify(data))
        .digest("hex");
}

assert.equal(
    duplicateDatasetVersion,
    "duplicate-development-v0.2"
);

assert.equal(
    challengeDatasetVersion,
    "duplicate-challenge-v0.1"
);

assert.equal(
    fingerprint(duplicateDataset),
    "8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5"
);

assert.equal(
    fingerprint(insufficientTextChallengePairs),
    "68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b"
);

const pairs = [
    ...duplicateDataset,
    ...insufficientTextChallengePairs
];

assert.equal(pairs.length, 180);

const pairMap = new Map(
    pairs.map(pair => [pair.id, pair])
);

assert.equal(pairMap.size, 180);

const challengeIDs = new Set(
    insufficientTextChallengePairs.map(pair => pair.id)
);

function parseCSV(text, expectedHeaders, filename) {
    text = text.replace(/^\uFEFF/, "");

    const rows = [];

    let row = [];
    let cell = "";
    let quoted = false;
    let closedQuote = false;

    function finishCell() {
        row.push(cell);
        cell = "";
        closedQuote = false;
    }

    function finishRow() {
        finishCell();
        rows.push(row);
        row = [];
    }

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];

        if (quoted) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else {
                    quoted = false;
                    closedQuote = true;
                }
            } else {
                cell += ch;
            }

            continue;
        }

        if (
            closedQuote &&
            ![",", "\r", "\n"].includes(ch)
        ) {
            throw new Error(
                "Unexpected character after closing quote."
            );
        }

        if (ch === '"') {
            assert.equal(cell, "");
            assert.equal(closedQuote, false);
            quoted = true;
        } else if (ch === ",") {
            finishCell();
        } else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") {
                i++;
            }

            finishRow();
        } else {
            cell += ch;
        }
    }

    assert.equal(quoted, false, "Unclosed CSV quote.");

    if (row.length || cell.length || closedQuote) {
        finishRow();
    }

    assert.ok(rows.length > 0, "Empty CSV file.");

    const headers = rows.shift();

    assert.ok(
        headers.every(header => header.trim() !== ""),
        `${filename}: Blank CSV header.`
    );

    assert.equal(
        new Set(
            headers.map(header => header.toLowerCase())
        ).size,
        headers.length,
        `${filename}: Duplicate CSV headers.`
    );

    assert.deepEqual(
        headers,
        expectedHeaders,
        `${filename}: Exact header mismatch.`
    );

    return rows.map(values => {
        assert.equal(
            values.length,
            headers.length,
            "CSV column count mismatch."
        );

        return Object.fromEntries(
            headers.map((header, index) => [
                header,
                values[index]
            ])
        );
    });
}

function readRows(filename) {
    const expectedHeaders = worksheetSchemas.get(filename);

    assert.ok(
        expectedHeaders,
        `Unknown worksheet: ${filename}`
    );

    const bytes = fs.readFileSync(
        path.join(directory, filename)
    );

    const text = new TextDecoder(
        "utf-8",
        { fatal: true }
    ).decode(bytes);

    const rows = parseCSV(
        text,
        expectedHeaders,
        filename
    );

    assert.equal(rows.length, 180, filename);

    const seen = new Set();

    for (const row of rows) {
        const id = row["Pair ID"];

        assert.ok(
            pairMap.has(id),
            `Unknown Pair ID: ${id}`
        );

        assert.ok(
            !seen.has(id),
            `Repeated Pair ID: ${id}`
        );

        seen.add(id);
    }

    return rows;
}

let verifiedFields = 0;

function verifyField(row, column, expected, filename) {
    assert.ok(
        Object.hasOwn(row, column),
        `Missing column: ${column}`
    );

    assert.equal(
        row[column],
        String(expected ?? ""),
        `${filename}: ${row["Pair ID"]} / ${column}`
    );

    verifiedFields++;
}

const reportFields = {
    "ID": "id",
    "Title": "title",
    "Description": "description",
    "Building": "building",
    "Floor": "floor",
    "Room": "room",
    "Category": "category_name",
    "AI Category": "ai_category_name",
    "Status": "status"
};

const stage1Headers = [
    "Pair ID",
    ...["A", "B"].flatMap(side =>
        Object.keys(reportFields).map(
            label => `Report ${side} ${label}`
        )
    ),
    "Observed Relationship",
    "Evidence Sufficiency",
    "Location Consistency",
    "Natural Language A",
    "Natural Language B",
    "Reviewer Notes"
];

const stage2Headers = [
    "Pair ID",
    "Synthetic Incident Context",
    "Reviewed Incident Identity",
    "Review Decision",
    "Reviewer Notes"
];

const originalHeaders = [
    "Pair ID",
    "Dataset",
    "Category",
    "Language Combination",
    "Scenario",
    "Proposed Incident Identity",
    "Expected Handling",
    "Source",
    "Review Status"
];

const worksheetSchemas = new Map([
    ["duplicate-reviewer-1.csv", stage1Headers],
    ["duplicate-reviewer-2.csv", stage1Headers],
    ["duplicate-context-reviewer-1.csv", stage2Headers],
    ["duplicate-context-reviewer-2.csv", stage2Headers],
    ["duplicate-original-labels.csv", originalHeaders]
]);

assert.equal(stage1Headers.length, 25);
assert.equal(stage2Headers.length, 5);
assert.equal(originalHeaders.length, 9);
assert.equal(worksheetSchemas.size, 5);

for (const reviewer of [1, 2]) {
    const filename = `duplicate-reviewer-${reviewer}.csv`;

    for (const row of readRows(filename)) {
        const pair = pairMap.get(row["Pair ID"]);

        for (const side of ["A", "B"]) {
            const report = pair[`report${side}`];

            for (const [label, field] of
                Object.entries(reportFields)) {

                verifyField(
                    row,
                    `Report ${side} ${label}`,
                    report[field],
                    filename
                );
            }
        }
    }

    console.log("PASS:", filename);
}

for (const reviewer of [1, 2]) {
    const filename =
        `duplicate-context-reviewer-${reviewer}.csv`;

    for (const row of readRows(filename)) {
        const pair = pairMap.get(row["Pair ID"]);

        verifyField(
            row,
            "Synthetic Incident Context",
            pair.incidentContext,
            filename
        );
    }

    console.log("PASS:", filename);
}

const originalFile = "duplicate-original-labels.csv";

for (const row of readRows(originalFile)) {
    const pair = pairMap.get(row["Pair ID"]);

    const expected = {
        "Dataset": challengeIDs.has(pair.id)
            ? challengeDatasetVersion
            : duplicateDatasetVersion,

        "Category": pair.category,

        "Language Combination":
            pair.languageCombination,

        "Scenario": pair.scenario,

        "Proposed Incident Identity":
            pair.expectedDuplicate
                ? "Duplicate"
                : "Non-Duplicate",

        "Expected Handling":
            pair.expectedHandling ?? "",

        "Source": pair.source,

        "Review Status": pair.labelReviewStatus
    };

    for (const [column, value] of
        Object.entries(expected)) {

        verifyField(
            row,
            column,
            value,
            originalFile
        );
    }
}

console.log("PASS:", originalFile);

console.log("\nCONTENT VERIFICATION SUMMARY");

console.table({
    MainDatasetFingerprintVerified: true,
    ChallengeDatasetFingerprintVerified: true,
    TotalDatasetPairs: pairs.length,
    ReviewFilesVerified: 5,
    TotalCSVRowsVerified: 900,
    ImmutableFieldsVerified: verifiedFields,
    ExactHeadersVerified: true,
    BlankHeadersRejected: true,
    CaseInsensitiveDuplicateHeadersRejected: true,
    StrictUTF8DecodingEnabled: true,
    CaseSensitivePairIDsVerified: true,
    RowReorderingAllowed: true,
    ReviewerAnswersModified: false,
    EvaluationAuthorized: false
});

console.log("\nORIGINAL DATASET CONTENT VERIFIED");