import test from "node:test";
import assert from "node:assert/strict";

import {
    DUPLICATE_SCORING_VERSION,
    DEFAULT_DUPLICATE_CONFIG,
    DUPLICATE_DECISIONS as D,
    validateDuplicateConfig,
    categorySimilarity,
    calculateDuplicateScore
} from "../../server/ml/similarity/duplicate-scoring.js";

const location = Object.freeze({
    building: "Main Academic Building",
    floor: "2nd Floor",
    room: "Room 203"
});

const base = Object.freeze({
    textSimilarity: 1,
    locationA: location,
    locationB: location,
    categoryA: "Electrical",
    categoryB: "Electrical"
});

function score(changes = {}, config = {}) {
    return calculateDuplicateScore(
        { ...base, ...changes },
        config
    );
}

function approximately(actual, expected) {
    assert.ok(
        Math.abs(actual - expected) < 1e-9,
        `Expected ${expected}, received ${actual}`
    );
}

// Configuration tests

test("default configuration is immutable", () => {
    assert.ok(Object.isFrozen(DEFAULT_DUPLICATE_CONFIG));
});

test("default weights sum to one", () => {
    const c = DEFAULT_DUPLICATE_CONFIG;

    approximately(
        c.textWeight +
        c.locationWeight +
        c.categoryWeight,
        1
    );
});

test("validated configuration is immutable", () => {
    assert.ok(Object.isFrozen(validateDuplicateConfig()));
});

test("default configuration values are preserved", () => {
    assert.deepEqual(
        validateDuplicateConfig(),
        DEFAULT_DUPLICATE_CONFIG
    );
});

test("custom weights are supported", () => {
    const c = validateDuplicateConfig({
        textWeight: 0.80,
        locationWeight: 0.15,
        categoryWeight: 0.05
    });

    assert.equal(c.textWeight, 0.80);
});

test("weights must sum to one", () => {
    assert.throws(
        () => validateDuplicateConfig({
            textWeight: 0.90
        }),
        RangeError
    );
});

test("invalid configuration types are rejected", () => {
    for (const value of [null, [], true, "config", 123]) {
        assert.throws(
            () => validateDuplicateConfig(value),
            TypeError
        );
    }
});

test("unknown configuration options are rejected", () => {
    assert.throws(
        () => validateDuplicateConfig({
            unknownOption: true
        }),
        TypeError
    );
});

test("invalid numeric weights are rejected", () => {
    for (const value of [
        -1, 2, NaN, Infinity, "0.70", null
    ]) {
        assert.throws(
            () => validateDuplicateConfig({
                textWeight: value
            }),
            RangeError
        );
    }
});

test("zero text weight is rejected", () => {
    assert.throws(
        () => validateDuplicateConfig({
            textWeight: 0,
            locationWeight: 0.90,
            categoryWeight: 0.10
        }),
        RangeError
    );
});

test("threshold ordering is enforced", () => {
    for (const options of [
        { possibleThreshold: 0.95 },
        { strongThreshold: 0.50 },
        { strongThreshold: 0.65 }
    ]) {
        assert.throws(
            () => validateDuplicateConfig(options),
            RangeError
        );
    }
});

test("minimum thresholds must be positive", () => {
    for (const key of [
        "minimumTextSimilarity",
        "minimumLocationSimilarity",
        "possibleThreshold"
    ]) {
        assert.throws(
            () => validateDuplicateConfig({
                [key]: 0
            }),
            RangeError
        );
    }
});

// Category tests

test("matching categories receive full score", () => {
    for (const category of [
        "Electrical",
        "Plumbing",
        "Furniture",
        "Structural",
        "Others"
    ]) {
        assert.deepEqual(
            categorySimilarity(category, category),
            { score: 1, agreement: "match" }
        );
    }
});

test("category formatting is normalized", () => {
    assert.deepEqual(
        categorySimilarity(
            " ELECTRICAL ",
            "electrical"
        ),
        { score: 1, agreement: "match" }
    );
});

test("different categories receive zero score", () => {
    assert.deepEqual(
        categorySimilarity("Electrical", "Plumbing"),
        { score: 0, agreement: "different" }
    );
});

test("missing categories remain unknown", () => {
    for (const value of [
        null, undefined, "", " ", "N/A", "Unknown"
    ]) {
        assert.deepEqual(
            categorySimilarity("Electrical", value),
            { score: 0, agreement: "unknown" }
        );
    }
});

test("two unknown categories do not match", () => {
    assert.deepEqual(
        categorySimilarity(null, null),
        { score: 0, agreement: "unknown" }
    );
});

test("invalid category names are rejected", () => {
    assert.throws(
        () => categorySimilarity(
            "Electrical",
            "Invalid Category"
        ),
        RangeError
    );
});

test("invalid category types are rejected", () => {
    for (const value of [123, true, {}, []]) {
        assert.throws(
            () => categorySimilarity(
                "Electrical", value
            ),
            TypeError
        );
    }
});

// Mathematical scoring tests

test("perfect match receives maximum score", () => {
    const result = score();

    assert.equal(result.score, 1);
    assert.equal(result.decision, D.STRONG);
    assert.equal(result.isCandidate, true);
});

test("high text similarity produces strong candidate", () => {
    const result = score({
        textSimilarity: 0.90
    });

    approximately(result.score, 0.93);
    assert.equal(result.decision, D.STRONG);
});

test("moderate similarity produces possible candidate", () => {
    const result = score({
        textSimilarity: 0.60
    });

    approximately(result.score, 0.72);
    assert.equal(result.decision, D.POSSIBLE);
});

test("low text similarity prevents recommendation", () => {
    const result = score({
        textSimilarity: 0.20
    });

    approximately(result.score, 0.44);
    assert.equal(result.decision, D.LOW);
    assert.equal(result.isCandidate, false);
});

test("zero text similarity prevents recommendation", () => {
    const result = score({
        textSimilarity: 0
    });

    approximately(result.score, 0.30);
    assert.equal(result.decision, D.LOW);
});

test("location conflicts override high similarity", () => {
    for (const changes of [
        { building: "Engineering Building" },
        { floor: "3rd Floor" },
        { room: "Room 204" }
    ]) {
        const result = score({
            locationB: { ...location, ...changes }
        });

        approximately(result.score, 0.80);
        assert.equal(result.decision, D.BLOCKED);
        assert.equal(result.isCandidate, false);
    }
});

test("location conflict takes precedence over low text", () => {
    const result = score({
        textSimilarity: 0,
        locationB: {
            ...location,
            room: "Room 204"
        }
    });

    assert.equal(result.decision, D.BLOCKED);
});

test("missing room receives partial location score", () => {
    const result = score({
        textSimilarity: 0.90,
        locationB: {
            ...location,
            room: null
        }
    });

    approximately(result.score, 0.86);
    assert.equal(result.decision, D.STRONG);
});

test("building-only evidence requires manual review", () => {
    const result = score({
        locationB: {
            building: location.building
        }
    });

    approximately(result.score, 0.88);
    assert.equal(result.decision, D.MANUAL_REVIEW);
    assert.equal(result.isCandidate, false);
});

test("unknown location requires manual review", () => {
    const result = score({
        locationB: {}
    });

    approximately(result.score, 0.80);
    assert.equal(result.decision, D.MANUAL_REVIEW);
});

test("different category reduces combined score", () => {
    const result = score({
        textSimilarity: 0.90,
        categoryB: "Plumbing"
    });

    approximately(result.score, 0.83);
    assert.equal(result.decision, D.POSSIBLE);
});

test("unknown category contributes zero", () => {
    const result = score({
        categoryB: null
    });

    approximately(result.score, 0.90);
    assert.equal(result.category.agreement, "unknown");
});

test("strong threshold includes exact boundary", () => {
    const result = score({
        textSimilarity: 0.55 / 0.70
    });

    approximately(result.score, 0.85);
    assert.equal(result.decision, D.STRONG);
});

test("possible threshold includes exact boundary", () => {
    const result = score({
        textSimilarity: 0.50
    });

    approximately(result.score, 0.65);
    assert.equal(result.decision, D.POSSIBLE);
});

test("score below possible threshold is low", () => {
    const result = score({
        textSimilarity: 0.49
    });

    approximately(result.score, 0.643);
    assert.equal(result.decision, D.LOW);
});

test("custom thresholds change decisions", () => {
    const result = score(
        { textSimilarity: 0.90 },
        { strongThreshold: 0.95 }
    );

    approximately(result.score, 0.93);
    assert.equal(result.decision, D.POSSIBLE);
});

test("text-only weighting preserves conflict protection", () => {
    const result = score(
        {
            locationB: {
                ...location,
                room: "Room 204"
            }
        },
        {
            textWeight: 1,
            locationWeight: 0,
            categoryWeight: 0
        }
    );

    assert.equal(result.score, 1);
    assert.equal(result.decision, D.BLOCKED);
    assert.equal(result.isCandidate, false);
});

test("invalid text similarity values are rejected", () => {
    for (const value of [
        -0.01, 1.01, NaN, Infinity,
        null, undefined, "0.90"
    ]) {
        assert.throws(
            () => score({ textSimilarity: value }),
            RangeError
        );
    }
});

test("invalid scoring inputs are rejected", () => {
    for (const value of [null, [], true, 123, "report"]) {
        assert.throws(
            () => calculateDuplicateScore(value),
            TypeError
        );
    }
});

test("weighted contributions equal combined score", () => {
    const result = score({
        textSimilarity: 0.80
    });

    approximately(
        Object.values(result.contributions)
            .reduce((sum, value) => sum + value, 0),
        result.score
    );
});

test("duplicate scoring is symmetric", () => {
    const input = {
        ...base,
        textSimilarity: 0.80,
        locationB: {
            ...location,
            room: null
        },
        categoryB: "Furniture"
    };

    const forward = calculateDuplicateScore(input);

    const reverse = calculateDuplicateScore({
        ...input,
        locationA: input.locationB,
        locationB: input.locationA,
        categoryA: input.categoryB,
        categoryB: input.categoryA
    });

    assert.equal(forward.score, reverse.score);
    assert.equal(forward.decision, reverse.decision);
});

test("scoring does not mutate inputs", () => {
    const input = {
        ...base,
        locationA: { ...location },
        locationB: { ...location }
    };

    const original = structuredClone(input);

    calculateDuplicateScore(input);

    assert.deepEqual(input, original);
});

test("result contains version and verification metadata", () => {
    const result = score();

    assert.equal(
        result.version,
        DUPLICATE_SCORING_VERSION
    );

    assert.equal(
        result.requiresHumanVerification,
        true
    );

    assert.ok(result.reason.length > 0);
});

test("scores and decisions remain valid across generated cases", () => {
    const locations = [
        location,
        { ...location, room: null },
        { ...location, floor: null },
        { building: location.building },
        {},
        { ...location, room: "Room 204" }
    ];

    const categories = [
        "Electrical",
        "Plumbing",
        null
    ];

    for (let i = 0; i <= 100; i++) {
        for (const locationB of locations) {
            for (const categoryB of categories) {
                const result = score({
                    textSimilarity: i / 100,
                    locationB,
                    categoryB
                });

                assert.ok(Number.isFinite(result.score));
                assert.ok(result.score >= 0);
                assert.ok(result.score <= 1);

                assert.ok(
                    Object.values(D)
                        .includes(result.decision)
                );

                assert.equal(
                    result.requiresHumanVerification,
                    true
                );

                assert.equal(
                    result.isCandidate,
                    [D.STRONG, D.POSSIBLE]
                        .includes(result.decision)
                );

                if (result.location.hasConflict) {
                    assert.equal(
                        result.decision,
                        D.BLOCKED
                    );
                }
            }
        }
    }
});