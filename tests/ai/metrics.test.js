import test from "node:test";
import assert from "node:assert/strict";

import {
    calculateMetrics,
    calculateLatency
} from "../../server/ml/evaluation/metrics.js";

const labels = ["A", "B"];

const row = (expected, predicted) => ({
    expected: { category: expected },
    predicted: predicted === null
        ? null
        : { category: predicted }
});

const closeTo = (actual, expected) => {
    assert.ok(Math.abs(actual - expected) < 1e-10);
};

test("Perfect classification", () => {
    const result = calculateMetrics(
        [row("A", "A"), row("B", "B")],
        "category",
        labels
    );

    assert.equal(result.accuracy, 1);
    assert.equal(result.coverage, 1);
    assert.equal(result.macroPrecision, 1);
    assert.equal(result.macroRecall, 1);
    assert.equal(result.macroF1, 1);
});

test("Completely incorrect classification", () => {
    const result = calculateMetrics(
        [row("A", "B"), row("B", "A")],
        "category",
        labels
    );

    assert.equal(result.accuracy, 0);
    assert.equal(result.coverage, 1);
    assert.equal(result.macroF1, 0);
});

test("Unclassified reports count against accuracy", () => {
    const result = calculateMetrics(
        [row("A", "A"), row("B", null)],
        "category",
        labels
    );

    assert.equal(result.accuracy, 0.5);
    assert.equal(result.coverage, 0.5);
    assert.equal(result.selectiveAccuracy, 1);
    assert.equal(result.unclassified, 1);
});

test("All reports unclassified", () => {
    const result = calculateMetrics(
        [row("A", null), row("B", null)],
        "category",
        labels
    );

    assert.equal(result.accuracy, 0);
    assert.equal(result.coverage, 0);
    assert.equal(result.macroF1, 0);
});

test("Precision, recall and F1 calculations", () => {
    const result = calculateMetrics(
        [
            row("A", "A"),
            row("A", "B"),
            row("B", "B"),
            row("B", null)
        ],
        "category",
        labels
    );

    const a = result.perClass.find(x => x.label === "A");
    const b = result.perClass.find(x => x.label === "B");

    closeTo(a.precision, 1);
    closeTo(a.recall, 0.5);
    closeTo(a.f1, 2 / 3);

    closeTo(b.precision, 0.5);
    closeTo(b.recall, 0.5);
    closeTo(b.f1, 0.5);

    closeTo(result.macroF1, 7 / 12);
});

test("Confusion matrix counts correctly", () => {
    const result = calculateMetrics(
        [
            row("A", "A"),
            row("A", "B"),
            row("B", null)
        ],
        "category",
        labels
    );

    assert.deepEqual(result.confusionMatrix, [
        { Actual: "A", A: 1, B: 1, Unclassified: 0 },
        { Actual: "B", A: 0, B: 0, Unclassified: 1 }
    ]);
});

test("Empty evaluation dataset", () => {
    const result = calculateMetrics(
        [],
        "category",
        labels
    );

    assert.equal(result.total, 0);
    assert.equal(result.accuracy, 0);
    assert.equal(result.coverage, 0);
    assert.equal(result.macroF1, 0);
});

test("Latency calculations", () => {
    const result = calculateLatency([
        { durationMs: 1 },
        { durationMs: 2 },
        { durationMs: 3 },
        { durationMs: 4 },
        { durationMs: 5 }
    ]);

    assert.equal(result.averageMs, 3);
    assert.equal(result.medianMs, 3);
    assert.equal(result.p95Ms, 5);
});

test("Empty latency dataset", () => {
    assert.deepEqual(calculateLatency([]), {
        averageMs: 0,
        medianMs: 0,
        p95Ms: 0
    });
});
