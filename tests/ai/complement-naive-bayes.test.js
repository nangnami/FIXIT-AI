import test from "node:test";
import assert from "node:assert/strict";

import {
    ComplementNaiveBayes
} from "../../server/ml/classifiers/complement-naive-bayes.js";

const samples = [
    {
        category: "Electrical",
        vector: new Map([[0, 3], [1, 2]])
    },
    {
        category: "Electrical",
        vector: new Map([[0, 2], [1, 1]])
    },
    {
        category: "Plumbing",
        vector: new Map([[2, 3], [3, 2]])
    },
    {
        category: "Plumbing",
        vector: new Map([[2, 2], [3, 1]])
    }
];

function createModel(options = {}) {
    return new ComplementNaiveBayes(options).train(
        samples, "category", 4
    );
}

test("CNB learns all training documents", () => {
    const model = createModel();

    assert.equal(model.totalDocuments, 4);
    assert.equal(model.classes.size, 2);
    assert.equal(model.vocabularySize, 4);
});

test("CNB predicts Electrical correctly", () => {
    const result = createModel().predict(
        new Map([[0, 2], [1, 1]])
    );

    assert.equal(result.label, "Electrical");
});

test("CNB predicts Plumbing correctly", () => {
    const result = createModel().predict(
        new Map([[2, 2], [3, 1]])
    );

    assert.equal(result.label, "Plumbing");
});

test("CNB accepts fractional TF-IDF weights", () => {
    const model = new ComplementNaiveBayes().train([
        {
            category: "Electrical",
            vector: new Map([[0, 0.8], [1, 0.6]])
        },
        {
            category: "Plumbing",
            vector: new Map([[2, 0.8], [3, 0.6]])
        }
    ], "category", 4);

    assert.equal(
        model.predict(
            new Map([[0, 0.9], [1, 0.4]])
        ).label,
        "Electrical"
    );
});

test("Complement weight calculation is correct", () => {
    const model = createModel();

    const weights = model.classes.get(
        "Electrical"
    ).complementWeights;

    const expected = -Math.log(1 / 12);

    assert.ok(
        Math.abs(weights[0] - expected) < 1e-10
    );

    assert.ok(
        Math.abs(
            weights[2] - (-Math.log(6 / 12))
        ) < 1e-10
    );
});

test("Normalized complement weights sum to one", () => {
    const model = createModel({
        normalizeWeights: true
    });

    for (const data of model.classes.values()) {
        const total = data.complementWeights.reduce(
            (sum, value) => sum + Math.abs(value),
            0
        );

        assert.ok(Math.abs(total - 1) < 1e-10);
    }
});

test("Normalized CNB predicts valid categories", () => {
    const model = createModel({
        normalizeWeights: true
    });

    assert.equal(
        model.predict(new Map([[0, 2]])).label,
        "Electrical"
    );

    assert.equal(
        model.predict(new Map([[2, 2]])).label,
        "Plumbing"
    );
});

test("CNB prediction scores sum to one", () => {
    const result = createModel().predict(
        new Map([[0, 0.7], [2, 0.3]])
    );

    const total = result.probabilities.reduce(
        (sum, item) => sum + item.probability,
        0
    );

    assert.ok(Math.abs(total - 1) < 1e-10);
});

test("CNB rejects empty prediction vectors", () => {
    assert.throws(() =>
        createModel().predict(new Map())
    );
});

test("CNB rejects negative feature weights", () => {
    assert.throws(() =>
        createModel().predict(new Map([[0, -1]]))
    );
});

test("CNB rejects nonfinite feature weights", () => {
    assert.throws(() =>
        createModel().predict(new Map([[0, Infinity]]))
    );

    assert.throws(() =>
        createModel().predict(new Map([[0, NaN]]))
    );
});

test("CNB rejects invalid feature indices", () => {
    const model = createModel();

    assert.throws(() =>
        model.predict(new Map([[4, 1]]))
    );

    assert.throws(() =>
        model.predict(new Map([[-1, 1]]))
    );

    assert.throws(() =>
        model.predict(new Map([[0.5, 1]]))
    );
});

test("CNB rejects invalid smoothing values", () => {
    assert.throws(() =>
        new ComplementNaiveBayes({ alpha: 0 })
    );

    assert.throws(() =>
        new ComplementNaiveBayes({ alpha: -1 })
    );
});

test("CNB supports configurable smoothing", () => {
    const first = createModel({ alpha: 1 });
    const second = createModel({ alpha: 0.5 });

    assert.notEqual(
        first.classes.get("Electrical").complementWeights[0],
        second.classes.get("Electrical").complementWeights[0]
    );
});

test("Untrained CNB rejects prediction", () => {
    assert.throws(() =>
        new ComplementNaiveBayes().predict(
            new Map([[0, 1]])
        )
    );
});

test("CNB rejects empty training datasets", () => {
    assert.throws(() =>
        new ComplementNaiveBayes().train(
            [], "category", 4
        )
    );
});

test("CNB requires at least two classes", () => {
    assert.throws(() =>
        new ComplementNaiveBayes().train(
            [samples[0]], "category", 4
        )
    );
});

test("CNB retraining replaces previous classes", () => {
    const model = createModel();

    model.train([
        {
            category: "Furniture",
            vector: new Map([[0, 2]])
        },
        {
            category: "Structural",
            vector: new Map([[1, 2]])
        }
    ], "category", 2);

    assert.equal(model.totalDocuments, 2);
    assert.equal(model.vocabularySize, 2);
    assert.equal(model.classes.size, 2);
    assert.equal(model.classes.has("Electrical"), false);
    assert.equal(model.classes.has("Plumbing"), false);

    assert.equal(
        model.predict(new Map([[0, 1]])).label,
        "Furniture"
    );
});