import { performance } from "node:perf_hooks";

import {
    evaluationData
} from "../tests/fixtures/maintenance-evaluation.js";

import {
    analyzeWithML
} from "../server/services/ml-ai.js";

import {
    AI_CATEGORIES,
    AI_PRIORITIES
} from "../server/services/ai-contract.js";

import {
    calculateMetrics,
    calculateLatency
} from "../server/ml/evaluation/metrics.js";

const percent = value => `${(value * 100).toFixed(2)}%`;

const results = [];

for (const sample of evaluationData) {
    const started = performance.now();

    let predicted = null;
    let error = null;

    try {
        const result = analyzeWithML({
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

function printMetrics(title, metrics) {
    console.log(`\n=== ${title} ===`);

    console.table([{
        Samples: metrics.total,
        Classified: metrics.covered,
        Correct: metrics.correct,
        Unclassified: metrics.unclassified,
        Accuracy: percent(metrics.accuracy),
        Coverage: percent(metrics.coverage),
        Precision: percent(metrics.macroPrecision),
        Recall: percent(metrics.macroRecall),
        F1: percent(metrics.macroF1)
    }]);

    console.log("\nPer-class performance:");

    console.table(metrics.perClass.map(row => ({
        Class: row.label,
        Support: row.support,
        TP: row.tp,
        FP: row.fp,
        FN: row.fn,
        Precision: percent(row.precision),
        Recall: percent(row.recall),
        F1: percent(row.f1)
    })));

    console.log("\nConfusion matrix:");
    console.table(metrics.confusionMatrix);
}

console.log("\n========================================");
console.log("FIXIT AI - MODEL EVALUATION");
console.log("Model: Current Naive Bayes implementation");
console.log("Dataset: 45 synthetic benchmark reports");
console.log("========================================");

const category = calculateMetrics(
    results, "category", AI_CATEGORIES
);

const priority = calculateMetrics(
    results, "priority", AI_PRIORITIES
);

printMetrics("CATEGORY CLASSIFICATION", category);
printMetrics("PRIORITY CLASSIFICATION", priority);

console.log("\n=== LANGUAGE PERFORMANCE ===");

console.table(
    ["en", "ceb", "mixed"].map(language => {
        const subset = results.filter(
            row => row.language === language
        );

        const cat = calculateMetrics(
            subset, "category", AI_CATEGORIES
        );

        const pri = calculateMetrics(
            subset, "priority", AI_PRIORITIES
        );

        return {
            Language: language,
            Samples: subset.length,
            Coverage: percent(cat.coverage),
            CategoryAccuracy: percent(cat.accuracy),
            CategoryF1: percent(cat.macroF1),
            PriorityAccuracy: percent(pri.accuracy),
            PriorityF1: percent(pri.macroF1)
        };
    })
);

console.log("\n=== PROCESSING LATENCY ===");
console.table([calculateLatency(results)]);

console.log("\n=== INCORRECT OR UNCLASSIFIED REPORTS ===");

console.table(
    results.filter(row =>
        row.expected.category !== row.predicted?.category ||
        row.expected.priority !== row.predicted?.priority
    ).map(row => ({
        ID: row.id,
        Language: row.language,
        ExpectedCategory: row.expected.category,
        PredictedCategory:
            row.predicted?.category || "Unclassified",
        ExpectedPriority: row.expected.priority,
        PredictedPriority:
            row.predicted?.priority || "Unclassified"
    }))
);

console.log("\n=== UNCLASSIFIED REPORTS ===");

console.table(
    results.filter(row => !row.predicted).map(row => ({
        ID: row.id,
        Language: row.language,
        Reason: row.error
    }))
);

console.log("\nEVALUATION COMPLETED");
