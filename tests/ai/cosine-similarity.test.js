import test from "node:test";
import assert from "node:assert/strict";

import {
    validateSparseVector,
    dotProduct,
    vectorMagnitude,
    cosineSimilarity
} from "../../server/ml/similarity/cosine-similarity.js";

import {
    TfidfVectorizer
} from "../../server/ml/features/tfidf.js";

import {
    preprocessText
} from "../../server/ml/preprocessing/text-preprocessor.js";

function approximately(actual, expected, tolerance = 1e-10) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    );
}

test("accepts valid sparse vectors", () => {
    assert.doesNotThrow(() =>
        validateSparseVector(
            new Map([[0, 1], [5, 2.5], [10, 0]])
        )
    );
});

test("rejects non-Map inputs", () => {
    for (const value of [null, undefined, [], {}, "vector"]) {
        assert.throws(
            () => validateSparseVector(value),
            TypeError
        );
    }
});

test("rejects invalid feature indices", () => {
    for (const index of [
        -1, 1.5, "0", NaN, Infinity,
        Number.MAX_SAFE_INTEGER + 1
    ]) {
        assert.throws(
            () => validateSparseVector(
                new Map([[index, 1]])
            ),
            TypeError
        );
    }
});

test("rejects invalid feature weights", () => {
    for (const weight of [
        -1, NaN, Infinity, -Infinity, "1", null
    ]) {
        assert.throws(
            () => validateSparseVector(
                new Map([[0, weight]])
            ),
            TypeError
        );
    }
});

test("identical vectors have similarity one", () => {
    const vector = new Map([[0, 1], [1, 2]]);

    approximately(
        cosineSimilarity(vector, vector),
        1
    );
});

test("proportional vectors have similarity one", () => {
    approximately(
        cosineSimilarity(
            new Map([[0, 1], [1, 2]]),
            new Map([[0, 10], [1, 20]])
        ),
        1
    );
});

test("disjoint vectors have similarity zero", () => {
    assert.equal(
        cosineSimilarity(
            new Map([[0, 1]]),
            new Map([[1, 1]])
        ),
        0
    );
});

test("partially overlapping vectors have correct similarity", () => {
    approximately(
        cosineSimilarity(
            new Map([[0, 1], [1, 1]]),
            new Map([[0, 1]])
        ),
        1 / Math.sqrt(2)
    );
});

test("two empty vectors return zero", () => {
    assert.equal(
        cosineSimilarity(new Map(), new Map()),
        0
    );
});

test("one empty vector returns zero in either order", () => {
    const vector = new Map([[0, 2]]);

    assert.equal(
        cosineSimilarity(vector, new Map()),
        0
    );

    assert.equal(
        cosineSimilarity(new Map(), vector),
        0
    );
});

test("zero-weight vectors return zero", () => {
    assert.equal(
        cosineSimilarity(
            new Map([[0, 0], [1, 0]]),
            new Map([[0, 5], [1, 3]])
        ),
        0
    );
});

test("cosine similarity is symmetric", () => {
    const a = new Map([[0, 2], [1, 4], [3, 6]]);
    const b = new Map([[0, 1], [2, 3]]);

    approximately(
        cosineSimilarity(a, b),
        cosineSimilarity(b, a)
    );
});

test("feature insertion order does not affect similarity", () => {
    approximately(
        cosineSimilarity(
            new Map([[0, 1], [1, 2], [2, 3]]),
            new Map([[2, 3], [0, 1], [1, 2]])
        ),
        1
    );
});

test("supports nonconsecutive sparse indices", () => {
    approximately(
        cosineSimilarity(
            new Map([[100, 1], [10000, 1]]),
            new Map([[10000, 1]])
        ),
        1 / Math.sqrt(2)
    );
});

test("explicit zero features do not change similarity", () => {
    approximately(
        cosineSimilarity(
            new Map([[0, 2], [1, 0]]),
            new Map([[0, 2]])
        ),
        1
    );
});

test("dot product uses only shared feature indices", () => {
    assert.equal(
        dotProduct(
            new Map([[0, 2], [1, 3]]),
            new Map([[0, 4], [2, 5]])
        ),
        8
    );
});

test("dot product of empty vectors is zero", () => {
    assert.equal(
        dotProduct(new Map(), new Map()),
        0
    );
});

test("vector magnitude is mathematically correct", () => {
    approximately(
        vectorMagnitude(
            new Map([[0, 3], [1, 4]])
        ),
        5
    );
});

test("empty vector magnitude is zero", () => {
    assert.equal(
        vectorMagnitude(new Map()),
        0
    );
});

test("dot product rejects numerical overflow", () => {
    assert.throws(
        () => dotProduct(
            new Map([[0, 1e300]]),
            new Map([[0, 1e300]])
        ),
        RangeError
    );
});

test("vector magnitude rejects numerical overflow", () => {
    assert.throws(
        () => vectorMagnitude(
            new Map([
                [0, Number.MAX_VALUE],
                [1, Number.MAX_VALUE]
            ])
        ),
        RangeError
    );
});

test("cosine similarity handles extremely large weights", () => {
    approximately(
        cosineSimilarity(
            new Map([[0, 1e300], [1, 1e300]]),
            new Map([[0, 1e300], [1, 1e300]])
        ),
        1
    );
});

test("cosine similarity handles extremely small weights", () => {
    approximately(
        cosineSimilarity(
            new Map([[0, 1e-300], [1, 1e-300]]),
            new Map([[0, 1e-300]])
        ),
        1 / Math.sqrt(2)
    );
});

test("similarity does not mutate input vectors", () => {
    const a = new Map([[0, 2], [1, 3]]);
    const b = new Map([[0, 5], [2, 7]]);

    const originalA = new Map(a);
    const originalB = new Map(b);

    cosineSimilarity(a, b);
    dotProduct(a, b);
    vectorMagnitude(a);

    assert.deepEqual(a, originalA);
    assert.deepEqual(b, originalB);
});

test("normalized and raw TF-IDF produce equivalent cosine scores", () => {
    const documents = [
        ["broken", "fan"],
        ["electric", "fan", "broken"],
        ["water", "faucet", "leak"]
    ];

    const vectorizer = new TfidfVectorizer();

    vectorizer.fit(documents);

    const raw = documents.map(tokens =>
        vectorizer.transform(tokens, {
            normalize: false
        })
    );

    const normalized = documents.map(tokens =>
        vectorizer.transform(tokens, {
            normalize: true
        })
    );

    approximately(
        cosineSimilarity(raw[0], raw[1]),
        cosineSimilarity(normalized[0], normalized[1])
    );
});

test("multilingual reports receive expected similarity ranking", () => {
    const descriptions = [
        "The electric fan is broken.",
        "Guba ang bentilador.",
        "Guba ang electric fan.",
        "The water faucet is leaking.",
        "The classroom chair is damaged."
    ];

    const documents = descriptions.map(text =>
        preprocessText(text, {
            normalizeVocabulary: true,
            removeStopWords: true,
            includeBigrams: false
        })
    );

    const vectorizer = new TfidfVectorizer();
    const vectors = vectorizer.fitTransform(documents);

    const cebuano = cosineSimilarity(
        vectors[0], vectors[1]
    );

    const mixed = cosineSimilarity(
        vectors[0], vectors[2]
    );

    const plumbing = cosineSimilarity(
        vectors[0], vectors[3]
    );

    const furniture = cosineSimilarity(
        vectors[0], vectors[4]
    );

    approximately(mixed, 1);

    assert.ok(cebuano > furniture);
    assert.ok(cebuano > plumbing);
    assert.ok(mixed >= cebuano);
    assert.equal(plumbing, 0);
});

test("similarity remains finite and bounded across generated vectors", () => {
    for (let i = 1; i <= 100; i++) {
        const a = new Map([
            [0, i],
            [1, i / 3],
            [3, i * 2]
        ]);

        const b = new Map([
            [0, 101 - i],
            [2, i / 7],
            [3, i + 1]
        ]);

        const score = cosineSimilarity(a, b);

        assert.ok(Number.isFinite(score));
        assert.ok(score >= 0 && score <= 1);

        approximately(
            score,
            cosineSimilarity(b, a)
        );
    }
});