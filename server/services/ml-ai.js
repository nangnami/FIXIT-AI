import { trainingData } from "../data/maintenance-training.js";
import { NaiveBayes, tokenize } from "./naive-bayes.js";
import { validateAIResult } from "./ai-contract.js";

const categoryModel = new NaiveBayes()
    .train(trainingData, "category");

const priorityModel = new NaiveBayes()
    .train(trainingData, "priority");

export function analyzeWithML(report) {
    const title = String(report.title || "").trim();
    const description = String(report.description || "").trim();

    const text = `${title} ${description}`;

    const recognizedWords = tokenize(text).filter(
        word => categoryModel.vocabulary.has(word)
    );

    if (new Set(recognizedWords).size < 2) {
        throw new Error(
            "Insufficient recognized vocabulary. Manual review required."
        );
    }

    const category = categoryModel.predict(text);
    const priority = priorityModel.predict(text);

    const categoryScore =
        (category.probability * 100).toFixed(1);

    const priorityScore =
        (priority.probability * 100).toFixed(1);

    const reason = [
        "[NAIVE BAYES ML]",
        `Predicted category: ${category.label}.`,
        `Predicted priority: ${priority.label}.`,
        `Category model score: ${categoryScore}%.`,
        `Priority model score: ${priorityScore}%.`,
        "Based on learned word probabilities from labeled training samples.",
        "Experimental recommendation only. Maintenance staff must verify the actual condition and urgency."
    ].join(" ");

    return validateAIResult({
        category: category.label,
        priority: priority.label,
        reason,
        provider: "naive-bayes"
    });
}
