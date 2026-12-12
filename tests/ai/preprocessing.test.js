import test from "node:test";
import assert from "node:assert/strict";

import {
    normalizeText,
    preprocessText,
    preprocessDataset
} from "../../server/ml/preprocessing/text-preprocessor.js";

test("Capitalization and punctuation normalization", () => {
    assert.equal(
        normalizeText("BROKEN Fan!!!"),
        "broken fan"
    );
});

test("Whitespace normalization", () => {
    assert.equal(
        normalizeText("broken    classroom   chair"),
        "broken classroom chair"
    );
});

test("Cebuano vocabulary normalization", () => {
    assert.deepEqual(
        preprocessText("Guba ang bentilador"),
        ["broken", "fan"]
    );
});

test("Mixed-language vocabulary normalization", () => {
    assert.deepEqual(
        preprocessText("Nagtagas ang water faucet"),
        ["leak", "water", "faucet"]
    );
});

test("English plural normalization", () => {
    assert.deepEqual(
        preprocessText("Broken chairs and desks"),
        ["broken", "chair", "desk"]
    );
});

test("English stop-word removal", () => {
    assert.deepEqual(
        preprocessText("The fan is broken"),
        ["fan", "broken"]
    );
});

test("Cebuano stop-word removal", () => {
    assert.deepEqual(
        preprocessText("Guba ang lingkuranan sa lawak"),
        ["broken", "chair", "room"]
    );
});

test("English negation is preserved", () => {
    assert.deepEqual(
        preprocessText("The fan is not working"),
        ["fan", "not", "working"]
    );
});

test("Cebuano negation is preserved", () => {
    assert.deepEqual(
        preprocessText("Dili working ang fan"),
        ["not", "working", "fan"]
    );
});

test("Contraction normalization", () => {
    assert.deepEqual(
        preprocessText("The fan isn't working"),
        ["fan", "not", "working"]
    );
});

test("Bigram feature generation", () => {
    assert.deepEqual(
        preprocessText("Broken electric fan", {
            includeBigrams: true
        }),
        [
            "broken",
            "electric",
            "fan",
            "broken_electric",
            "electric_fan"
        ]
    );
});

test("Vocabulary normalization can be disabled", () => {
    assert.deepEqual(
        preprocessText("Guba ang bentilador", {
            normalizeVocabulary: false
        }),
        ["guba", "bentilador"]
    );
});

test("Stop-word removal can be disabled", () => {
    assert.deepEqual(
        preprocessText("The fan", {
            removeStopWords: false
        }),
        ["the", "fan"]
    );
});

test("Empty input returns empty features", () => {
    assert.deepEqual(preprocessText(""), []);
    assert.deepEqual(preprocessText(null), []);
});

test("Unknown words remain available as features", () => {
    assert.deepEqual(
        preprocessText("xyzabc qwertyuiop"),
        ["xyzabc", "qwertyuiop"]
    );
});

test("Dataset preprocessing preserves original labels", () => {
    const original = [{
        text: "Guba ang bentilador",
        category: "Electrical",
        priority: "Medium"
    }];

    const processed = preprocessDataset(original);

    assert.equal(processed[0].category, "Electrical");
    assert.equal(processed[0].priority, "Medium");

    assert.deepEqual(
        processed[0].tokens,
        ["broken", "fan"]
    );

    assert.equal(original[0].tokens, undefined);
});
