import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import {
    validationData,
    validationDatasetVersion
} from "../tests/fixtures/validation/index.js";

import {
    multilingualTrainingData
} from "../server/data/multilingual/index.js";

import {
    evaluationData
} from "../tests/fixtures/maintenance-evaluation.js";

assert.equal(validationData.length, 150);
assert.equal(multilingualTrainingData.length, 180);
assert.equal(evaluationData.length, 45);

const outputDirectory = path.resolve(
    "docs/ai-development/review"
);

fs.mkdirSync(outputDirectory, {
    recursive: true
});

function escapeCSV(value) {
    return '"' +
        String(value ?? "").replace(/"/g, '""') +
        '"';
}

function writeCSV(filename, headers, rows) {
    const lines = [
        headers.map(escapeCSV).join(","),
        ...rows.map(row =>
            row.map(escapeCSV).join(",")
        )
    ];

    const destination = path.join(
        outputDirectory,
        filename
    );

    if (fs.existsSync(destination)) {
        throw new Error(
            `Refusing to overwrite: ${filename}`
        );
    }

    fs.writeFileSync(
        destination,
        "\uFEFF" + lines.join("\r\n"),
        "utf8"
    );

    console.log(
        `CREATED: ${filename} (${rows.length} rows)`
    );
}

const reviewHeaders = [
    "Report ID",
    "Language",
    "Description",
    "Reviewed Category",
    "Reviewed Priority",
    "Semantic Duplicate",
    "Similar Report ID",
    "Natural Language",
    "Decision",
    "Reviewer Notes"
];

const orderedSamples = [...validationData].sort(
    (a, b) => {
        const hash = sample =>
            crypto.createHash("sha256")
                .update(
                    validationDatasetVersion + sample.id
                )
                .digest("hex");

        return hash(a).localeCompare(hash(b));
    }
);

const reviewRows = orderedSamples.map(sample => [
    sample.id,
    sample.language,
    sample.text,
    "",
    "",
    "",
    "",
    "",
    "",
    ""
]);

writeCSV(
    "validation-reviewer-1.csv",
    reviewHeaders,
    reviewRows
);

writeCSV(
    "validation-reviewer-2.csv",
    reviewHeaders,
    reviewRows
);

const referenceRows = [
    ...multilingualTrainingData.map(
        (sample, index) => [
            "Training",
            sample.id || `Training-${index + 1}`,
            sample.language || "unknown",
            sample.text
        ]
    ),
    ...evaluationData.map(
        (sample, index) => [
            "Development",
            sample.id || `Development-${index + 1}`,
            sample.language || "unknown",
            sample.text
        ]
    ),
    ...validationData.map(sample => [
        "Validation",
        sample.id,
        sample.language,
        sample.text
    ])
];

writeCSV(
    "semantic-review-reference.csv",
    [
        "Dataset",
        "Report ID",
        "Language",
        "Description"
    ],
    referenceRows
);

writeCSV(
    "validation-original-labels.csv",
    [
        "Report ID",
        "Proposed Category",
        "Proposed Priority",
        "Source",
        "Review Status"
    ],
    validationData.map(sample => [
        sample.id,
        sample.category,
        sample.priority,
        sample.source,
        sample.labelReviewStatus
    ])
);

console.log("\nREVIEW PACKAGE SUMMARY");

console.log({
    datasetVersion: validationDatasetVersion,
    validationSamples: validationData.length,
    reviewerWorksheets: 2,
    reportsPerReviewer: 150,
    referenceReports: referenceRows.length,
    proposedLabelsHidden: true,
    modelPredictionsGenerated: false,
    reviewStatus: "Pending"
});

console.log("\nHUMAN REVIEW PACKAGE CREATED");