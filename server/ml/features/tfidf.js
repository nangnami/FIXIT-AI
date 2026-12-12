export class TfidfVectorizer {
    constructor() {
        this.vocabulary = new Map();
        this.idf = new Map();
        this.documentCount = 0;
    }

    validateFeatures(features) {
        if (
            !Array.isArray(features) ||
            features.some(feature =>
                typeof feature !== "string" ||
                !feature.trim()
            )
        ) {
            throw new Error("Invalid feature array.");
        }
    }

    fit(documents) {
        if (!Array.isArray(documents) || !documents.length) {
            throw new Error("Empty training corpus.");
        }

        const frequencies = new Map();

        for (const features of documents) {
            this.validateFeatures(features);

            for (const feature of new Set(features)) {
                frequencies.set(
                    feature,
                    (frequencies.get(feature) || 0) + 1
                );
            }
        }

        if (!frequencies.size) {
            throw new Error("Training corpus has no features.");
        }

        this.vocabulary.clear();
        this.idf.clear();
        this.documentCount = documents.length;

        for (const [feature, frequency] of frequencies) {
            this.vocabulary.set(
                feature,
                this.vocabulary.size
            );

            this.idf.set(
                feature,
                Math.log(
                    (1 + this.documentCount) /
                    (1 + frequency)
                ) + 1
            );
        }

        return this;
    }

    transform(features, { normalize = true } = {}) {
        if (!this.documentCount) {
            throw new Error("Vectorizer has not been fitted.");
        }

        this.validateFeatures(features);

        const counts = new Map();

        for (const feature of features) {
            if (!this.vocabulary.has(feature)) continue;

            counts.set(
                feature,
                (counts.get(feature) || 0) + 1
            );
        }

        const vector = new Map();

        for (const [feature, count] of counts) {
            vector.set(
                this.vocabulary.get(feature),
                count * this.idf.get(feature)
            );
        }

        if (normalize) {
            const magnitude = Math.sqrt(
                [...vector.values()].reduce(
                    (sum, value) => sum + value ** 2,
                    0
                )
            );

            if (magnitude > 0) {
                for (const [index, value] of vector) {
                    vector.set(index, value / magnitude);
                }
            }
        }

        return vector;
    }

    fitTransform(documents, options = {}) {
        this.fit(documents);

        return documents.map(features =>
            this.transform(features, options)
        );
    }

    getFeatureWeight(feature) {
        return this.idf.get(feature) ?? 0;
    }

    getFeatureNames() {
        return [...this.vocabulary.keys()];
    }

    getInfo() {
        return {
            documentCount: this.documentCount,
            vocabularySize: this.vocabulary.size
        };
    }
}