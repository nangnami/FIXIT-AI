export class ComplementNaiveBayes {
    constructor({
        alpha = 1,
        normalizeWeights = false
    } = {}) {
        if (!Number.isFinite(alpha) || alpha <= 0) {
            throw new Error("Alpha must be positive.");
        }

        this.alpha = alpha;
        this.normalizeWeights = normalizeWeights;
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
        const globalWeights = new Float64Array(vocabularySize);

        let globalTotal = 0;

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
                    featureWeights: new Float64Array(
                        vocabularySize
                    )
                });
            }

            const data = classes.get(label);
            data.documents++;

            for (const [index, weight] of vector) {
                data.featureWeights[index] += weight;
                data.totalWeight += weight;

                globalWeights[index] += weight;
                globalTotal += weight;
            }
        }

        if (classes.size < 2) {
            throw new Error(
                "Complement Naive Bayes requires at least two classes."
            );
        }

        for (const data of classes.values()) {
            const complementTotal = Math.max(
                0,
                globalTotal - data.totalWeight
            );

            const denominator =
                complementTotal +
                this.alpha * vocabularySize;

            const weights = new Float64Array(
                vocabularySize
            );

            for (let index = 0; index < vocabularySize; index++) {
                const complementWeight = Math.max(
                    0,
                    globalWeights[index] -
                    data.featureWeights[index]
                );

                weights[index] = -Math.log(
                    (complementWeight + this.alpha) /
                    denominator
                );
            }

            if (this.normalizeWeights) {
                const magnitude = weights.reduce(
                    (sum, weight) => sum + Math.abs(weight),
                    0
                );

                if (magnitude > 0) {
                    for (
                        let index = 0;
                        index < weights.length;
                        index++
                    ) {
                        weights[index] /= magnitude;
                    }
                }
            }

            data.complementWeights = weights;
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

        this.validateVector(
            vector,
            this.vocabularySize
        );

        if (!vector.size) {
            throw new Error(
                "No recognized features. Manual review required."
            );
        }

        const scores = [];

        for (const [label, data] of this.classes) {
            let score = 0;

            for (const [index, weight] of vector) {
                score +=
                    weight *
                    data.complementWeights[index];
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