import test from "node:test";
import assert from "node:assert/strict";

import {
    WeightedNaiveBayes
} from "../../server/ml/classifiers/weighted-naive-bayes.js";

import {
    createTfidfClassifier
} from "../../server/ml/classifiers/tfidf-naive-bayes.js";

const samples = [
    {
        category: "Electrical",
        vector: new Map([[0, 0.8], [1, 0.6]])
    },
    {
        category: "Plumbing",
        vector: new Map([[2, 0.8], [3, 0.6]])
    }
];

function createModel() {
    return new WeightedNaiveBayes().train(
        samples, "category", 4
    );
}

test("Fractional feature weights are accepted", () => {
    const model = createModel();

    assert.equal(model.totalDocuments, 2);
    assert.equal(model.classes.size, 2);
});

test("Weighted category prediction works", () => {
    const result = createModel().predict(
        new Map([[0, 0.9], [1, 0.4]])
    );

    assert.equal(result.label, "Electrical");
});

test("Weighted plumbing prediction works", () => {
    const result = createModel().predict(
        new Map([[2, 0.9], [3, 0.4]])
    );

    assert.equal(result.label, "Plumbing");
});

test("Probabilities sum to one", () => {
    const result = createModel().predict(
        new Map([[0, 0.7], [2, 0.3]])
    );

    const total = result.probabilities.reduce(
        (sum, item) => sum + item.probability, 0
    );

    assert.ok(Math.abs(total - 1) < 1e-10);
});

test("Weighted likelihood calculation is correct", () => {
    const model = createModel();
    const result = model.predict(new Map([[0, 0.5]]));

    const expected =
        Math.sqrt(1.8) / (Math.sqrt(1.8) + 1);

    assert.ok(
        Math.abs(result.probability - expected) < 1e-10
    );
});

test("Empty vectors are rejected", () => {
    assert.throws(() => createModel().predict(new Map()));
});

test("Negative weights are rejected", () => {
    assert.throws(() =>
        createModel().predict(new Map([[0, -1]]))
    );
});

test("Nonfinite weights are rejected", () => {
    assert.throws(() =>
        createModel().predict(new Map([[0, Infinity]]))
    );
});

test("Out-of-range indices are rejected", () => {
    assert.throws(() =>
        createModel().predict(new Map([[10, 1]]))
    );
});

test("Invalid smoothing is rejected", () => {
    assert.throws(() =>
        new WeightedNaiveBayes({ alpha: 0 })
    );
});

test("Untrained model rejects prediction", () => {
    assert.throws(() =>
        new WeightedNaiveBayes().predict(
            new Map([[0, 1]])
        )
    );
});

test("Retraining replaces previous classes", () => {
    const model = createModel();

    model.train([
        {
            category: "Furniture",
            vector: new Map([[0, 1]])
        }
    ], "category", 1);

    assert.equal(model.classes.size, 1);
    assert.equal(model.classes.has("Electrical"), false);
});

test("TF-IDF classifier loads multilingual dataset", () => {
    const model = createTfidfClassifier();
    const info = model.getModelInfo();

    assert.equal(info.trainingSamples, 180);
    assert.equal(info.categoryClasses, 5);
    assert.equal(info.priorityClasses, 3);
});

test("TF-IDF classifier rejects unknown reports", () => {
    const model = createTfidfClassifier();

    assert.throws(() => model.analyze({
        title: "xyzabc qwertyuiop"
    }));
});

test("TF-IDF classifier returns valid labels", () => {
    const model = createTfidfClassifier();

    const result = model.analyze({
        title: "Nagtagas ang gripo sa kasilyas."
    });

    assert.ok([
        "Electrical", "Plumbing", "Furniture",
        "Structural", "Others"
    ].includes(result.category));

    assert.ok([
        "Low", "Medium", "High"
    ].includes(result.priority));

    assert.ok(Number.isFinite(result.categoryScore));
    assert.ok(Number.isFinite(result.priorityScore));
});

test("Raw TF-IDF configuration is supported", () => {
    const model = createTfidfClassifier({
        normalizeVectors: false
    });

    assert.equal(
        model.getModelInfo().normalizeVectors,
        false
    );
});