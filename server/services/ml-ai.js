import { createCNBClassifier } from "../ml/classifiers/tfidf-complement-nb.js";
import { validateAIResult } from "./ai-contract.js";

const classifier = createCNBClassifier({
    "normalizeVocabulary": true,
    "removeStopWords": true,
    "includeBigrams": false,
    "normalizeVectors": false,
    "normalizeWeights": false,
    "alpha": 1
});

export function analyzeWithML(report) {
    const result = classifier.analyze(report);

    const reason = [
        "[MULTILINGUAL COMPLEMENT NAIVE BAYES]",
        "Predicted category: " + result.category + ".",
        "Predicted priority: " + result.priority + ".",
        "Category model score: " +
            (result.categoryScore * 100).toFixed(1) + "%.",
        "Priority model score: " +
            (result.priorityScore * 100).toFixed(1) + "%.",
        "Uses multilingual text preprocessing and TF-IDF features.",
        "Experimental recommendation only. Maintenance staff must verify the actual condition and urgency."
    ].join(" ");

    return validateAIResult({
        category: result.category,
        priority: result.priority,
        reason,
        provider: "naive-bayes"
    });
}
