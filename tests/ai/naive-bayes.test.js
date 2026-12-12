import test from "node:test";
import assert from "node:assert/strict";

import {
    NaiveBayes,
    tokenize
} from "../../server/services/naive-bayes.js";

import {
    trainingData
} from "../../server/data/maintenance-training.js";

const samples = [
    { text: "water faucet sink", category: "Plumbing" },
    { text: "water pipe leak", category: "Plumbing" },
    { text: "chair desk table", category: "Furniture" },
    { text: "chair cabinet broken", category: "Furniture" }
];

const createModel = () =>
    new NaiveBayes().train(samples, "category");

test("Tokenizer handles capitalization and punctuation", () => {
    assert.deepEqual(
        tokenize("BROKEN Fan, Classroom 203!"),
        ["broken", "fan", "classroom", "203"]
    );
});

test("Tokenizer supports Unicode text", () => {
    assert.deepEqual(
        tokenize("GUBA ang Lingkuranan"),
        ["guba", "ang", "lingkuranan"]
    );
});

test("Model learns all training samples", () => {
    const model = createModel();

    assert.equal(model.totalDocuments, 4);
    assert.equal(model.classes.size, 2);
});

test("Model recognizes plumbing vocabulary", () => {
    const model = createModel();

    assert.equal(
        model.predict("water faucet").label,
        "Plumbing"
    );
});

test("Model recognizes furniture vocabulary", () => {
    const model = createModel();

    assert.equal(
        model.predict("chair table").label,
        "Furniture"
    );
});

test("Prediction probabilities sum to one", () => {
    const result = createModel().predict("water chair");

    const total = result.probabilities.reduce(
        (sum, item) => sum + item.probability,
        0
    );

    assert.ok(Math.abs(total - 1) < 1e-10);
});

test("Unknown vocabulary is rejected", () => {
    assert.throws(
        () => createModel().predict("xyzabc qwerty"),
        /No recognized training vocabulary/
    );
});

test("Untrained model cannot predict", () => {
    assert.throws(
        () => new NaiveBayes().predict("chair"),
        /Model has not been trained/
    );
});

test("Empty training dataset is rejected", () => {
    assert.throws(
        () => new NaiveBayes().train([], "category"),
        /Empty training dataset/
    );
});

test("Retraining resets previous model state", () => {
    const model = createModel();

    model.train([
        { text: "light socket", category: "Electrical" }
    ], "category");

    assert.equal(model.totalDocuments, 1);
    assert.equal(model.classes.size, 1);
    assert.equal(model.vocabulary.has("chair"), false);
});

test("Production training data contains valid labels", () => {
    const categories = [
        "Electrical",
        "Plumbing",
        "Furniture",
        "Structural",
        "Others"
    ];

    const priorities = ["Low", "Medium", "High"];

    assert.ok(trainingData.length >= 60);

    for (const sample of trainingData) {
        assert.ok(sample.text.trim());
        assert.ok(categories.includes(sample.category));
        assert.ok(priorities.includes(sample.priority));
    }
});
