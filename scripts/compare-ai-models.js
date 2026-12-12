import { performance } from "node:perf_hooks";

import {
    evaluationData
} from "../tests/fixtures/maintenance-evaluation.js";

import {
    analyzeWithML
} from "../server/services/ml-ai.js";

import {
    analyzeMultilingual,
    getMultilingualModelInfo
} from "../server/ml/classifiers/multilingual-nb.js";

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

const models = [
    {
        name: "V1 - Original Naive Bayes",
        samples: 60,
        analyze: analyzeWithML
    },
    {
        name: "V2 - Multilingual Naive Bayes",
        samples: getMultilingualModelInfo().trainingSamples,
        analyze: analyzeMultilingual
    }
];

function evaluateModel(model) {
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

    return {
        name: model.name,
        samples: model.samples,
        results,
        category: calculateMetrics(
            results, "category", AI_CATEGORIES
        ),
        priority: calculateMetrics(
            results, "priority", AI_PRIORITIES
        ),
        latency: calculateLatency(results)
    };
}

const [baseline, improved] = models.map(evaluateModel);

console.log("\n========================================");
console.log("FIXIT AI - MULTILINGUAL MODEL COMPARISON");
console.log("Development benchmark: 45 synthetic reports");
console.log("========================================");

console.log("\n=== MULTILINGUAL MODEL INFORMATION ===");

console.table([getMultilingualModelInfo()]);

const metrics = [
    ["Category Accuracy", baseline.category.accuracy, improved.category.accuracy],
    ["Category Precision", baseline.category.macroPrecision, improved.category.macroPrecision],
    ["Category Recall", baseline.category.macroRecall, improved.category.macroRecall],
    ["Category F1", baseline.category.macroF1, improved.category.macroF1],
    ["Priority Accuracy", baseline.priority.accuracy, improved.priority.accuracy],
    ["Priority Precision", baseline.priority.macroPrecision, improved.priority.macroPrecision],
    ["Priority Recall", baseline.priority.macroRecall, improved.priority.macroRecall],
    ["Priority F1", baseline.priority.macroF1, improved.priority.macroF1],
    ["Coverage", baseline.category.coverage, improved.category.coverage],
    ["High Priority Recall",
        baseline.priority.perClass.find(x => x.label === "High").recall,
        improved.priority.perClass.find(x => x.label === "High").recall]
];

console.log("\n=== OVERALL MODEL COMPARISON ===");

console.table(metrics.map(([metric, before, after]) => ({
    Metric: metric,
    V1: percent(before),
    V2: percent(after),
    ChangePP: ((after - before) * 100).toFixed(2)
})));

console.log("\n=== CORRECT PREDICTION COUNTS ===");

console.table([baseline, improved].map(model => ({
    Model: model.name,
    TrainingSamples: model.samples,
    Evaluated: model.category.total,
    Classified: model.category.covered,
    CategoryCorrect: model.category.correct,
    PriorityCorrect: model.priority.correct,
    Unclassified: model.category.unclassified
})));

console.log("\n=== LANGUAGE PERFORMANCE ===");

const languageResults = [];

for (const language of ["en", "ceb", "mixed"]) {
    for (const model of [baseline, improved]) {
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
            Language: language,
            Model: model.name,
            Samples: subset.length,
            CategoryAccuracy: percent(category.accuracy),
            CategoryF1: percent(category.macroF1),
            PriorityAccuracy: percent(priority.accuracy),
            PriorityF1: percent(priority.macroF1),
            Coverage: percent(category.coverage)
        });
    }
}

console.table(languageResults);

console.log("\n=== CATEGORY CONFUSION MATRIX - V2 ===");
console.table(improved.category.confusionMatrix);

console.log("\n=== PRIORITY CONFUSION MATRIX - V2 ===");
console.table(improved.priority.confusionMatrix);

console.log("\n=== REMAINING V2 ERRORS ===");

console.table(
    improved.results.filter(row =>
        row.expected.category !== row.predicted?.category ||
        row.expected.priority !== row.predicted?.priority
    ).map(row => ({
        ID: row.id,
        Language: row.language,
        ExpectedCategory: row.expected.category,
        PredictedCategory: row.predicted?.category || "Unclassified",
        ExpectedPriority: row.expected.priority,
        PredictedPriority: row.predicted?.priority || "Unclassified"
    }))
);

console.log("\n=== MISSED HIGH PRIORITY REPORTS - V2 ===");

console.table(
    improved.results.filter(row =>
        row.expected.priority === "High" &&
        row.predicted?.priority !== "High"
    ).map(row => ({
        ID: row.id,
        Language: row.language,
        Predicted: row.predicted?.priority || "Unclassified",
        Text: row.text
    }))
);

console.log("\n=== PROCESSING LATENCY ===");

console.table([baseline, improved].map(model => ({
    Model: model.name,
    AverageMs: model.latency.averageMs.toFixed(4),
    MedianMs: model.latency.medianMs.toFixed(4),
    P95Ms: model.latency.p95Ms.toFixed(4)
})));

console.log("\nMODEL COMPARISON COMPLETED");
