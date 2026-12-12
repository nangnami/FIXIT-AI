const safeDivide = (a, b) => b === 0 ? 0 : a / b;

export function calculateMetrics(results, target, labels) {
    const total = results.length;

    const covered = results.filter(
        row => labels.includes(row.predicted?.[target])
    ).length;

    const correct = results.filter(
        row => row.expected[target] === row.predicted?.[target]
    ).length;

    const perClass = labels.map(label => {
        const tp = results.filter(row =>
            row.expected[target] === label &&
            row.predicted?.[target] === label
        ).length;

        const fp = results.filter(row =>
            row.expected[target] !== label &&
            row.predicted?.[target] === label
        ).length;

        const fn = results.filter(row =>
            row.expected[target] === label &&
            row.predicted?.[target] !== label
        ).length;

        const precision = safeDivide(tp, tp + fp);
        const recall = safeDivide(tp, tp + fn);

        const f1 = safeDivide(
            2 * precision * recall,
            precision + recall
        );

        return {
            label,
            support: tp + fn,
            tp,
            fp,
            fn,
            precision,
            recall,
            f1
        };
    });

    const macroAverage = key =>
        safeDivide(
            perClass.reduce((sum, row) => sum + row[key], 0),
            labels.length
        );

    const confusionMatrix = labels.map(actual => {
        const row = { Actual: actual };

        for (const predicted of labels) {
            row[predicted] = results.filter(item =>
                item.expected[target] === actual &&
                item.predicted?.[target] === predicted
            ).length;
        }

        row.Unclassified = results.filter(item =>
            item.expected[target] === actual &&
            !labels.includes(item.predicted?.[target])
        ).length;

        return row;
    });

    return {
        total,
        covered,
        correct,
        unclassified: total - covered,
        accuracy: safeDivide(correct, total),
        coverage: safeDivide(covered, total),
        selectiveAccuracy: safeDivide(correct, covered),
        macroPrecision: macroAverage("precision"),
        macroRecall: macroAverage("recall"),
        macroF1: macroAverage("f1"),
        perClass,
        confusionMatrix
    };
}

export function calculateLatency(results) {
    const times = results
        .map(row => row.durationMs)
        .filter(Number.isFinite)
        .sort((a, b) => a - b);

    if (!times.length) {
        return { averageMs: 0, medianMs: 0, p95Ms: 0 };
    }

    const percentile = p =>
        times[Math.max(0, Math.ceil(times.length * p) - 1)];

    return {
        averageMs:
            times.reduce((sum, value) => sum + value, 0) /
            times.length,
        medianMs: percentile(0.5),
        p95Ms: percentile(0.95)
    };
}
