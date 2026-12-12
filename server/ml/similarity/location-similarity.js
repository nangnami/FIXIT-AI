export const LOCATION_WEIGHTS = Object.freeze({
    building: 0.40,
    floor: 0.25,
    room: 0.35
});

const missingValues = new Set([
    "",
    "n/a",
    "na",
    "none",
    "unknown",
    "unspecified",
    "not applicable",
    "not specified",
    "-"
]);

const floorAliases = Object.freeze({
    "ground": "ground",
    "ground floor": "ground",
    "gf": "ground",
    "first": "1",
    "first floor": "1",
    "second": "2",
    "second floor": "2",
    "third": "3",
    "third floor": "3",
    "fourth": "4",
    "fourth floor": "4",
    "fifth": "5",
    "fifth floor": "5"
});

/**
 * Normalize a location field without changing
 * meaningful letters or numbers.
 */
export function normalizeLocationText(value) {
    if (value === null || value === undefined) {
        return "";
    }

    if (
        typeof value !== "string" &&
        typeof value !== "number"
    ) {
        throw new TypeError(
            "Location field must be a string or number."
        );
    }

    if (
        typeof value === "number" &&
        !Number.isFinite(value)
    ) {
        throw new TypeError(
            "Invalid numerical location field."
        );
    }

    const normalized = String(value)
        .normalize("NFKC")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

    if (missingValues.has(normalized)) {
        return "";
    }

    return normalized;
}

/**
 * Normalize building names conservatively.
 */
export function normalizeBuilding(value) {
    return normalizeLocationText(value)
        .replace(/\bbldg\.?(?=\s|$)/g, "building")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Normalize common floor representations.
 */
export function normalizeFloor(value) {
    let floor = normalizeLocationText(value);

    if (!floor) return "";

    // Remove repeated floor labels until stable.
    let previous;

    do {
        previous = floor;

        floor = floor
            .replace(/^floor(?:\s+|$)/, "")
            .replace(/(?:\s+|^)floor$/, "")
            .trim();

        floor = normalizeLocationText(floor);

    } while (floor !== previous);

    if (!floor) return "";

    if (Object.hasOwn(floorAliases, floor)) {
        return floorAliases[floor];
    }

    const numeric = floor.match(
        /^(\d+)(?:st|nd|rd|th)?$/
    );

    if (numeric) {
        return numeric[1].replace(/^0+(?=\d)/, "");
    }

    return floor;
}

/**
 * Normalize room labels while preserving
 * meaningful room identifiers.
 */
export function normalizeRoom(value) {
    let room = normalizeLocationText(value);

    if (!room) return "";

    // Strip recognized labels and hash prefixes
    // without removing meaningful room identifiers.
    let previous;

    do {
        previous = room;

        room = room
            .replace(
                /^(?:room|rm\.?)(?:\s+|(?=#)|$)/,
                ""
            )
            .replace(/^#\s*/, "")
            .trim();

        room = normalizeLocationText(room);

    } while (room !== previous);

    return room;
}

/**
 * Normalize the existing report location fields.
 */
export function normalizeLocation(location = {}) {
    if (
        !location ||
        typeof location !== "object" ||
        Array.isArray(location)
    ) {
        throw new TypeError(
            "Location must be an object."
        );
    }

    return {
        building: normalizeBuilding(location.building),
        floor: normalizeFloor(location.floor),
        room: normalizeRoom(location.room)
    };
}

/**
 * Compare one normalized location field.
 */
function compareField(a, b) {
    if (!a || !b) {
        return "unknown";
    }

    return a === b ? "match" : "conflict";
}

/**
 * Compare two structured report locations.
 *
 * Missing fields do not count as matches.
 * Explicit conflicts produce a zero score.
 *
 * A location score is evidence of proximity,
 * not proof of an identical maintenance incident.
 */
export function locationSimilarity(locationA, locationB) {
    const a = normalizeLocation(locationA);
    const b = normalizeLocation(locationB);

    const matches = {
        building: compareField(a.building, b.building),
        floor: compareField(a.floor, b.floor),
        room: compareField(a.room, b.room)
    };

    const matchedFields = [];
    const conflictingFields = [];
    const unknownFields = [];

    let score = 0;

    for (const field of Object.keys(LOCATION_WEIGHTS)) {
        if (matches[field] === "match") {
            matchedFields.push(field);
            score += LOCATION_WEIGHTS[field];
        } else if (matches[field] === "conflict") {
            conflictingFields.push(field);
        } else {
            unknownFields.push(field);
        }
    }

    const hasConflict = conflictingFields.length > 0;

    // Require building agreement before awarding
    // floor or room proximity points.
    if (
        hasConflict ||
        matches.building !== "match"
    ) {
        score = 0;
    }

    return {
        score: Number(score.toFixed(10)),
        hasConflict,
        exactMatch:
            !hasConflict &&
            matchedFields.length === 3,
        matchedFields,
        conflictingFields,
        unknownFields,
        normalizedA: a,
        normalizedB: b
    };
}