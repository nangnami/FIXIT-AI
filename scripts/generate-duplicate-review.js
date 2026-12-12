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

assert.equal(
    new Set(pairs.map(pair => pair.id)).size,
    180
);

function csvCell(value) {
    const text = String(value ?? "");

    return `"${text.replace(/"/g, '""')}"`;
}

function createCSV(headers, rows) {
    return "\uFEFF" +
        [headers, ...rows]
            .map(row => row.map(csvCell).join(","))
            .join("\r\n") +
        "\r\n";
}

function sortKey(pair, reviewer) {
    return createHash("sha256")
        .update(
            `duplicate-review-v0.1:${reviewer}:${pair.id}`
        )
        .digest("hex");
}

function orderedPairs(reviewer) {
    return [...pairs].sort((a, b) =>
        sortKey(a, reviewer)
            .localeCompare(sortKey(b, reviewer))
    );
}

function reportFields(report) {
    return [
        report.id,
        report.title,
        report.description,
        report.building,
        report.floor,
        report.room,
        report.category_name,
        report.ai_category_name,
        report.status
    ];
}

const reviewHeaders = [
    "Pair ID",

    "Report A ID",
    "Report A Title",
    "Report A Description",
    "Report A Building",
    "Report A Floor",
    "Report A Room",
    "Report A Category",
    "Report A AI Category",
    "Report A Status",

    "Report B ID",
    "Report B Title",
    "Report B Description",
    "Report B Building",
    "Report B Floor",
    "Report B Room",
    "Report B Category",
    "Report B AI Category",
    "Report B Status",

    "Observed Relationship",
    "Evidence Sufficiency",
    "Location Consistency",
    "Natural Language A",
    "Natural Language B",
    "Reviewer Notes"
];

function createReviewerRows(reviewer) {
    return orderedPairs(reviewer).map(pair => [
        pair.id,
        ...reportFields(pair.reportA),
        ...reportFields(pair.reportB),
        "", "", "", "", "", ""
    ]);
}

const reviewer1 = createReviewerRows("reviewer-1");
const reviewer2 = createReviewerRows("reviewer-2");

for (const rows of [reviewer1, reviewer2]) {
    assert.equal(rows.length, 180);

    for (const row of rows) {
        assert.equal(
            row.length,
            reviewHeaders.length
        );

        assert.ok(
            row.slice(-6).every(value => value === "")
        );
    }
}

assert.notDeepEqual(
    reviewer1.map(row => row[0]),
    reviewer2.map(row => row[0])
);

assert.deepEqual(
    reviewer1.map(row => row[0]).sort(),
    reviewer2.map(row => row[0]).sort()
);

const contextHeaders = [
    "Pair ID",
    "Synthetic Incident Context",
    "Reviewed Incident Identity",
    "Review Decision",
    "Reviewer Notes"
];

function contextRows(reviewer) {
    return orderedPairs(reviewer).map(pair => [
        pair.id,
        pair.incidentContext,
        "",
        "",
        ""
    ]);
}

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

const originalRows = pairs.map(pair => [
    pair.id,

    pair.id.startsWith("DUP-CH-")
        ? challengeDatasetVersion
        : duplicateDatasetVersion,

    pair.category,
    pair.languageCombination,
    pair.scenario,

    pair.expectedDuplicate
        ? "Duplicate"
        : "Non-Duplicate",

    pair.expectedHandling ?? "",
    pair.source,
    pair.labelReviewStatus
]);

const files = new Map([
    [
        "duplicate-reviewer-1.csv",
        createCSV(reviewHeaders, reviewer1)
    ],
    [
        "duplicate-reviewer-2.csv",
        createCSV(reviewHeaders, reviewer2)
    ],
    [
        "duplicate-context-reviewer-1.csv",
        createCSV(
            contextHeaders,
            contextRows("reviewer-1")
        )
    ],
    [
        "duplicate-context-reviewer-2.csv",
        createCSV(
            contextHeaders,
            contextRows("reviewer-2")
        )
    ],
    [
        "duplicate-original-labels.csv",
        createCSV(originalHeaders, originalRows)
    ]
]);

for (const name of files.keys()) {
    assert.ok(
        !fs.existsSync(path.join(directory, name)),
        `Review file already exists: ${name}`
    );
}

fs.mkdirSync(directory, { recursive: true });

const created = [];

try {
    for (const [name, content] of files) {
        const destination = path.join(directory, name);

        fs.writeFileSync(
            destination,
            content,
            { encoding: "utf8", flag: "wx" }
        );

        created.push(destination);

        assert.equal(
            fs.readFileSync(destination, "utf8"),
            content
        );

        console.log("CREATED:", name);
    }
} catch (error) {
    for (const file of created) {
        fs.unlinkSync(file);
    }

    throw error;
}

console.log("\nREVIEW WORKSHEET SUMMARY");

console.table({
    MainDevelopmentPairs: duplicateDataset.length,
    ChallengePairs: insufficientTextChallengePairs.length,
    TotalPairs: pairs.length,
    Reviewer1Rows: reviewer1.length,
    Reviewer2Rows: reviewer2.length,
    ContextReviewer1Rows: 180,
    ContextReviewer2Rows: 180,
    OriginalLabelRows: originalRows.length,
    ReviewFilesCreated: files.size,
    DifferentReviewerOrdering: true,
    ReviewAnswersBlank: true,
    ProposedLabelsInInitialReview: false,
    DetectorPredictionsIncluded: false,
    DatasetFingerprintsVerified: true,
    HumanReviewCompleted: false,
    EvaluationAuthorized: false
});

console.log("\nREVIEW WORKSHEETS GENERATED");