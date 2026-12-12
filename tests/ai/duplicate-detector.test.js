import test from "node:test";
import assert from "node:assert/strict";

import {
    detectDuplicates,
    DUPLICATE_DETECTOR_VERSION,
    DEFAULT_DETECTOR_CONFIG,
    ACTIVE_REPORT_STATUSES
} from "../../server/ml/duplicates/duplicate-detector.js";

import {
    DUPLICATE_DECISIONS as D
} from "../../server/ml/similarity/duplicate-scoring.js";

const target = Object.freeze({
    id: "TARGET-001",
    report_number: "TEST-001",
    title: "",
    description: "The electric fan is broken.",
    building: "Main Academic Building",
    floor: "2nd Floor",
    room: "Room 203",
    category_name: "Electrical",
    ai_category_name: null,
    status: "Pending"
});

function report(id = "REPORT-001", changes = {}) {
    return {
        ...target,
        id,
        report_number: id,
        ...changes
    };
}

function compare(changes = {}, options = {}) {
    return detectDuplicates(
        target,
        [report("REPORT-001", changes)],
        options
    ).comparisons[0];
}

function near(actual, expected, tolerance = 1e-10) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `Expected ${expected}, received ${actual}`
    );
}

test("detector exports correct version", () => {
    assert.equal(
        DUPLICATE_DETECTOR_VERSION,
        "duplicate-detector-v0.1"
    );
});

test("default detector configuration is immutable", () => {
    assert.ok(Object.isFrozen(DEFAULT_DETECTOR_CONFIG));
    assert.ok(Object.isFrozen(ACTIVE_REPORT_STATUSES));
});

test("identical report receives maximum score", () => {
    const item = compare();

    near(item.score, 1);
    near(item.textSimilarity, 1);
    near(item.locationSimilarity, 1);
    near(item.categorySimilarity, 1);

    assert.equal(item.decision, D.STRONG);
    assert.equal(item.isCandidate, true);
});

test("English capitalization and punctuation are normalized", () => {
    const item = compare({
        description: "THE ELECTRIC FAN IS BROKEN!!!"
    });

    near(item.textSimilarity, 1);
});

test("Cebuano report receives meaningful similarity", () => {
    const item = compare({
        description: "Guba ang bentilador."
    });

    assert.ok(item.textSimilarity > 0);
    assert.ok(item.textSimilarity <= 1);
});

test("mixed-language report receives full text similarity", () => {
    const item = compare({
        description: "Guba ang electric fan."
    });

    near(item.textSimilarity, 1);
});

test("multilingual reports outrank unrelated reports", () => {
    const result = detectDuplicates(target, [
        report("CE", {
            description: "Guba ang bentilador."
        }),
        report("MX", {
            description: "Guba ang electric fan."
        }),
        report("OTHER", {
            description: "The water faucet is leaking.",
            category_name: "Plumbing"
        })
    ]);

    const find = id => result.comparisons.find(
        item => item.reportId === id
    );

    assert.ok(
        find("CE").textSimilarity >
        find("OTHER").textSimilarity
    );

    assert.ok(
        find("MX").textSimilarity >
        find("OTHER").textSimilarity
    );
});

test("title and description are combined", () => {
    const item = compare({
        title: "Electric fan",
        description: "Broken"
    });

    near(item.textSimilarity, 1);
});

test("different building blocks recommendation", () => {
    const item = compare({
        building: "Engineering Building"
    });

    assert.equal(item.decision, D.BLOCKED);
    assert.equal(item.isCandidate, false);
});

test("different floor blocks recommendation", () => {
    const item = compare({
        floor: "3rd Floor"
    });

    assert.equal(item.decision, D.BLOCKED);
});

test("different room blocks recommendation", () => {
    const item = compare({
        room: "Room 204"
    });

    assert.equal(item.decision, D.BLOCKED);
});

test("alternative location formats match", () => {
    const item = compare({
        building: "Main Academic Bldg.",
        floor: "Floor 2",
        room: "203"
    });

    near(item.locationSimilarity, 1);
});

test("missing location requires manual review", () => {
    const item = compare({
        building: null,
        floor: null,
        room: null
    });

    assert.equal(item.decision, D.MANUAL_REVIEW);
    assert.equal(item.isCandidate, false);
});

test("unrelated maintenance problem is low similarity", () => {
    const item = compare({
        description: "The water faucet is leaking.",
        category_name: "Plumbing"
    });

    assert.equal(item.decision, D.LOW);
    assert.equal(item.isCandidate, false);
});

test("official category takes precedence over AI category", () => {
    const item = compare({
        category_name: "Electrical",
        ai_category_name: "Plumbing"
    });

    assert.equal(item.candidateCategorySource, "official");
    near(item.categorySimilarity, 1);
});

test("AI category is used when official category is missing", () => {
    const item = compare({
        category_name: null,
        ai_category_name: "Electrical"
    });

    assert.equal(item.candidateCategorySource, "ai");
    near(item.categorySimilarity, 1);
});

test("missing categories contribute zero", () => {
    const item = compare({
        category_name: null,
        ai_category_name: null
    });

    assert.equal(item.candidateCategorySource, "unknown");
    near(item.categorySimilarity, 0);
});

test("target also supports AI category fallback", () => {
    const result = detectDuplicates({
        ...target,
        category_name: null,
        ai_category_name: "Electrical"
    }, [report()]);

    assert.equal(
        result.comparisons[0].targetCategorySource,
        "ai"
    );

    near(result.comparisons[0].categorySimilarity, 1);
});

test("pending reports are eligible", () => {
    const item = compare({ status: "Pending" });

    assert.equal(item.reportStatus, "Pending");
    assert.equal(item.isCandidate, true);
});

test("in-progress reports are eligible", () => {
    const item = compare({ status: "In Progress" });

    assert.equal(item.reportStatus, "In Progress");
    assert.equal(item.isCandidate, true);
});

test("resolved reports are excluded", () => {
    const result = detectDuplicates(target, [
        report("RESOLVED", { status: "Resolved" })
    ]);

    assert.equal(result.summary.excludedResolved, 1);
    assert.equal(result.comparisons.length, 0);
});

test("target cannot match itself", () => {
    const result = detectDuplicates(target, [
        { ...target }
    ]);

    assert.equal(result.summary.excludedSelf, 1);
    assert.equal(result.candidates.length, 0);
});

test("resolved target is not eligible", () => {
    const result = detectDuplicates({
        ...target,
        status: "Resolved"
    }, [report()]);

    assert.equal(result.status, "Not Eligible");
    assert.equal(result.comparisons.length, 0);
});

test("insufficient target text requires manual review", () => {
    const result = detectDuplicates({
        ...target,
        description: "Broken"
    }, [report()]);

    assert.equal(result.status, "Manual Review");
    assert.equal(result.candidates.length, 0);
});

test("insufficient candidate text is excluded", () => {
    const result = detectDuplicates(target, [
        report("SHORT", { description: "Broken" })
    ]);

    assert.equal(
        result.summary.excludedInsufficientText,
        1
    );

    assert.equal(result.comparisons.length, 0);
});

test("repeated words do not bypass unique-token minimum", () => {
    const result = detectDuplicates({
        ...target,
        description: "Broken broken broken"
    }, [report()]);

    assert.equal(result.status, "Manual Review");
});

test("empty target text requires manual review", () => {
    const result = detectDuplicates({
        ...target,
        title: "",
        description: ""
    }, [report()]);

    assert.equal(result.status, "Manual Review");
});

test("empty candidate collection is supported", () => {
    const result = detectDuplicates(target, []);

    assert.equal(result.status, "Completed");
    assert.equal(result.candidates.length, 0);
    assert.equal(result.summary.comparedReports, 0);
});

test("all excluded reports produce empty comparisons", () => {
    const result = detectDuplicates(target, [
        { ...target },
        report("OLD", { status: "Resolved" }),
        report("SHORT", { description: "Broken" })
    ]);

    assert.equal(result.summary.eligibleReports, 0);
    assert.equal(result.comparisons.length, 0);
    assert.equal(result.candidates.length, 0);
});

test("default result limit is five", () => {
    const reports = Array.from(
        { length: 10 },
        (_, i) => report(`R-${i}`)
    );

    const result = detectDuplicates(target, reports);

    assert.equal(result.candidates.length, 5);
    assert.equal(result.comparisons.length, 10);
    assert.equal(result.summary.strongCandidates, 10);
});

test("custom result limit is respected", () => {
    const result = detectDuplicates(target, [
        report("A"),
        report("B"),
        report("C")
    ], { limit: 2 });

    assert.equal(result.candidates.length, 2);
    assert.equal(result.comparisons.length, 3);
});

test("candidate ranking is descending", () => {
    const result = detectDuplicates(target, [
        report("A", {
            description: "Guba ang bentilador."
        }),
        report("B"),
        report("C", {
            description: "The water faucet is leaking.",
            category_name: "Plumbing"
        })
    ]);

    for (let i = 1; i < result.comparisons.length; i++) {
        assert.ok(
            result.comparisons[i - 1].score >=
            result.comparisons[i].score
        );
    }
});

test("equal scores use deterministic report ID ordering", () => {
    const result = detectDuplicates(target, [
        report("C"),
        report("A"),
        report("B")
    ]);

    assert.deepEqual(
        result.candidates.map(item => item.reportId),
        ["A", "B", "C"]
    );
});

test("candidate list excludes blocked and low matches", () => {
    const result = detectDuplicates(target, [
        report("MATCH"),
        report("BLOCKED", { room: "204" }),
        report("LOW", {
            description: "The water faucet is leaking.",
            category_name: "Plumbing"
        })
    ]);

    assert.deepEqual(
        result.candidates.map(item => item.reportId),
        ["MATCH"]
    );
});

test("every candidate requires human verification", () => {
    const result = detectDuplicates(target, [
        report("A"),
        report("B")
    ]);

    assert.equal(result.requiresHumanVerification, true);

    assert.ok(result.candidates.every(
        item => item.requiresHumanVerification
    ));
});

test("shared vectorizer includes target and eligible reports", () => {
    const result = detectDuplicates(target, [
        report("A"),
        report("B"),
        report("C", { status: "Resolved" })
    ]);

    assert.equal(result.vectorizer.documentCount, 3);
    assert.ok(result.vectorizer.vocabularySize > 0);
});

test("raw and normalized TF-IDF have equivalent cosine scores", () => {
    const reports = [
        report("A"),
        report("B", {
            description: "Guba ang bentilador."
        })
    ];

    const normalized = detectDuplicates(target, reports);

    const raw = detectDuplicates(target, reports, {
        normalizeVectors: false
    });

    for (const item of normalized.comparisons) {
        const other = raw.comparisons.find(
            candidate => candidate.reportId === item.reportId
        );

        near(item.textSimilarity, other.textSimilarity);
    }
});

test("bigram features are configurable", () => {
    const reports = [report()];

    const unigram = detectDuplicates(target, reports);

    const bigram = detectDuplicates(target, reports, {
        includeBigrams: true
    });

    assert.ok(
        bigram.vectorizer.vocabularySize >
        unigram.vectorizer.vocabularySize
    );
});

test("minimum unique-token requirement is configurable", () => {
    const result = detectDuplicates(target, [report()], {
        minimumUniqueTokens: 100
    });

    assert.equal(result.status, "Manual Review");
});

test("invalid detector options are rejected", () => {
    for (const options of [
        null,
        [],
        "invalid",
        { unknownOption: true }
    ]) {
        assert.throws(() =>
            detectDuplicates(target, [], options)
        );
    }
});

test("invalid result limits are rejected", () => {
    for (const limit of [0, -1, 101, 1.5, "5", NaN]) {
        assert.throws(() =>
            detectDuplicates(target, [], { limit })
        );
    }
});

test("invalid minimum token values are rejected", () => {
    for (const value of [0, 1, -1, 2.5, "2", Infinity]) {
        assert.throws(() =>
            detectDuplicates(target, [], {
                minimumUniqueTokens: value
            })
        );
    }
});

test("invalid boolean configuration is rejected", () => {
    for (const key of [
        "normalizeVocabulary",
        "removeStopWords",
        "includeBigrams",
        "normalizeVectors"
    ]) {
        assert.throws(() =>
            detectDuplicates(target, [], {
                [key]: "true"
            })
        );
    }
});

test("invalid scoring configuration is rejected", () => {
    assert.throws(() =>
        detectDuplicates(target, [], {
            scoring: { unknownOption: true }
        })
    );
});

test("existing reports must be an array", () => {
    for (const value of [null, {}, "invalid", 123]) {
        assert.throws(() =>
            detectDuplicates(target, value)
        );
    }
});

test("invalid report objects are rejected", () => {
    for (const value of [null, [], "invalid", 123]) {
        assert.throws(() =>
            detectDuplicates(value, [])
        );

        assert.throws(() =>
            detectDuplicates(target, [value])
        );
    }
});

test("missing or invalid report IDs are rejected", () => {
    for (const id of ["", "   ", null, 123]) {
        assert.throws(() =>
            detectDuplicates({ ...target, id }, [])
        );
    }
});

test("invalid report statuses are rejected", () => {
    for (const status of ["Unknown", "", null, 123]) {
        assert.throws(() =>
            detectDuplicates(target, [
                report("INVALID", { status })
            ])
        );
    }
});

test("invalid report text types are rejected", () => {
    assert.throws(() =>
        detectDuplicates({
            ...target,
            description: 123
        }, [])
    );
});

test("repeated existing report IDs are rejected", () => {
    assert.throws(() =>
        detectDuplicates(target, [
            report("SAME"),
            report("SAME")
        ])
    );
});

test("input reports and options remain unchanged", () => {
    const reports = [
        report("A"),
        report("B", { room: "204" })
    ];

    const options = { limit: 2 };

    const originalReports = structuredClone(reports);
    const originalTarget = structuredClone(target);
    const originalOptions = structuredClone(options);

    detectDuplicates(target, reports, options);

    assert.deepEqual(reports, originalReports);
    assert.deepEqual(target, originalTarget);
    assert.deepEqual(options, originalOptions);
});

test("repeated detection produces deterministic results", () => {
    const reports = [report("A"), report("B")];

    assert.deepEqual(
        detectDuplicates(target, reports),
        detectDuplicates(target, reports)
    );
});

test("input ordering does not affect comparison results", () => {
    const reports = [
        report("C"),
        report("A", { room: "204" }),
        report("B", {
            description: "Guba ang bentilador."
        })
    ];

    assert.deepEqual(
        detectDuplicates(target, reports),
        detectDuplicates(target, [...reports].reverse())
    );
});

test("summary counts remain internally consistent", () => {
    const result = detectDuplicates(target, [
        { ...target },
        report("MATCH"),
        report("OLD", { status: "Resolved" }),
        report("SHORT", { description: "Broken" }),
        report("BLOCKED", { room: "204" }),
        report("UNKNOWN", {
            building: null,
            floor: null,
            room: null
        })
    ]);

    const s = result.summary;

    assert.equal(
        s.totalExistingReports,
        s.excludedSelf +
        s.excludedResolved +
        s.excludedInsufficientText +
        s.eligibleReports
    );

    assert.equal(s.eligibleReports, s.comparedReports);

    assert.equal(
        s.comparedReports,
        s.strongCandidates +
        s.possibleCandidates +
        s.manualReview +
        s.blocked +
        s.lowSimilarity
    );
});

test("generated comparisons remain finite and bounded", () => {
    const descriptions = [
        "The electric fan is broken.",
        "Guba ang bentilador.",
        "Guba ang electric fan.",
        "The water faucet is leaking.",
        "The classroom chair is damaged."
    ];

    const reports = Array.from(
        { length: 100 },
        (_, i) => report(`GENERATED-${i}`, {
            description: descriptions[i % descriptions.length],
            room: i % 3 === 0 ? "204" : "203"
        })
    );

    const result = detectDuplicates(target, reports);

    assert.equal(result.summary.comparedReports, 100);

    for (const item of result.comparisons) {
        for (const score of [
            item.score,
            item.textSimilarity,
            item.locationSimilarity,
            item.categorySimilarity
        ]) {
            assert.ok(Number.isFinite(score));
            assert.ok(score >= 0 && score <= 1);
        }

        assert.ok(
            Object.values(D).includes(item.decision)
        );
    }
});