import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
    insufficientTextChallengePairs as pairs,
    challengeDatasetVersion
} from "../tests/fixtures/duplicates/insufficient-text.js";

import {
    duplicateDataset,
    duplicateDatasetVersion
} from "../tests/fixtures/duplicates/index.js";

import {
    preprocessText
} from "../server/ml/preprocessing/text-preprocessor.js";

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

assert.equal(duplicateDataset.length, 150);
assert.equal(pairs.length, 30);

const mainHash = fingerprint(duplicateDataset);
const challengeHash = fingerprint(pairs);

assert.equal(
    mainHash,
    "8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5"
);

assert.equal(
    challengeHash,
    "68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b"
);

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

const conditions = {
    "insufficient-target-text": [true, false],
    "insufficient-candidate-text": [false, true],
    "insufficient-both-text": [true, true]
};

const categoryCounts = {};
const combinationCounts = {};
const scenarioCounts = {};
const handlingCounts = {};
const individualLanguageCounts = {};

const categoryLabelCounts = {};
const scenarioLabelCounts = {};

const pairIDs = new Set(
    duplicateDataset.map(pair => pair.id)
);

const reportIDs = new Set(
    duplicateDataset.flatMap(pair => [
        pair.reportA.id,
        pair.reportB.id
    ])
);

const reportSignatures = new Map();
const pairSignatures = new Map();
const tokenDetails = [];

let positives = 0;
let negatives = 0;
let insufficientTargets = 0;
let insufficientCandidates = 0;

function increment(object, key) {
    object[key] = (object[key] ?? 0) + 1;
}

function incrementLabel(object, key, label) {
    object[key] ??= {
        Duplicate: 0,
        NonDuplicate: 0
    };

    object[key][label]++;
}

function uniqueTokens(report) {
    return new Set(
        preprocessText(
            `${report.title} ${report.description}`,
            {
                normalizeVocabulary: true,
                removeStopWords: true,
                includeBigrams: false
            }
        )
    ).size;
}

function signature(report) {
    return JSON.stringify([
        report.title,
        report.description,
        report.building,
        report.floor,
        report.room,
        report.category_name,
        report.ai_category_name,
        report.status
    ]);
}

for (const pair of pairs) {
    assert.match(pair.id, /^DUP-CH-\d{3}$/);
    assert.ok(!pairIDs.has(pair.id));

    pairIDs.add(pair.id);

    assert.ok(categories.includes(pair.category));

    assert.ok(
        combinations.includes(pair.languageCombination)
    );

    assert.equal(
        typeof pair.expectedDuplicate,
        "boolean"
    );

    assert.equal(
        pair.source,
        "synthetic-ai-generated"
    );

    assert.equal(
        pair.labelReviewStatus,
        "Pending"
    );

    assert.equal(
        typeof pair.incidentContext,
        "string"
    );

    assert.ok(pair.incidentContext.trim());

    assert.ok(
        Object.hasOwn(conditions, pair.scenario)
    );

    const expected = conditions[pair.scenario];

    assert.equal(
        pair.expectedInsufficientTarget,
        expected[0]
    );

    assert.equal(
        pair.expectedInsufficientCandidate,
        expected[1]
    );

    assert.equal(
        pair.expectedHandling,
        expected[0]
            ? "Target Manual Review"
            : "Candidate Exclusion"
    );

    increment(categoryCounts, pair.category);
    increment(combinationCounts, pair.languageCombination);
    increment(scenarioCounts, pair.scenario);
    increment(handlingCounts, pair.expectedHandling);

    const label = pair.expectedDuplicate
        ? "Duplicate"
        : "NonDuplicate";

    incrementLabel(
        categoryLabelCounts,
        pair.category,
        label
    );

    incrementLabel(
        scenarioLabelCounts,
        pair.scenario,
        label
    );

    if (pair.expectedDuplicate) {
        positives++;
    } else {
        negatives++;
    }

    for (const [suffix, report] of [
        ["A", pair.reportA],
        ["B", pair.reportB]
    ]) {
        assert.equal(
            report.id,
            `${pair.id}-${suffix}`
        );

        assert.equal(report.report_number, report.id);
        assert.ok(!reportIDs.has(report.id));

        reportIDs.add(report.id);

        assert.ok(languages.includes(report.language));

        increment(
            individualLanguageCounts,
            report.language
        );

        assert.equal(report.status, "Pending");
        assert.equal(report.category_name, pair.category);
        assert.equal(report.ai_category_name, null);
        assert.equal(typeof report.title, "string");
        assert.equal(typeof report.description, "string");
        assert.ok(report.description.trim());

        for (const field of [
            "building", "floor", "room"
        ]) {
            assert.equal(typeof report[field], "string");
            assert.ok(report[field].trim());
        }

        const key = signature(report);

        if (!reportSignatures.has(key)) {
            reportSignatures.set(key, []);
        }

        reportSignatures.get(key).push(report.id);
    }

    assert.equal(
        pair.languageCombination,
        `${pair.reportA.language}-${pair.reportB.language}`
    );

    const tokensA = uniqueTokens(pair.reportA);
    const tokensB = uniqueTokens(pair.reportB);

    const insufficientA = tokensA < 2;
    const insufficientB = tokensB < 2;

    assert.equal(insufficientA, expected[0]);
    assert.equal(insufficientB, expected[1]);

    if (insufficientA) insufficientTargets++;
    if (insufficientB) insufficientCandidates++;

    const pairKey = JSON.stringify([
        signature(pair.reportA),
        signature(pair.reportB)
    ]);

    if (!pairSignatures.has(pairKey)) {
        pairSignatures.set(pairKey, []);
    }

    pairSignatures.get(pairKey).push({
        id: pair.id,
        label: pair.expectedDuplicate,
        handling: pair.expectedHandling
    });

    tokenDetails.push({
        PairID: pair.id,
        Scenario: pair.scenario,
        TargetTokens: tokensA,
        CandidateTokens: tokensB,
        ExpectedHandling: pair.expectedHandling
    });
}

assert.equal(pairIDs.size, 180);
assert.equal(reportIDs.size, 360);

assert.equal(positives, 15);
assert.equal(negatives, 15);

assert.equal(insufficientTargets, 20);
assert.equal(insufficientCandidates, 20);

for (const category of categories) {
    assert.equal(categoryCounts[category], 6);

    assert.deepEqual(
        categoryLabelCounts[category],
        {
            Duplicate: 3,
            NonDuplicate: 3
        }
    );
}

for (const combination of combinations) {
    assert.equal(combinationCounts[combination], 5);
}

for (const language of languages) {
    assert.equal(individualLanguageCounts[language], 20);
}

for (const scenario of Object.keys(conditions)) {
    assert.equal(scenarioCounts[scenario], 10);

    assert.deepEqual(
        scenarioLabelCounts[scenario],
        {
            Duplicate: 5,
            NonDuplicate: 5
        }
    );
}

assert.equal(
    handlingCounts["Target Manual Review"],
    20
);

assert.equal(
    handlingCounts["Candidate Exclusion"],
    10
);

const repeatedReportGroups = [
    ...reportSignatures.values()
].filter(group => group.length > 1);

const repeatedPairGroups = [
    ...pairSignatures.values()
].filter(group => group.length > 1);

const conflictingIdentityGroups =
    repeatedPairGroups.filter(group =>
        new Set(group.map(item => item.label)).size > 1
    );

const conflictingHandlingGroups =
    repeatedPairGroups.filter(group =>
        new Set(group.map(item => item.handling)).size > 1
    );

assert.equal(
    conflictingHandlingGroups.length,
    0,
    "Identical detector inputs have conflicting handling expectations."
);

console.log("\nCATEGORY AND LABEL DISTRIBUTION");
console.table(categoryLabelCounts);

console.log("\nLANGUAGE COMBINATION DISTRIBUTION");
console.table(combinationCounts);

console.log("\nINDIVIDUAL LANGUAGE DISTRIBUTION");
console.table(individualLanguageCounts);

console.log("\nSCENARIO AND LABEL DISTRIBUTION");
console.table(scenarioLabelCounts);

console.log("\nEXPECTED HANDLING DISTRIBUTION");
console.table(handlingCounts);

console.log("\nTOKEN CONDITION AUDIT");
console.table(tokenDetails);

console.log("\nREPEATED REPORT SIGNATURE GROUPS");
console.log(
    JSON.stringify(repeatedReportGroups, null, 2)
);

console.log("\nREPEATED PAIR SIGNATURE GROUPS");
console.log(
    JSON.stringify(repeatedPairGroups, null, 2)
);

console.log("\nCONFLICTING INCIDENT IDENTITY GROUPS");
console.log(
    JSON.stringify(conflictingIdentityGroups, null, 2)
);

console.log("\nCHALLENGE INTEGRITY SUMMARY");

console.table({
    ChallengePairs: pairs.length,
    ChallengeReports: pairs.length * 2,
    CombinedUniquePairIDs: pairIDs.size,
    CombinedUniqueReportIDs: reportIDs.size,
    ProposedDuplicates: positives,
    ProposedNonDuplicates: negatives,
    UniqueReportSignatures: reportSignatures.size,
    UniquePairSignatures: pairSignatures.size,
    RepeatedReportGroups: repeatedReportGroups.length,
    RepeatedPairGroups: repeatedPairGroups.length,
    ConflictingIdentityGroups: conflictingIdentityGroups.length,
    ConflictingHandlingGroups: conflictingHandlingGroups.length,
    SchemaIntegrity: "PASS",
    DistributionIntegrity: "PASS",
    TokenConditionIntegrity: "PASS",
    MainDatasetHashVerified: true,
    ChallengeDatasetHashVerified: true,
    HumanReviewCompleted: false,
    DetectorEvaluationPerformed: false,
    EvaluationAuthorized: false
});

console.log("\nMAIN SHA-256:", mainHash);
console.log("CHALLENGE SHA-256:", challengeHash);

console.log("\nCHALLENGE DATASET INTEGRITY AUDIT PASSED");