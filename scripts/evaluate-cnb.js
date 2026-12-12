import {
    createCNBClassifier
} from "../server/ml/classifiers/tfidf-complement-nb.js";

import { performance } from "node:perf_hooks";

import {
    evaluationData
} from "../tests/fixtures/maintenance-evaluation.js";

import {
    analyzeMultilingual,
    getMultilingualModelInfo
} from "../server/ml/classifiers/multilingual-nb.js";

import {
    createNLPClassifier
} from "../server/ml/classifiers/nlp-naive-bayes.js";

import {
    createTfidfClassifier
} from "../server/ml/classifiers/tfidf-naive-bayes.js";

import {
    AI_CATEGORIES,
    AI_PRIORITIES
} from "../server/services/ai-contract.js";

import {
    calculateMetrics,
    calculateLatency
} from "../server/ml/evaluation/metrics.js";

const percent = value =>
    `${(value * 100).toFixed(2)}%`;

const configurations = [
    {
        name: "B - NLP Unigrams",
        factory: createNLPClassifier,
        options: {
            includeBigrams: false
        }
    },
    {
        name: "C - NLP Bigrams",
        factory: createNLPClassifier,
        options: {
            includeBigrams: true
        }
    },
    {
        name: "D - Normalized TFIDF Unigrams",
        factory: createTfidfClassifier,
        options: {
            includeBigrams: false,
            normalizeVectors: true
        }
    },
    {
        name: "E - Normalized TFIDF Bigrams",
        factory: createTfidfClassifier,
        options: {
            includeBigrams: true,
            normalizeVectors: true
        }
    },
    {
        name: "F - Raw TFIDF Unigrams",
        factory: createTfidfClassifier,
        options: {
            includeBigrams: false,
            normalizeVectors: false
        }
    },
    {
        name: "G - Raw TFIDF Bigrams",
        factory: createTfidfClassifier,
        options: {
            includeBigrams: true,
            normalizeVectors: false
        }
    }
];

const cnbConfigurations = [
    {
        name: "H - CNB Normalized Unigrams",
        options: {
            includeBigrams: false,
            normalizeVectors: true,
            normalizeWeights: false
        }
    },
    {
        name: "I - CNB Normalized Bigrams",
        options: {
            includeBigrams: true,
            normalizeVectors: true,
            normalizeWeights: false
        }
    },
    {
        name: "J - CNB Raw Unigrams",
        options: {
            includeBigrams: false,
            normalizeVectors: false,
            normalizeWeights: false
        }
    },
    {
        name: "K - CNB Raw Bigrams",
        options: {
            includeBigrams: true,
            normalizeVectors: false,
            normalizeWeights: false
        }
    },
    {
        name: "L - CNB Norm Weights Unigrams",
        options: {
            includeBigrams: false,
            normalizeVectors: true,
            normalizeWeights: true
        }
    },
    {
        name: "M - CNB Norm Weights Bigrams",
        options: {
            includeBigrams: true,
            normalizeVectors: true,
            normalizeWeights: true
        }
    },
    {
        name: "N - CNB Raw Norm Weights Unigrams",
        options: {
            includeBigrams: false,
            normalizeVectors: false,
            normalizeWeights: true
        }
    },
    {
        name: "O - CNB Raw Norm Weights Bigrams",
        options: {
            includeBigrams: true,
            normalizeVectors: false,
            normalizeWeights: true
        }
    }
];

for (const configuration of cnbConfigurations) {
    configurations.push({
        name: configuration.name,
        factory: createCNBClassifier,
        options: configuration.options
    });
}

const models = [
    {
        name: "A - Multilingual Baseline",
        analyze: analyzeMultilingual,
        info: getMultilingualModelInfo()
    },
    ...configurations.map(configuration => {
        const model = configuration.factory({
            normalizeVocabulary: true,
            removeStopWords: true,
            alpha: 1,
            ...configuration.options
        });

        return {
            name: configuration.name,
            analyze: model.analyze,
            info: model.getModelInfo()
        };
    })
];

function evaluate(model) {
    const results = [];

    for (const sample of evaluationData) {
        const started = performance.now();

        let predicted = null;
        let error = null;

        try {
            const result = model.analyze({
                title: "",
                description: sample.text
            });

            if (
                !AI_CATEGORIES.includes(result.category) ||
                !AI_PRIORITIES.includes(result.priority)
            ) {
                throw new Error("Invalid prediction labels.");
            }

            predicted = {
                category: result.category,
                priority: result.priority
            };

        } catch (err) {
            error = err.message;
        }

        results.push({
            id: sample.id,
            language: sample.language,
            text: sample.text,
            expected: {
                category: sample.category,
                priority: sample.priority
            },
            predicted,
            error,
            durationMs: performance.now() - started
        });
    }

    const category = calculateMetrics(
        results,
        "category",
        AI_CATEGORIES
    );

    const priority = calculateMetrics(
        results,
        "priority",
        AI_PRIORITIES
    );

    const missedHigh = results.filter(row =>
        row.expected.priority === "High" &&
        row.predicted?.priority !== "High"
    );

    const falseFurniture = results.filter(row =>
        row.expected.category !== "Furniture" &&
        row.predicted?.category === "Furniture"
    ).length;

    const highRecall = priority.perClass.find(
        row => row.label === "High"
    ).recall;

    return {
        name: model.name,
        info: model.info,
        results,
        category,
        priority,
        highRecall,
        missedHigh,
        falseFurniture,
        latency: calculateLatency(results)
    };
}

if (models.length !== 15) {
    throw new Error(
        `Expected 15 models, received ${models.length}.`
    );
}

if (evaluationData.length !== 45) {
    throw new Error("Unexpected evaluation dataset size.");
}

const evaluated = models.map(evaluate);

console.log(`Evaluated ${models.length} configurations.`);
console.log(`Total predictions: ${models.length * evaluationData.length}`);

console.log("\n========================================");
console.log("FIXIT AI - EXPERIMENT 04");
console.log("COMPLEMENT NAIVE BAYES COMPARATIVE EVALUATION");
console.log(`${evaluationData.length} development reports`);
console.log("Synthetic development evaluation only");
console.log("========================================");

console.log("\n=== MODEL INFORMATION ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    TrainingSamples: model.info.trainingSamples,
    Vocabulary: model.info.vocabularySize
})));

console.log("\n=== CATEGORY PERFORMANCE ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    Accuracy: percent(model.category.accuracy),
    Precision: percent(model.category.macroPrecision),
    Recall: percent(model.category.macroRecall),
    MacroF1: percent(model.category.macroF1),
    Correct: model.category.correct,
    Coverage: percent(model.category.coverage),
    Unclassified: model.category.unclassified
})));

console.log("\n=== PRIORITY PERFORMANCE ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    Accuracy: percent(model.priority.accuracy),
    Precision: percent(model.priority.macroPrecision),
    Recall: percent(model.priority.macroRecall),
    MacroF1: percent(model.priority.macroF1),
    HighRecall: percent(model.highRecall),
    MissedHigh: model.missedHigh.length,
    Coverage: percent(model.priority.coverage)
})));

console.log("\n=== LANGUAGE PERFORMANCE ===");

const languageResults = [];

for (const model of evaluated) {
    for (const language of ["en", "ceb", "mixed"]) {
        const subset = model.results.filter(
            row => row.language === language
        );

        const category = calculateMetrics(
            subset,
            "category",
            AI_CATEGORIES
        );

        const priority = calculateMetrics(
            subset,
            "priority",
            AI_PRIORITIES
        );

        languageResults.push({
            Model: model.name,
            Language: language,
            CategoryAccuracy: percent(category.accuracy),
            CategoryF1: percent(category.macroF1),
            PriorityAccuracy: percent(priority.accuracy),
            PriorityF1: percent(priority.macroF1),
            Coverage: percent(category.coverage)
        });
    }
}

console.table(languageResults);

console.log("\n=== FURNITURE OVERPREDICTION ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    IncorrectFurniturePredictions: model.falseFurniture
})));

for (const model of evaluated) {
    console.log(`\n=== ${model.name} ===`);

    console.log("\nCATEGORY CONFUSION MATRIX");
    console.table(model.category.confusionMatrix);

    console.log("\nPRIORITY CONFUSION MATRIX");
    console.table(model.priority.confusionMatrix);

    console.log("\nCATEGORY CLASS PERFORMANCE");
    console.table(model.category.perClass);

    console.log("\nPRIORITY CLASS PERFORMANCE");
    console.table(model.priority.perClass);

    console.log("\nMISSED HIGH PRIORITY REPORTS");

    console.table(model.missedHigh.map(row => ({
        ID: row.id,
        Language: row.language,
        Expected: row.expected.priority,
        Predicted: row.predicted?.priority || "Unclassified"
    })));

    console.log("\nINCORRECT OR UNCLASSIFIED REPORTS");

    console.table(model.results.filter(row =>
        row.expected.category !== row.predicted?.category ||
        row.expected.priority !== row.predicted?.priority
    ).map(row => ({
        ID: row.id,
        ExpectedCategory: row.expected.category,
        PredictedCategory:
            row.predicted?.category || "Unclassified",
        ExpectedPriority: row.expected.priority,
        PredictedPriority:
            row.predicted?.priority || "Unclassified",
        Error: row.error || ""
    })));
}

console.log("\n=== PROCESSING LATENCY ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    AverageMs: model.latency.averageMs.toFixed(4),
    MedianMs: model.latency.medianMs.toFixed(4),
    P95Ms: model.latency.p95Ms.toFixed(4)
})));

console.log("\n=== CATEGORY PERFORMANCE RANKING ===");

console.table(
    [...evaluated]
        .sort((a, b) =>
            b.category.macroF1 - a.category.macroF1
        )
        .map(model => ({
            Model: model.name,
            Accuracy: percent(model.category.accuracy),
            MacroF1: percent(model.category.macroF1),
            Coverage: percent(model.category.coverage)
        }))
);

console.log("\n=== HIGH PRIORITY RECALL RANKING ===");

console.table(
    [...evaluated]
        .sort((a, b) =>
            b.highRecall - a.highRecall ||
            b.priority.macroF1 - a.priority.macroF1
        )
        .map(model => ({
            Model: model.name,
            HighRecall: percent(model.highRecall),
            MissedHigh: model.missedHigh.length,
            Accuracy: percent(model.priority.accuracy),
            MacroF1: percent(model.priority.macroF1)
        }))
);

console.log("\nCOMPLEMENT NAIVE BAYES COMPARATIVE EVALUATION COMPLETED");