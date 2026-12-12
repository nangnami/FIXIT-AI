export class WeightedNaiveBayes {
    constructor({ alpha = 1 } = {}) {
        if (!Number.isFinite(alpha) || alpha <= 0) {
            throw new Error("Alpha must be positive.");
        }

        this.alpha = alpha;
        this.classes = new Map();
        this.vocabularySize = 0;
        this.totalDocuments = 0;
    }

    validateVector(vector, vocabularySize) {
        if (!(vector instanceof Map)) {
            throw new Error("Vector must be a Map.");
        }

        for (const [index, weight] of vector) {
            if (
                !Number.isInteger(index) ||
                index < 0 ||
                index >= vocabularySize ||
                !Number.isFinite(weight) ||
                weight <= 0
            ) {
                throw new Error("Invalid weighted feature.");
            }
        }
    }

    train(samples, labelKey, vocabularySize) {
        if (!Array.isArray(samples) || !samples.length) {
            throw new Error("Empty training dataset.");
        }

        if (
            !Number.isInteger(vocabularySize) ||
            vocabularySize <= 0
        ) {
            throw new Error("Invalid vocabulary size.");
        }

        const classes = new Map();

        for (const sample of samples) {
            const label = sample[labelKey];
            const vector = sample.vector;

            this.validateVector(vector, vocabularySize);

            if (
                typeof label !== "string" ||
                !label.trim() ||
                !vector.size
            ) {
                throw new Error("Invalid training sample.");
            }

            if (!classes.has(label)) {
                classes.set(label, {
                    documents: 0,
                    totalWeight: 0,
                    featureWeights: new Map()
                });
            }

            const data = classes.get(label);
            data.documents++;

            for (const [index, weight] of vector) {
                data.featureWeights.set(
                    index,
                    (data.featureWeights.get(index) || 0) + weight
                );

                data.totalWeight += weight;
            }
        }

        this.classes = classes;
        this.vocabularySize = vocabularySize;
        this.totalDocuments = samples.length;

        return this;
    }

    predict(vector) {
        if (!this.totalDocuments) {
            throw new Error("Model has not been trained.");
        }

        this.validateVector(vector, this.vocabularySize);

        if (!vector.size) {
            throw new Error(
                "No recognized features. Manual review required."
            );
        }

        const scores = [];

        for (const [label, data] of this.classes) {
            let score = Math.log(
                data.documents / this.totalDocuments
            );

            const denominator =
                data.totalWeight +
                this.alpha * this.vocabularySize;

            for (const [index, weight] of vector) {
                const learnedWeight =
                    data.featureWeights.get(index) || 0;

                score += weight * Math.log(
                    (learnedWeight + this.alpha) /
                    denominator
                );
            }

            scores.push({ label, score });
        }

        const maxScore = Math.max(
            ...scores.map(item => item.score)
        );

        const total = scores.reduce(
            (sum, item) =>
                sum + Math.exp(item.score - maxScore),
            0
        );

        const probabilities = scores.map(item => ({
            label: item.label,
            probability:
                Math.exp(item.score - maxScore) / total
        }));

        probabilities.sort(
            (a, b) => b.probability - a.probability
        );

        return {
            label: probabilities[0].label,
            probability: probabilities[0].probability,
            probabilities,
            recognizedFeatures: vector.size
        };
    }
}