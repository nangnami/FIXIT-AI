import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
    duplicateDataset,
    duplicateDatasetVersion,
    duplicateDatasetBatches
} from "../tests/fixtures/duplicates/index.js";

import {
    normalizeLocation
} from "../server/ml/similarity/location-similarity.js";

import {
    preprocessText
} from "../server/ml/preprocessing/text-preprocessor.js";

const categories = [
    "Electrical",
    "Plumbing",
    "Furniture",
    "Structural",
    "Others"
];

const languages = ["en", "ceb", "mixed"];

const combinations = [
    "en-en",
    "ceb-ceb",
    "mixed-mixed",
    "en-ceb",
    "en-mixed",
    "ceb-mixed"
];

const statuses = [
    "Pending",
    "In Progress",
    "Resolved"
];

const pairs = duplicateDataset;
const pairIDs = new Set();
const reportIDs = new Set();
const reports = [];

const categoryCounts = {};
const languageCounts = {};
const reportLanguageCounts = {};
const scenarioCounts = {};
const reviewFlags = [];

function assertText(value, field) {
    assert.equal(typeof value, "string", field);
    assert.ok(value.trim().length > 0, field);
}

function increment(target, key) {
    target[key] = (target[key] ?? 0) + 1;
}

function addDistribution(target, key, duplicate) {
    target[key] ??= {
        Duplicate: 0,
        NonDuplicate: 0,
        Total: 0
    };

    target[key].Total++;

    if (duplicate) {
        target[key].Duplicate++;
    } else {
        target[key].NonDuplicate++;
    }
}

function normalizeText(text) {
    return text
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

function flag(pairID, reason) {
    reviewFlags.push({
        PairID: pairID,
        Reason: reason
    });
}

assert.equal(
    duplicateDatasetVersion,
    "duplicate-development-v0.2"
);

assert.equal(duplicateDatasetBatches.length, 5);
assert.equal(pairs.length, 150);

assert.deepEqual(
    duplicateDatasetBatches.map(batch => batch.category),
    categories
);

for (const batch of duplicateDatasetBatches) {
    assert.equal(batch.pairs.length, 30);

    for (const pair of batch.pairs) {
        assert.equal(pair.category, batch.category);
    }
}

for (const pair of pairs) {
    assertText(pair.id, "Pair ID");
    assertText(pair.scenario, "Scenario");

    assert.ok(!pairIDs.has(pair.id));
    pairIDs.add(pair.id);

    assert.ok(categories.includes(pair.category));
    assert.ok(combinations.includes(pair.languageCombination));

    assert.equal(typeof pair.expectedDuplicate, "boolean");
    assert.equal(typeof pair.incidentContext, "string");
    assert.equal(pair.source, "synthetic-ai-generated");
    assert.equal(pair.labelReviewStatus, "Pending");

    assert.equal(
        pair.languageCombination,
        `${pair.reportA.language}-${pair.reportB.language}`
    );

    addDistribution(
        categoryCounts,
        pair.category,
        pair.expectedDuplicate
    );

    addDistribution(
        languageCounts,
        pair.languageCombination,
        pair.expectedDuplicate
    );

    increment(scenarioCounts, pair.scenario);

    for (const report of [pair.reportA, pair.reportB]) {
        assertText(report.id, "Report ID");
        assertText(report.report_number, "Report number");
        assertText(report.description, "Description");

        assert.equal(typeof report.title, "string");

        assert.ok(!reportIDs.has(report.id));
        reportIDs.add(report.id);

        assert.ok(languages.includes(report.language));
        assert.ok(statuses.includes(report.status));

        for (const field of [
            "building",
            "floor",
            "room"
        ]) {
            assert.ok(
                report[field] === null ||
                typeof report[field] === "string" ||
                typeof report[field] === "number",
                `Invalid ${field}: ${report.id}`
            );
        }

        for (const field of [
            "category_name",
            "ai_category_name"
        ]) {
            assert.ok(
                report[field] === null ||
                categories.includes(report[field]),
                `Invalid ${field}: ${report.id}`
            );
        }

        increment(reportLanguageCounts, report.language);

        const text = `${report.title} ${report.description}`;

        const tokens = preprocessText(text, {
            normalizeVocabulary: true,
            removeStopWords: true,
            includeBigrams: false
        });

        reports.push({
            pairID: pair.id,
            reportID: report.id,
            language: report.language,
            description: report.description,
            normalizedText: normalizeText(text),
            tokens: new Set(tokens),
            location: normalizeLocation(report),
            category:
                report.category_name ??
                report.ai_category_name,
            status: report.status
        });

        if (new Set(tokens).size < 2) {
            flag(
                pair.id,
                `Insufficient unique tokens: ${report.id}`
            );
        }
    }

    const a = normalizeLocation(pair.reportA);
    const b = normalizeLocation(pair.reportB);

    const conflicts = [
        "building",
        "floor",
        "room"
    ].filter(field =>
        a[field] &&
        b[field] &&
        a[field] !== b[field]
    );

    if (pair.expectedDuplicate && conflicts.length > 0) {
        flag(
            pair.id,
            `Duplicate label with location conflict: ${conflicts.join(", ")}`
        );
    }

    if (
        pair.expectedDuplicate &&
        pair.reportB.status === "Resolved"
    ) {
        flag(
            pair.id,
            "Duplicate label with resolved candidate"
        );
    }

    if (
        pair.scenario === "recurrence-after-resolution" &&
        (
            pair.expectedDuplicate ||
            pair.reportB.status !== "Resolved" ||
            !pair.incidentContext.trim()
        )
    ) {
        flag(pair.id, "Inconsistent recurrence scenario");
    }

    if (
        pair.expectedDuplicate &&
        (
            !a.building || !b.building ||
            !a.floor || !b.floor ||
            !a.room || !b.room
        ) &&
        !pair.incidentContext.trim()
    ) {
        flag(
            pair.id,
            "Missing location without incident context"
        );
    }
}

assert.equal(pairIDs.size, 150);
assert.equal(reportIDs.size, 300);

assert.equal(
    pairs.filter(pair => pair.expectedDuplicate).length,
    75
);

assert.equal(
    pairs.filter(pair => !pair.expectedDuplicate).length,
    75
);

assert.equal(Object.keys(categoryCounts).length, 5);
assert.equal(Object.keys(languageCounts).length, 6);
assert.equal(Object.keys(reportLanguageCounts).length, 3);

for (const category of categories) {
    assert.deepEqual(categoryCounts[category], {
        Duplicate: 15,
        NonDuplicate: 15,
        Total: 30
    });
}

for (const combination of combinations) {
    const distribution = languageCounts[combination];

    assert.equal(distribution.Total, 25);

    assert.ok(
        Math.abs(
            distribution.Duplicate -
            distribution.NonDuplicate
        ) <= 1
    );
}

for (const language of languages) {
    assert.equal(reportLanguageCounts[language], 100);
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

let totalComparisons = 0;
let withinPairComparisons = 0;
let withinPairExactMatches = 0;
let crossPairComparisons = 0;

const crossPairExactMatches = [];
const crossPairSimilarMatches = [];

for (let i = 0; i < reports.length; i++) {
    for (let j = i + 1; j < reports.length; j++) {
        const a = reports[i];
        const b = reports[j];

        totalComparisons++;

        const exact =
            a.normalizedText === b.normalizedText;

        if (a.pairID === b.pairID) {
            withinPairComparisons++;

            if (exact) {
                withinPairExactMatches++;
            }

            continue;
        }

        crossPairComparisons++;

        const similarity = jaccard(a.tokens, b.tokens);

        const match = {
            ReportA: a.reportID,
            ReportB: b.reportID,
            LanguageA: a.language,
            LanguageB: b.language,
            Jaccard: Number(similarity.toFixed(4)),
            DescriptionA: a.description,
            DescriptionB: b.description,
            LocationA: a.location,
            LocationB: b.location,
            CategoryA: a.category,
            CategoryB: b.category,
            StatusA: a.status,
            StatusB: b.status
        };

        if (exact) {
            crossPairExactMatches.push(match);
        } else if (similarity >= 0.80) {
            crossPairSimilarMatches.push(match);
        }
    }
}

assert.equal(totalComparisons, 44850);
assert.equal(withinPairComparisons, 150);
assert.equal(crossPairComparisons, 44700);

crossPairSimilarMatches.sort(
    (a, b) => b.Jaccard - a.Jaccard
);

const datasetHash = createHash("sha256")
    .update(JSON.stringify(pairs))
    .digest("hex");

console.log("\nDATASET VERSION");
console.log(duplicateDatasetVersion);

console.log("\nDATASET SHA-256");
console.log(datasetHash);

console.log("\nCATEGORY DISTRIBUTION");
console.table(categoryCounts);

console.log("\nLANGUAGE COMBINATION DISTRIBUTION");
console.table(languageCounts);

console.log("\nINDIVIDUAL REPORT LANGUAGES");
console.table(reportLanguageCounts);

console.log("\nSCENARIO DISTRIBUTION");
console.table(scenarioCounts);

console.log("\nCROSS-PAIR EXACT TEXT MATCHES");
console.log(
    JSON.stringify(crossPairExactMatches, null, 2)
);

console.log("\nCROSS-PAIR HIGH TOKEN OVERLAP");
console.log(
    JSON.stringify(crossPairSimilarMatches, null, 2)
);

console.log("\nSCENARIO REVIEW FLAGS");
console.table(reviewFlags);

console.log("\nFINAL INTEGRITY AUDIT SUMMARY");

console.table({
    DatasetVersion: duplicateDatasetVersion,
    Categories: 5,
    TotalPairs: pairs.length,
    TotalReports: reports.length,
    DuplicatePairs: 75,
    NonDuplicatePairs: 75,
    UniquePairIDs: pairIDs.size,
    UniqueReportIDs: reportIDs.size,
    TotalComparisons: totalComparisons,
    WithinPairComparisons: withinPairComparisons,
    WithinPairExactMatches: withinPairExactMatches,
    CrossPairComparisons: crossPairComparisons,
    CrossPairExactMatches: crossPairExactMatches.length,
    CrossPairHighOverlap: crossPairSimilarMatches.length,
    ScenarioReviewFlags: reviewFlags.length,
    SchemaIntegrity: "PASS",
    DistributionIntegrity: "PASS",
    HumanReview: "Pending",
    EvaluationAuthorized: false
});

console.log("\nDATASET INTEGRITY AUDIT COMPLETED");
console.log("Human review is required before evaluation.");