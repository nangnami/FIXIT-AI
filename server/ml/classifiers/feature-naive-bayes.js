export class FeatureNaiveBayes {
    constructor({ alpha = 1 } = {}) {
        if (!Number.isFinite(alpha) || alpha <= 0) {
            throw new Error("Alpha must be positive.");
        }

        this.alpha = alpha;
        this.classes = new Map();
        this.vocabulary = new Set();
        this.totalDocuments = 0;
    }

    train(samples, labelKey) {
        this.classes.clear();
        this.vocabulary.clear();
        this.totalDocuments = 0;

        for (const sample of samples) {
            const label = sample[labelKey];
            const tokens = sample.tokens;

            if (
                !label ||
                !Array.isArray(tokens) ||
                !tokens.length ||
                tokens.some(token =>
                    typeof token !== "string" || !token.trim()
                )
            ) {
                throw new Error("Invalid training sample.");
            }

            if (!this.classes.has(label)) {
                this.classes.set(label, {
                    documents: 0,
                    totalFeatures: 0,
                    featureCounts: new Map()
                });
            }

            const data = this.classes.get(label);

            data.documents++;
            this.totalDocuments++;

            for (const token of tokens) {
                this.vocabulary.add(token);

                data.featureCounts.set(
                    token,
                    (data.featureCounts.get(token) || 0) + 1
                );

                data.totalFeatures++;
            }
        }

        if (!this.totalDocuments) {
            throw new Error("Empty training dataset.");
        }

        return this;
    }

    predict(features) {
        if (!this.totalDocuments) {
            throw new Error("Model has not been trained.");
        }

        if (!Array.isArray(features)) {
            throw new Error("Features must be an array.");
        }

        const recognized = features.filter(
            token => this.vocabulary.has(token)
        );

        if (!recognized.length) {
            throw new Error("No recognized training vocabulary.");
        }

        const scores = [];

        for (const [label, data] of this.classes) {
            let score = Math.log(
                data.documents / this.totalDocuments
            );

            const denominator =
                data.totalFeatures +
                this.alpha * this.vocabulary.size;

            for (const token of recognized) {
                const count =
                    data.featureCounts.get(token) || 0;

                score += Math.log(
                    (count + this.alpha) / denominator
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
            recognizedFeatures: new Set(recognized).size
        };
    }
}
