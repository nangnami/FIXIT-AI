import {
    WeightedNaiveBayes
} from "./weighted-naive-bayes.js";

import {
    TfidfVectorizer
} from "../features/tfidf.js";

import {
    preprocessText,
    preprocessDataset
} from "../preprocessing/text-preprocessor.js";

import {
    multilingualTrainingData,
    datasetVersion
} from "../../data/multilingual/index.js";

export function createTfidfClassifier(options = {}) {
    const config = Object.freeze({
        normalizeVocabulary: true,
        removeStopWords: true,
        includeBigrams: true,
        normalizeVectors: true,
        alpha: 1,
        ...options
    });

    const processed = preprocessDataset(
        multilingualTrainingData,
        config
    );

    const vectorizer = new TfidfVectorizer();

    const vectors = vectorizer.fitTransform(
        processed.map(sample => sample.tokens),
        { normalize: config.normalizeVectors }
    );

    const weightedSamples = processed.map(
        (sample, index) => ({
            ...sample,
            vector: vectors[index]
        })
    );

    const vocabularySize =
        vectorizer.getInfo().vocabularySize;

    const categoryModel = new WeightedNaiveBayes({
        alpha: config.alpha
    }).train(
        weightedSamples,
        "category",
        vocabularySize
    );

    const priorityModel = new WeightedNaiveBayes({
        alpha: config.alpha
    }).train(
        weightedSamples,
        "priority",
        vocabularySize
    );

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
                vectorizer.vocabulary.has(token)
            )
        );

        if (recognizedWords.size < 2) {
            throw new Error(
                "Insufficient recognized vocabulary. Manual review required."
            );
        }

        const vector = vectorizer.transform(
            features,
            { normalize: config.normalizeVectors }
        );

        const category = categoryModel.predict(vector);
        const priority = priorityModel.predict(vector);

        return {
            category: category.label,
            priority: priority.label,
            categoryScore: category.probability,
            priorityScore: priority.probability,
            recognizedWords: recognizedWords.size,
            recognizedFeatures: vector.size,
            provider: "tfidf-weighted-naive-bayes",
            datasetVersion
        };
    }

    function getModelInfo() {
        return {
            datasetVersion,
            trainingSamples: processed.length,
            vocabularySize,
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