import test from "node:test";
import assert from "node:assert/strict";

import {
    FeatureNaiveBayes
} from "../../server/ml/classifiers/feature-naive-bayes.js";

import {
    createNLPClassifier
} from "../../server/ml/classifiers/nlp-naive-bayes.js";

const samples = [
    {
        tokens: ["electric", "fan", "electric_fan"],
        category: "Electrical"
    },
    {
        tokens: ["water", "pipe", "water_pipe"],
        category: "Plumbing"
    },
    {
        tokens: ["broken", "chair", "broken_chair"],
        category: "Furniture"
    }
];

function createModel() {
    return new FeatureNaiveBayes().train(
        samples,
        "category"
    );
}

test("Feature arrays are accepted", () => {
    const model = createModel();

    assert.equal(model.totalDocuments, 3);
    assert.equal(model.classes.size, 3);
});

test("Bigram features remain intact", () => {
    const model = createModel();

    assert.equal(
        model.vocabulary.has("electric_fan"),
        true
    );

    assert.equal(model.vocabulary.size, 9);
});

test("Bigram-only prediction works", () => {
    const result = createModel().predict([
        "electric_fan"
    ]);

    assert.equal(result.label, "Electrical");
});

test("Category prediction works", () => {
    const result = createModel().predict([
        "water", "pipe", "water_pipe"
    ]);

    assert.equal(result.label, "Plumbing");
});

test("Prediction probabilities sum to one", () => {
    const result = createModel().predict(["chair"]);

    const total = result.probabilities.reduce(
        (sum, item) => sum + item.probability,
        0
    );

    assert.ok(Math.abs(total - 1) < 1e-10);
});

test("Unknown features are rejected", () => {
    assert.throws(
        () => createModel().predict(["xyzabc"]),
        /No recognized/
    );
});

test("Empty feature arrays are rejected", () => {
    assert.throws(
        () => createModel().predict([]),
        /No recognized/
    );
});

test("Invalid feature input is rejected", () => {
    assert.throws(
        () => createModel().predict("electric fan"),
        /array/
    );
});

test("Invalid smoothing values are rejected", () => {
    assert.throws(() =>
        new FeatureNaiveBayes({ alpha: 0 })
    );

    assert.throws(() =>
        new FeatureNaiveBayes({ alpha: -1 })
    );
});

test("Configurable smoothing works", () => {
    const model = new FeatureNaiveBayes({
        alpha: 0.5
    }).train(samples, "category");

    assert.equal(
        model.predict(["water_pipe"]).label,
        "Plumbing"
    );
});

test("Retraining clears previous vocabulary", () => {
    const model = createModel();

    model.train([{
        tokens: ["roof"],
        category: "Structural"
    }], "category");

    assert.equal(model.vocabulary.has("chair"), false);
    assert.equal(model.vocabulary.has("roof"), true);
    assert.equal(model.totalDocuments, 1);
});

test("NLP classifier loads all training samples", () => {
    const model = createNLPClassifier();

    assert.equal(
        model.getModelInfo().trainingSamples,
        180
    );
});

test("Bigram configuration expands vocabulary", () => {
    const unigram = createNLPClassifier();

    const bigram = createNLPClassifier({
        includeBigrams: true
    });

    assert.ok(
        bigram.getModelInfo().vocabularySize >
        unigram.getModelInfo().vocabularySize
    );
});

test("NLP classifier rejects unknown reports", () => {
    const model = createNLPClassifier();

    assert.throws(
        () => model.analyze({
            title: "xyzabc",
            description: "qwertyuiop"
        }),
        /Insufficient recognized vocabulary/
    );
});

test("NLP classifier returns valid labels", () => {
    const model = createNLPClassifier({
        includeBigrams: true
    });

    const result = model.analyze({
        title: "Guba ang bentilador",
        description: "Dili na working ang fan."
    });

    assert.ok([
        "Electrical",
        "Plumbing",
        "Furniture",
        "Structural",
        "Others"
    ].includes(result.category));

    assert.ok([
        "Low",
        "Medium",
        "High"
    ].includes(result.priority));

    assert.ok(result.recognizedWords >= 2);
});
