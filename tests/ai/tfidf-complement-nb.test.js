import test from "node:test";
import assert from "node:assert/strict";

import {
    createCNBClassifier
} from "../../server/ml/classifiers/tfidf-complement-nb.js";

import {
    AI_CATEGORIES,
    AI_PRIORITIES
} from "../../server/services/ai-contract.js";

const model = createCNBClassifier();

test("CNB integration loads multilingual training dataset", () => {
    const info = model.getModelInfo();

    assert.equal(info.trainingSamples, 180);
    assert.equal(info.categoryClasses, 5);
    assert.equal(info.priorityClasses, 3);
    assert.equal(info.datasetVersion, "multilingual-v0.1");
});

test("CNB integration supports English reports", () => {
    const result = model.analyze({
        description: "The classroom electric fan is broken."
    });

    assert.equal(result.category, "Electrical");
});

test("CNB integration supports Cebuano reports", () => {
    const result = model.analyze({
        description: "Nagtagas ang gripo sa kasilyas."
    });

    assert.equal(result.category, "Plumbing");
});

test("CNB integration supports mixed-language reports", () => {
    const result = model.analyze({
        description: "Nabali ang chair sa classroom."
    });

    assert.equal(result.category, "Furniture");
});

test("CNB integration combines title and description", () => {
    const combined = model.analyze({
        title: "Broken electric fan",
        description: "Inside the classroom"
    });

    const single = model.analyze({
        description: "Broken electric fan Inside the classroom"
    });

    assert.deepEqual(combined, single);
});

test("CNB integration returns valid labels and scores", () => {
    const result = model.analyze({
        description: "Naay liki sa bungbong sa bilding."
    });

    assert.ok(AI_CATEGORIES.includes(result.category));
    assert.ok(AI_PRIORITIES.includes(result.priority));

    for (const score of [
        result.categoryScore,
        result.priorityScore
    ]) {
        assert.ok(Number.isFinite(score));
        assert.ok(score >= 0 && score <= 1);
    }

    assert.equal(
        result.provider,
        "tfidf-complement-naive-bayes"
    );

    assert.ok(result.recognizedWords >= 2);
    assert.ok(result.recognizedFeatures >= 2);
});

test("CNB integration rejects unknown vocabulary", () => {
    assert.throws(() =>
        model.analyze({
            description: "xyzabc qwertxyz"
        }),
        /Insufficient recognized vocabulary/
    );
});

test("CNB integration rejects empty reports", () => {
    assert.throws(() =>
        model.analyze({
            title: "",
            description: ""
        }),
        /Insufficient recognized vocabulary/
    );
});

test("CNB integration supports bigram features", () => {
    const bigramModel = createCNBClassifier({
        includeBigrams: true
    });

    assert.ok(
        bigramModel.getModelInfo().vocabularySize >
        model.getModelInfo().vocabularySize
    );

    const result = bigramModel.analyze({
        description: "The classroom electric fan is broken."
    });

    assert.ok(AI_CATEGORIES.includes(result.category));
});

test("CNB integration supports raw TF-IDF", () => {
    const rawModel = createCNBClassifier({
        normalizeVectors: false
    });

    assert.equal(
        rawModel.getModelInfo().normalizeVectors,
        false
    );

    const result = rawModel.analyze({
        description: "Nagtagas ang gripo sa kasilyas."
    });

    assert.equal(result.category, "Plumbing");
});

test("CNB integration supports complement normalization", () => {
    const normalizedModel = createCNBClassifier({
        normalizeWeights: true
    });

    assert.equal(
        normalizedModel.getModelInfo().normalizeWeights,
        true
    );

    const result = normalizedModel.analyze({
        description: "Nabali ang chair sa classroom."
    });

    assert.equal(result.category, "Furniture");
});

test("CNB integration produces deterministic predictions", () => {
    const report = {
        description: "Daghang garbage sa classroom."
    };

    const first = model.analyze(report);
    const second = model.analyze(report);

    assert.deepEqual(first, second);
});