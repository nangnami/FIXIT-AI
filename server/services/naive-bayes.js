export function tokenize(text) {
    return String(text || "")
        .toLowerCase()
        .normalize("NFKC")
        .match(/[\p{L}\p{N}]+/gu) || [];
}

export class NaiveBayes {
    constructor() {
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
            const tokens = tokenize(sample.text);

            if (!label || !tokens.length) {
                throw new Error("Invalid training sample.");
            }

            if (!this.classes.has(label)) {
                this.classes.set(label, {
                    documents: 0,
                    totalWords: 0,
                    wordCounts: new Map()
                });
            }

            const data = this.classes.get(label);

            data.documents++;
            this.totalDocuments++;

            for (const token of tokens) {
                this.vocabulary.add(token);

                data.wordCounts.set(
                    token,
                    (data.wordCounts.get(token) || 0) + 1
                );

                data.totalWords++;
            }
        }

        if (!this.totalDocuments) {
            throw new Error("Empty training dataset.");
        }

        return this;
    }

    predict(text) {
        if (!this.totalDocuments) {
            throw new Error("Model has not been trained.");
        }

        const tokens = tokenize(text).filter(
            token => this.vocabulary.has(token)
        );

        if (!tokens.length) {
            throw new Error("No recognized training vocabulary.");
        }

        const scores = [];

        for (const [label, data] of this.classes) {
            let score = Math.log(
                data.documents / this.totalDocuments
            );

            for (const token of tokens) {
                const count = data.wordCounts.get(token) || 0;

                score += Math.log(
                    (count + 1) /
                    (data.totalWords + this.vocabulary.size)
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
            probabilities
        };
    }
}
