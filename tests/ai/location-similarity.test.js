import test from "node:test";
import assert from "node:assert/strict";

import {
    LOCATION_WEIGHTS,
    normalizeLocationText,
    normalizeBuilding,
    normalizeFloor,
    normalizeRoom,
    normalizeLocation,
    locationSimilarity
} from "../../server/ml/similarity/location-similarity.js";

const reference = Object.freeze({
    building: "Main Academic Building",
    floor: "2nd Floor",
    room: "Room 203"
});

test("location weights sum to one", () => {
    const total = Object.values(LOCATION_WEIGHTS)
        .reduce((sum, weight) => sum + weight, 0);

    assert.ok(Math.abs(total - 1) < 1e-10);
});

test("location weights cannot be modified", () => {
    assert.ok(Object.isFrozen(LOCATION_WEIGHTS));
});

test("normalizes capitalization and whitespace", () => {
    assert.equal(
        normalizeLocationText("  MAIN   Academic  "),
        "main academic"
    );
});

test("normalizes Unicode compatibility characters", () => {
    assert.equal(
        normalizeLocationText("\uFF12\uFF10\uFF13"),
        "203"
    );
});

test("normalizes missing location values", () => {
    for (const value of [
        null, undefined, "", " ", "N/A", "NA",
        "None", "Unknown", "Unspecified",
        "Not Applicable", "Not Specified", "-"
    ]) {
        assert.equal(normalizeLocationText(value), "");
    }
});

test("rejects invalid location field types", () => {
    for (const value of [
        true, false, [], {}, NaN, Infinity, -Infinity
    ]) {
        assert.throws(
            () => normalizeLocationText(value),
            TypeError
        );
    }
});

test("normalizes building abbreviations", () => {
    for (const value of [
        "Main Academic Building",
        "Main Academic Bldg",
        "MAIN ACADEMIC BLDG.",
        " Main   Academic   Bldg. "
    ]) {
        assert.equal(
            normalizeBuilding(value),
            "main academic building"
        );
    }
});

test("preserves distinct building identifiers", () => {
    assert.notEqual(
        normalizeBuilding("Building A"),
        normalizeBuilding("Building B")
    );
});

test("normalizes numerical floor formats", () => {
    for (const value of [
        2, "2", "02", "2nd",
        "2nd Floor", "Floor 2", "Second Floor"
    ]) {
        assert.equal(normalizeFloor(value), "2");
    }
});

test("normalizes written floor names", () => {
    const floors = [
        ["First Floor", "1"],
        ["Second Floor", "2"],
        ["Third Floor", "3"],
        ["Fourth Floor", "4"],
        ["Fifth Floor", "5"]
    ];

    for (const [input, expected] of floors) {
        assert.equal(normalizeFloor(input), expected);
    }
});

test("normalizes ground floor aliases", () => {
    for (const value of ["Ground", "Ground Floor", "GF"]) {
        assert.equal(normalizeFloor(value), "ground");
    }
});

test("ground and first floor remain distinct", () => {
    assert.notEqual(
        normalizeFloor("Ground Floor"),
        normalizeFloor("First Floor")
    );
});

test("preserves unrecognized floor identifiers", () => {
    assert.equal(
        normalizeFloor("Mezzanine"),
        "mezzanine"
    );

    assert.equal(
        normalizeFloor("Basement"),
        "basement"
    );
});

test("normalizes common room formats", () => {
    for (const value of [
        203, "203", "Room 203",
        "Rm. 203", "#203", "Room # 203"
    ]) {
        assert.equal(normalizeRoom(value), "203");
    }
});

test("preserves room suffixes", () => {
    assert.equal(normalizeRoom("Room 203A"), "203a");

    assert.notEqual(
        normalizeRoom("Room 203A"),
        normalizeRoom("Room 203B")
    );
});

test("preserves leading zeros in room identifiers", () => {
    assert.equal(normalizeRoom("Room 0203"), "0203");

    assert.notEqual(
        normalizeRoom("Room 0203"),
        normalizeRoom("Room 203")
    );
});

test("normalizes complete structured locations", () => {
    assert.deepEqual(
        normalizeLocation(reference),
        {
            building: "main academic building",
            floor: "2",
            room: "203"
        }
    );
});

test("normalizes empty location objects", () => {
    assert.deepEqual(
        normalizeLocation({}),
        { building: "", floor: "", room: "" }
    );
});

test("rejects invalid location objects", () => {
    for (const value of [null, [], "location", 123, true]) {
        assert.throws(
            () => normalizeLocation(value),
            TypeError
        );
    }
});

test("exact location receives maximum score", () => {
    const result = locationSimilarity(reference, reference);

    assert.equal(result.score, 1);
    assert.equal(result.exactMatch, true);
    assert.equal(result.hasConflict, false);

    assert.deepEqual(
        result.matchedFields,
        ["building", "floor", "room"]
    );
});

test("alternative formatting receives maximum score", () => {
    const result = locationSimilarity(reference, {
        building: "Main Academic Bldg.",
        floor: "Second Floor",
        room: "Rm. 203"
    });

    assert.equal(result.score, 1);
    assert.equal(result.exactMatch, true);
});

test("different building produces explicit conflict", () => {
    const result = locationSimilarity(reference, {
        ...reference,
        building: "Engineering Building"
    });

    assert.equal(result.score, 0);
    assert.equal(result.hasConflict, true);
    assert.deepEqual(result.conflictingFields, ["building"]);
});

test("different floor produces explicit conflict", () => {
    const result = locationSimilarity(reference, {
        ...reference,
        floor: "3rd Floor"
    });

    assert.equal(result.score, 0);
    assert.equal(result.hasConflict, true);
    assert.deepEqual(result.conflictingFields, ["floor"]);
});

test("different room produces explicit conflict", () => {
    const result = locationSimilarity(reference, {
        ...reference,
        room: "Room 204"
    });

    assert.equal(result.score, 0);
    assert.equal(result.hasConflict, true);
    assert.deepEqual(result.conflictingFields, ["room"]);
});

test("multiple conflicting fields are preserved", () => {
    const result = locationSimilarity(reference, {
        building: "Engineering Building",
        floor: "3rd Floor",
        room: "Room 305"
    });

    assert.equal(result.score, 0);

    assert.deepEqual(
        result.conflictingFields,
        ["building", "floor", "room"]
    );
});

test("missing room receives partial score", () => {
    const result = locationSimilarity(reference, {
        ...reference,
        room: null
    });

    assert.equal(result.score, 0.65);
    assert.equal(result.hasConflict, false);
    assert.equal(result.exactMatch, false);
    assert.deepEqual(result.unknownFields, ["room"]);
});

test("missing floor receives partial score", () => {
    const result = locationSimilarity(reference, {
        ...reference,
        floor: ""
    });

    assert.equal(result.score, 0.75);
    assert.equal(result.hasConflict, false);
    assert.deepEqual(result.unknownFields, ["floor"]);
});

test("building-only match receives building weight", () => {
    const result = locationSimilarity(reference, {
        building: reference.building
    });

    assert.equal(result.score, 0.40);
    assert.equal(result.exactMatch, false);

    assert.deepEqual(
        result.unknownFields,
        ["floor", "room"]
    );
});

test("missing building prevents location score", () => {
    const result = locationSimilarity(reference, {
        floor: reference.floor,
        room: reference.room
    });

    assert.equal(result.score, 0);
    assert.equal(result.hasConflict, false);
    assert.deepEqual(result.unknownFields, ["building"]);
});

test("two unknown locations are not considered identical", () => {
    const result = locationSimilarity({}, {});

    assert.equal(result.score, 0);
    assert.equal(result.exactMatch, false);
    assert.equal(result.hasConflict, false);

    assert.deepEqual(
        result.unknownFields,
        ["building", "floor", "room"]
    );
});

test("missing room placeholders do not create conflicts", () => {
    const result = locationSimilarity(reference, {
        ...reference,
        room: "N/A"
    });

    assert.equal(result.score, 0.65);
    assert.equal(result.hasConflict, false);
});

test("location similarity is symmetric", () => {
    const alternative = {
        building: reference.building,
        floor: "Second Floor",
        room: null
    };

    const forward = locationSimilarity(
        reference, alternative
    );

    const reverse = locationSimilarity(
        alternative, reference
    );

    assert.equal(forward.score, reverse.score);
    assert.equal(forward.hasConflict, reverse.hasConflict);

    assert.deepEqual(
        forward.matchedFields,
        reverse.matchedFields
    );

    assert.deepEqual(
        forward.unknownFields,
        reverse.unknownFields
    );
});

test("location comparison does not mutate input objects", () => {
    const a = { ...reference };
    const b = { ...reference, room: "Room 204" };

    const originalA = { ...a };
    const originalB = { ...b };

    locationSimilarity(a, b);

    assert.deepEqual(a, originalA);
    assert.deepEqual(b, originalB);
});

test("location scores remain finite and bounded", () => {
    const locations = [
        reference,
        {},
        { building: reference.building },
        { ...reference, room: null },
        { ...reference, floor: null },
        { ...reference, building: null },
        { ...reference, room: "Room 204" },
        { ...reference, floor: "3rd Floor" }
    ];

    for (const a of locations) {
        for (const b of locations) {
            const result = locationSimilarity(a, b);

            assert.ok(Number.isFinite(result.score));
            assert.ok(result.score >= 0);
            assert.ok(result.score <= 1);

            if (result.hasConflict) {
                assert.equal(result.score, 0);
            }

            const fieldCount =
                result.matchedFields.length +
                result.conflictingFields.length +
                result.unknownFields.length;

            assert.equal(fieldCount, 3);
        }
    }
});