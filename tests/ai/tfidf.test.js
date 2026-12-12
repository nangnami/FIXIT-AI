import test from "node:test";
import assert from "node:assert/strict";

import {
    TfidfVectorizer
} from "../../server/ml/features/tfidf.js";

const corpus = [
    ["classroom", "fan", "broken"],
    ["classroom", "chair", "broken"],
    ["classroom", "faucet", "leak"]
];

function createVectorizer() {
    return new TfidfVectorizer().fit(corpus);
}

test("Vectorizer learns training vocabulary", () => {
    const model = createVectorizer();

    assert.equal(model.getInfo().documentCount, 3);
    assert.equal(model.getInfo().vocabularySize, 6);
});

test("Common words receive lower IDF weights", () => {
    const model = createVectorizer();

    assert.ok(
        model.getFeatureWeight("classroom") <
        model.getFeatureWeight("faucet")
    );
});

test("Smoothed IDF formula is correct", () => {
    const model = createVectorizer();
    const expected = Math.log(4 / 2) + 1;

    assert.ok(
        Math.abs(
            model.getFeatureWeight("faucet") - expected
        ) < 1e-10
    );
});

test("Repeated features increase raw TF-IDF weight", () => {
    const model = createVectorizer();

    const single = model.transform(
        ["fan"],
        { normalize: false }
    );

    const repeated = model.transform(
        ["fan", "fan"],
        { normalize: false }
    );

    const index = model.vocabulary.get("fan");

    assert.equal(
        repeated.get(index),
        single.get(index) * 2
    );
});

test("L2 normalization produces unit magnitude", () => {
    const model = createVectorizer();

    const vector = model.transform(
        ["classroom", "fan", "broken"]
    );

    const magnitude = Math.sqrt(
        [...vector.values()].reduce(
            (sum, value) => sum + value ** 2,
            0
        )
    );

    assert.ok(Math.abs(magnitude - 1) < 1e-10);
});

test("Unknown features do not modify vocabulary or IDF", () => {
    const model = createVectorizer();

    const before = model.getInfo().vocabularySize;
    const previousIDF = [...model.idf];

    const vector = model.transform(
        ["unknown_feature"]
    );

    assert.equal(vector.size, 0);
    assert.equal(model.getInfo().vocabularySize, before);
    assert.deepEqual([...model.idf], previousIDF);
});

test("Empty input produces an empty vector", () => {
    assert.equal(createVectorizer().transform([]).size, 0);
});

test("Unfitted vectorizer rejects transformation", () => {
    const model = new TfidfVectorizer();

    assert.throws(() => model.transform(["fan"]));
});

test("Empty training corpus is rejected", () => {
    const model = new TfidfVectorizer();

    assert.throws(() => model.fit([]));
    assert.throws(() => model.fit([[]]));
});

test("Invalid feature arrays are rejected", () => {
    const model = createVectorizer();

    assert.throws(() => model.transform("fan"));
    assert.throws(() => model.transform([123]));
});

test("Bigram features remain intact", () => {
    const model = new TfidfVectorizer().fit([
        ["electric", "fan", "electric_fan"],
        ["water", "pipe", "water_pipe"]
    ]);

    assert.ok(model.vocabulary.has("electric_fan"));
    assert.ok(model.vocabulary.has("water_pipe"));
});

test("Refitting resets previous vocabulary", () => {
    const model = createVectorizer();

    model.fit([["window", "glass"]]);

    assert.equal(model.getInfo().vocabularySize, 2);
    assert.equal(model.vocabulary.has("fan"), false);
});

test("Fit transform returns one vector per document", () => {
    const model = new TfidfVectorizer();
    const vectors = model.fitTransform(corpus);

    assert.equal(vectors.length, corpus.length);
    assert.ok(vectors.every(vector => vector instanceof Map));
});

test("Repeated words count once in document frequency", () => {
    const model = new TfidfVectorizer().fit([
        ["fan", "fan", "fan"],
        ["chair"]
    ]);

    assert.equal(
        model.getFeatureWeight("fan"),
        model.getFeatureWeight("chair")
    );
});