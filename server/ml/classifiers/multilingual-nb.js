import {
    NaiveBayes,
    tokenize
} from "../../services/naive-bayes.js";

import {
    multilingualTrainingData,
    datasetVersion
} from "../../data/multilingual/index.js";

const categoryModel = new NaiveBayes().train(
    multilingualTrainingData,
    "category"
);

const priorityModel = new NaiveBayes().train(
    multilingualTrainingData,
    "priority"
);

export function analyzeMultilingual(report) {
    const title = String(report.title || "").trim();
    const description = String(report.description || "").trim();

    const text = `${title} ${description}`.trim();

    const recognizedWords = new Set(
        tokenize(text).filter(word =>
            categoryModel.vocabulary.has(word)
        )
    );

    if (recognizedWords.size < 2) {
        throw new Error(
            "Insufficient recognized vocabulary. Manual review required."
        );
    }

    const category = categoryModel.predict(text);
    const priority = priorityModel.predict(text);

    return {
        category: category.label,
        priority: priority.label,
        categoryScore: category.probability,
        priorityScore: priority.probability,
        provider: "multilingual-naive-bayes",
        datasetVersion,
        recognizedWords: recognizedWords.size
    };
}

export function getMultilingualModelInfo() {
    return {
        datasetVersion,
        trainingSamples: multilingualTrainingData.length,
        vocabularySize: categoryModel.vocabulary.size,
        categoryClasses: categoryModel.classes.size,
        priorityClasses: priorityModel.classes.size
    };
}
