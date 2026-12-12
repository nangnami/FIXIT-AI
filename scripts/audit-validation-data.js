import assert from "node:assert/strict";

import {
    multilingualTrainingData,
    datasetVersion
} from "../server/data/multilingual/index.js";

import {
    evaluationData
} from "../tests/fixtures/maintenance-evaluation.js";

import {
    validationData,
    validationDatasetVersion
} from "../tests/fixtures/validation/index.js";

const JACCARD_THRESHOLD = 0.60;
const COSINE_THRESHOLD = 0.80;

function normalize(text) {
    assert.equal(typeof text, "string");

    return text
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

function tokenize(text) {
    return normalize(text)
        .split(/\s+/)
        .filter(Boolean);
}

function frequencyVector(tokens) {
    const vector = new Map();

    for (const token of tokens) {
        vector.set(
            token,
            (vector.get(token) || 0) + 1
        );
    }

    return vector;
}

function jaccardSimilarity(a, b) {
    const setA = new Set(a);
    const setB = new Set(b);

    const intersection = [...setA].filter(
        token => setB.has(token)
    ).length;

    const union = new Set([
        ...setA,
        ...setB
    ]).size;

    return union === 0
        ? 0
        : intersection / union;
}

function cosineSimilarity(a, b) {
    const vectorA = frequencyVector(a);
    const vectorB = frequencyVector(b);

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (const [token, count] of vectorA) {
        dotProduct +=
            count * (vectorB.get(token) || 0);

        normA += count * count;
    }

    for (const count of vectorB.values()) {
        normB += count * count;
    }

    if (normA === 0 || normB === 0) {
        return 0;
    }

    return dotProduct /
        (Math.sqrt(normA) * Math.sqrt(normB));
}

function prepareDataset(samples, dataset) {
    return samples.map((sample, index) => {
        const text = normalize(sample.text);

        assert.ok(
            text.length > 0,
            `Empty text in ${dataset}: ${index}`
        );

        return {
            id: sample.id ||
                `${dataset}-${index + 1}`,
            dataset,
            language: sample.language || "unknown",
            category: sample.category,
            priority: sample.priority,
            text: sample.text,
            normalized: text,
            tokens: tokenize(sample.text)
        };
    });
}

assert.equal(
    multilingualTrainingData.length,
    180
);

assert.equal(evaluationData.length, 45);
assert.equal(validationData.length, 150);

const training = prepareDataset(
    multilingualTrainingData,
    "Training"
);

const development = prepareDataset(
    evaluationData,
    "Development"
);

const validation = prepareDataset(
    validationData,
    "Validation"
);

const exactMatches = [];
const nearDuplicates = [];
const summaries = [];

function compareDatasets(
    name,
    left,
    right,
    sameDataset = false
) {
    let comparisons = 0;
    let exactCount = 0;
    let nearCount = 0;

    for (let i = 0; i < left.length; i++) {
        const start = sameDataset ? i + 1 : 0;

        for (let j = start; j < right.length; j++) {
            const a = left[i];
            const b = right[j];

            comparisons++;

            const pair = {
                comparison: name,
                leftID: a.id,
                rightID: b.id,
                leftLanguage: a.language,
                rightLanguage: b.language,
                leftCategory: a.category,
                rightCategory: b.category,
                leftPriority: a.priority,
                rightPriority: b.priority,
                leftText: a.text,
                rightText: b.text
            };

            if (a.normalized === b.normalized) {
                exactCount++;
                exactMatches.push(pair);
                continue;
            }

            const jaccard = jaccardSimilarity(
                a.tokens,
                b.tokens
            );

            const cosine = cosineSimilarity(
                a.tokens,
                b.tokens
            );

            if (
                jaccard >= JACCARD_THRESHOLD ||
                cosine >= COSINE_THRESHOLD
            ) {
                nearCount++;

                nearDuplicates.push({
                    ...pair,
                    jaccard,
                    cosine
                });
            }
        }
    }

    summaries.push({
        Comparison: name,
        Pairs: comparisons,
        ExactMatches: exactCount,
        NearDuplicates: nearCount
    });
}

compareDatasets(
    "Training vs Development",
    training,
    development
);

compareDatasets(
    "Training vs Validation",
    training,
    validation
);

compareDatasets(
    "Development vs Validation",
    development,
    validation
);

compareDatasets(
    "Within Validation",
    validation,
    validation,
    true
);

nearDuplicates.sort(
    (a, b) =>
        Math.max(b.jaccard, b.cosine) -
        Math.max(a.jaccard, a.cosine)
);

const totalComparisons = summaries.reduce(
    (total, item) => total + item.Pairs,
    0
);

assert.equal(totalComparisons, 53025);

console.log(
    "\nFIXIT AI - VALIDATION DATASET AUDIT"
);

console.log({
    trainingVersion: datasetVersion,
    validationVersion: validationDatasetVersion,
    trainingSamples: training.length,
    developmentSamples: development.length,
    validationSamples: validation.length,
    jaccardThreshold: JACCARD_THRESHOLD,
    cosineThreshold: COSINE_THRESHOLD
});

console.log("\nCROSS-DATASET COMPARISON SUMMARY");
console.table(summaries);

console.log("\nEXACT MATCHES");

if (exactMatches.length === 0) {
    console.log("No normalized exact matches found.");
} else {
    for (const match of exactMatches) {
        console.log(JSON.stringify(match, null, 2));
    }
}

console.log("\nFLAGGED NEAR-DUPLICATE PAIRS");

if (nearDuplicates.length === 0) {
    console.log("No pairs exceeded lexical thresholds.");
} else {
    console.table(
        nearDuplicates.map(pair => ({
            Comparison: pair.comparison,
            Left: pair.leftID,
            Right: pair.rightID,
            Jaccard: pair.jaccard.toFixed(4),
            Cosine: pair.cosine.toFixed(4)
        }))
    );

    for (const pair of nearDuplicates) {
        console.log("\n------------------------");
        console.log(
            `${pair.leftID} vs ${pair.rightID}`
        );

        console.log(
            `Jaccard: ${pair.jaccard.toFixed(4)}`
        );

        console.log(
            `Cosine: ${pair.cosine.toFixed(4)}`
        );

        console.log(
            `Left: ${pair.leftText}`
        );

        console.log(
            `Right: ${pair.rightText}`
        );

        console.log(
            `Labels: ${pair.leftCategory}/${pair.leftPriority}` +
            ` vs ${pair.rightCategory}/${pair.rightPriority}`
        );
    }
}

console.log("\nFINAL AUDIT SUMMARY");

console.log({
    totalComparisons,
    exactMatches: exactMatches.length,
    flaggedNearDuplicates: nearDuplicates.length,
    exactMatchCheck:
        exactMatches.length === 0
            ? "PASS"
            : "FAIL",
    semanticReview: "Pending",
    independentLabelReview: "Pending",
    evaluationAuthorized: false
});

console.log(
    "\nLexical similarity cannot reliably detect " +
    "translated or paraphrased semantic duplicates."
);

console.log(
    "All flagged pairs require human review."
);

if (exactMatches.length > 0) {
    process.exitCode = 1;
}