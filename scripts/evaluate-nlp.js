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
        name: "B - Normalization",
        options: {
            normalizeVocabulary: true,
            removeStopWords: false,
            includeBigrams: false
        }
    },
    {
        name: "C - Unigrams",
        options: {
            normalizeVocabulary: true,
            removeStopWords: true,
            includeBigrams: false
        }
    },
    {
        name: "D - Bigrams",
        options: {
            normalizeVocabulary: true,
            removeStopWords: true,
            includeBigrams: true
        }
    }
];

const models = [
    {
        name: "A - Baseline V2",
        analyze: analyzeMultilingual,
        info: getMultilingualModelInfo()
    },
    ...configurations.map(configuration => {
        const model = createNLPClassifier(
            configuration.options
        );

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

    const falseFurniture = results.filter(row =>
        row.expected.category !== "Furniture" &&
        row.predicted?.category === "Furniture"
    ).length;

    const missedHigh = results.filter(row =>
        row.expected.priority === "High" &&
        row.predicted?.priority !== "High"
    );

    return {
        name: model.name,
        info: model.info,
        results,
        category,
        priority,
        falseFurniture,
        missedHigh,
        latency: calculateLatency(results)
    };
}

const evaluated = models.map(evaluate);

console.log("\n========================================");
console.log("FIXIT AI - EXPERIMENT 02");
console.log("NLP ABLATION STUDY");
console.log("180 training samples");
console.log("45 synthetic development reports");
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
    Unclassified: model.category.unclassified,
    Coverage: percent(model.category.coverage)
})));

console.log("\n=== PRIORITY PERFORMANCE ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    Accuracy: percent(model.priority.accuracy),
    Precision: percent(model.priority.macroPrecision),
    Recall: percent(model.priority.macroRecall),
    MacroF1: percent(model.priority.macroF1),
    HighRecall: percent(
        model.priority.perClass.find(
            item => item.label === "High"
        ).recall
    ),
    MissedHigh: model.missedHigh.length
})));

console.log("\n=== LANGUAGE PERFORMANCE ===");

const languageResults = [];

for (const model of evaluated) {
    for (const language of ["en", "ceb", "mixed"]) {
        const subset = model.results.filter(
            row => row.language === language
        );

        const category = calculateMetrics(
            subset, "category", AI_CATEGORIES
        );

        const priority = calculateMetrics(
            subset, "priority", AI_PRIORITIES
        );

        languageResults.push({
            Model: model.name,
            Language: language,
            CategoryAccuracy: percent(category.accuracy),
            CategoryF1: percent(category.macroF1),
            PriorityAccuracy: percent(priority.accuracy),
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

    console.log("\nMISSED HIGH PRIORITY REPORTS");

    console.table(model.missedHigh.map(row => ({
        ID: row.id,
        Language: row.language,
        Expected: row.expected.priority,
        Predicted: row.predicted?.priority || "Unclassified"
    })));

    console.log("\nCATEGORY CLASS PERFORMANCE");

    console.table(model.category.perClass);
}

console.log("\n=== PROCESSING LATENCY ===");

console.table(evaluated.map(model => ({
    Model: model.name,
    AverageMs: model.latency.averageMs.toFixed(4),
    MedianMs: model.latency.medianMs.toFixed(4),
    P95Ms: model.latency.p95Ms.toFixed(4)
})));

console.log("\n=== CATEGORY ACCURACY RANKING ===");

console.table(
    [...evaluated]
        .sort((a, b) =>
            b.category.accuracy - a.category.accuracy
        )
        .map(model => ({
            Model: model.name,
            Accuracy: percent(model.category.accuracy),
            MacroF1: percent(model.category.macroF1),
            PriorityAccuracy: percent(model.priority.accuracy)
        }))
);

console.log("\n=== PRIORITY ACCURACY RANKING ===");

console.table(
    [...evaluated]
        .sort((a, b) =>
            b.priority.accuracy - a.priority.accuracy
        )
        .map(model => ({
            Model: model.name,
            Accuracy: percent(model.priority.accuracy),
            MacroF1: percent(model.priority.macroF1),
            MissedHigh: model.missedHigh.length
        }))
);

console.log("\nNLP ABLATION STUDY COMPLETED");
