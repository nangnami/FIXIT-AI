import test from "node:test";
import assert from "node:assert/strict";

import {
    normalizeLocation,
    locationSimilarity
} from "../../server/ml/similarity/location-similarity.js";

import {
    detectDuplicates
} from "../../server/ml/duplicates/duplicate-detector.js";

/*
 * Permanent regression coverage for the location
 * normalization issues identified in Step 3.8.11.1.
 *
 * These are deterministic technical tests, not
 * measurements of real-world duplicate accuracy.
 */

const normalizationCases = [
    ["building", "Engineering Bldg.", "engineering building"],
    ["building", " ENGINEERING BUILDING ", "engineering building"],
    ["building", "N/A", ""],

    ["floor", "2nd Floor", "2"],
    ["floor", "Floor 2", "2"],
    ["floor", "Second Floor", "2"],
    ["floor", "GF", "ground"],
    ["floor", "02", "2"],
    ["floor", "Unknown", ""],
    ["floor", "Floor Unknown", ""],
    ["floor", "Floor N/A", ""],
    ["floor", "Unknown Floor", ""],

    ["room", "Room 203", "203"],
    ["room", "Rm. 203", "203"],
    ["room", "#203", "203"],
    ["room", "Room #203", "203"],
    ["room", "Room#203", "203"],
    ["room", "Rm.#203", "203"],
    ["room", "Room 203-A", "203-a"],
    ["room", "Room 0203", "0203"],
    ["room", "N/A", ""],
    ["room", "Room N/A", ""],
    ["room", "Room Unknown", ""],
    ["room", "Room None", ""],
    ["room", "Room -", ""],
    ["room", "#N/A", ""],
    ["room", "Room Room 203", "203"],
    ["floor", "Floor Floor 2", "2"],
    ["room", 203, "203"],
    ["room", null, ""],

    ["room", "Roommate Office", "roommate office"],
    ["room", "Room203", "room203"],
    ["room", "RM203", "rm203"],
    ["room", "Room 203-B", "203-b"],
    ["room", "Room 002", "002"],
    ["room", "Room # Room #203", "203"],
    ["room", "Room", ""],
    ["room", "Rm.", ""],
    ["room", "Room Not Applicable", ""],

    ["floor", "Floor Unknown Floor", ""],
    ["floor", "Floor Floor Floor 2", "2"],
    ["floor", "Floor GF", "ground"],
    ["floor", "Floor B2", "b2"],
    ["floor", "Floor", ""],
    ["floor", "Floor Not Specified", ""]
];

for (const [field, input, expected] of normalizationCases) {
    test(
        `normalization regression: ${field} ${JSON.stringify(input)}`,
        () => {
            const original = Object.freeze({
                [field]: input
            });

            const normalized = normalizeLocation(original);

            assert.equal(normalized[field], expected);

            // Normalization must be idempotent.
            assert.deepEqual(
                normalizeLocation(normalized),
                normalized
            );

            assert.deepEqual(
                normalizeLocation(
                    normalizeLocation(normalized)
                ),
                normalized
            );

            // Input must remain unchanged.
            assert.equal(original[field], input);
        }
    );
}

const baseLocation = Object.freeze({
    building: "Engineering Building",
    floor: "2nd Floor",
    room: "Room 203"
});

const baseReport = Object.freeze({
    ...baseLocation,
    title: "Broken classroom fan",
    description: "Electric fan stopped rotating.",
    category_name: "Electrical",
    ai_category_name: null,
    status: "Pending"
});

const comparisonCases = [
    ["exact location", {}, 1, false],

    ["compact room hash",
        { room: "Room#203" }, 1, false],

    ["compact room abbreviation",
        { room: "Rm.#203" }, 1, false],

    ["repeated room prefix",
        { room: "Room Room 203" }, 1, false],

    ["repeated floor prefix",
        { floor: "Floor Floor 2" }, 1, false],

    ["missing room placeholder",
        { room: "Room N/A" }, 0.65, false],

    ["missing floor placeholder",
        { floor: "Floor Unknown" }, 0.75, false],

    ["missing room and floor",
        {
            room: "Room Unknown",
            floor: "Floor N/A"
        }, 0.40, false],

    ["missing building",
        { building: "N/A" }, 0, false],

    ["different building",
        { building: "Science Building" }, 0, true],

    ["different floor",
        { floor: "3rd Floor" }, 0, true],

    ["different room",
        { room: "Room 204" }, 0, true],

    ["distinct leading zero",
        { room: "Room 0203" }, 0, true],

    ["distinct room suffix",
        { room: "Room 203-A" }, 0, true],

    ["numeric room",
        { room: 203 }, 1, false],

    ["null room",
        { room: null }, 0.65, false]
];

for (const [
    name,
    changes,
    expectedScore,
    expectedConflict
] of comparisonCases) {

    test(`location comparison regression: ${name}`, () => {
        const a = baseLocation;

        const b = Object.freeze({
            ...baseLocation,
            ...changes
        });

        const direct = locationSimilarity(a, b);

        assert.equal(direct.score, expectedScore);
        assert.equal(direct.hasConflict, expectedConflict);

        const repeated = locationSimilarity(
            normalizeLocation(a),
            normalizeLocation(b)
        );

        assert.deepEqual(repeated, direct);

        const reversed = locationSimilarity(b, a);

        assert.equal(reversed.score, expectedScore);
        assert.equal(reversed.hasConflict, expectedConflict);

        assert.deepEqual(
            reversed.normalizedA,
            direct.normalizedB
        );

        assert.deepEqual(
            reversed.normalizedB,
            direct.normalizedA
        );

        assert.equal(
            direct.exactMatch,
            expectedScore === 1 && !expectedConflict
        );

        if (expectedConflict) {
            assert.ok(direct.conflictingFields.length > 0);
        } else {
            assert.equal(direct.conflictingFields.length, 0);
        }
    });

    test(`detector location regression: ${name}`, () => {
        const target = Object.freeze({
            ...baseReport,
            id: "REGRESSION-A"
        });

        const candidate = Object.freeze({
            ...baseReport,
            ...changes,
            id: "REGRESSION-B"
        });

        const before = JSON.stringify({
            target,
            candidate
        });

        const direct = locationSimilarity(
            target,
            candidate
        );

        const result = detectDuplicates(
            target,
            [candidate]
        );

        assert.equal(result.comparisons.length, 1);

        const comparison = result.comparisons[0];

        assert.equal(
            comparison.locationSimilarity,
            expectedScore
        );

        assert.equal(
            comparison.location.hasConflict,
            expectedConflict
        );

        assert.deepEqual(comparison.location, direct);

        assert.equal(
            comparison.requiresHumanVerification,
            true
        );

        assert.equal(
            result.requiresHumanVerification,
            true
        );

        if (expectedConflict) {
            assert.equal(comparison.decision, "Blocked");
            assert.equal(comparison.isCandidate, false);
            assert.equal(result.candidates.length, 0);

        } else if (expectedScore < 0.65) {
            assert.equal(comparison.decision, "Manual Review");
            assert.equal(comparison.isCandidate, false);
            assert.equal(result.candidates.length, 0);

        } else {
            assert.equal(
                comparison.decision,
                "Strong Potential Duplicate"
            );

            assert.equal(comparison.isCandidate, true);
            assert.equal(result.candidates.length, 1);
        }

        assert.equal(
            JSON.stringify({ target, candidate }),
            before
        );
    });
}

const invalidValues = [
    ["object", {}],
    ["array", []],
    ["boolean", true],
    ["NaN", NaN],
    ["Infinity", Infinity]
];

for (const [name, value] of invalidValues) {

    test(`invalid target location rejected: ${name}`, () => {
        assert.throws(
            () => detectDuplicates(
                {
                    ...baseReport,
                    id: "REGRESSION-A",
                    room: value
                },
                []
            ),
            TypeError
        );
    });

    test(`invalid candidate location rejected: ${name}`, () => {
        assert.throws(
            () => detectDuplicates(
                {
                    ...baseReport,
                    id: "REGRESSION-A"
                },
                [{
                    ...baseReport,
                    id: "REGRESSION-B",
                    floor: value
                }]
            ),
            TypeError
        );
    });
}
