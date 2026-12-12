import {
    FeatureNaiveBayes
} from "./feature-naive-bayes.js";

import {
    preprocessText,
    preprocessDataset
} from "../preprocessing/text-preprocessor.js";

import {
    multilingualTrainingData,
    datasetVersion
} from "../../data/multilingual/index.js";

export function createNLPClassifier(options = {}) {
    const config = Object.freeze({
        normalizeVocabulary: true,
        removeStopWords: true,
        includeBigrams: false,
        alpha: 1,
        ...options
    });

    const processed = preprocessDataset(
        multilingualTrainingData,
        config
    );

    const categoryModel = new FeatureNaiveBayes({
        alpha: config.alpha
    }).train(processed, "category");

    const priorityModel = new FeatureNaiveBayes({
        alpha: config.alpha
    }).train(processed, "priority");

    function analyze(report) {
        const title = String(report.title || "").trim();

        const description = String(
            report.description || ""
        ).trim();

        const text = `${title} ${description}`.trim();

        const features = preprocessText(text, config);

        const unigrams = preprocessText(text, {
            ...config,
            includeBigrams: false
        });

        const recognizedWords = new Set(
            unigrams.filter(token =>
                categoryModel.vocabulary.has(token)
            )
        );

        if (recognizedWords.size < 2) {
            throw new Error(
                "Insufficient recognized vocabulary. Manual review required."
            );
        }

        const category = categoryModel.predict(features);
        const priority = priorityModel.predict(features);

        return {
            category: category.label,
            priority: priority.label,
            categoryScore: category.probability,
            priorityScore: priority.probability,
            recognizedWords: recognizedWords.size,
            recognizedFeatures: category.recognizedFeatures,
            provider: "nlp-naive-bayes",
            datasetVersion
        };
    }

    function getModelInfo() {
        return {
            datasetVersion,
            trainingSamples: processed.length,
            vocabularySize: categoryModel.vocabulary.size,
            categoryClasses: categoryModel.classes.size,
            priorityClasses: priorityModel.classes.size,
            ...config
        };
    }

    return {
        analyze,
        getModelInfo
    };
}
