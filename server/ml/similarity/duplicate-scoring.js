import {
    locationSimilarity
} from "./location-similarity.js";

export const DUPLICATE_SCORING_VERSION =
    "duplicate-scoring-v0.1";

export const DEFAULT_DUPLICATE_CONFIG = Object.freeze({
    textWeight: 0.70,
    locationWeight: 0.20,
    categoryWeight: 0.10,

    minimumTextSimilarity: 0.40,
    minimumLocationSimilarity: 0.65,

    possibleThreshold: 0.65,
    strongThreshold: 0.85
});

export const DUPLICATE_DECISIONS = Object.freeze({
    BLOCKED: "Blocked",
    LOW: "Low Similarity",
    MANUAL_REVIEW: "Manual Review",
    POSSIBLE: "Possible Related Report",
    STRONG: "Strong Potential Duplicate"
});

const validCategories = new Set([
    "electrical",
    "plumbing",
    "furniture",
    "structural",
    "others"
]);

function validateScore(value, name) {
    if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 1
    ) {
        throw new RangeError(
            `${name} must be between 0 and 1.`
        );
    }

    return value;
}

export function validateDuplicateConfig(options = {}) {
    if (
        !options ||
        typeof options !== "object" ||
        Array.isArray(options)
    ) {
        throw new TypeError(
            "Duplicate configuration must be an object."
        );
    }

    for (const key of Object.keys(options)) {
        if (!Object.hasOwn(DEFAULT_DUPLICATE_CONFIG, key)) {
            throw new TypeError(
                `Unknown configuration option: ${key}`
            );
        }
    }

    const config = {
        ...DEFAULT_DUPLICATE_CONFIG,
        ...options
    };

    for (const [key, value] of Object.entries(config)) {
        validateScore(value, key);
    }

    const total =
        config.textWeight +
        config.locationWeight +
        config.categoryWeight;

    if (Math.abs(total - 1) > 1e-10) {
        throw new RangeError(
            "Duplicate scoring weights must sum to 1."
        );
    }

    if (config.textWeight <= 0) {
        throw new RangeError(
            "Text weight must be greater than zero."
        );
    }

    if (
        config.possibleThreshold >=
        config.strongThreshold
    ) {
        throw new RangeError(
            "Possible threshold must be below strong threshold."
        );
    }

    if (
        config.minimumTextSimilarity <= 0 ||
        config.minimumLocationSimilarity <= 0 ||
        config.possibleThreshold <= 0
    ) {
        throw new RangeError(
            "Minimum thresholds must be greater than zero."
        );
    }

    return Object.freeze(config);
}

function normalizeCategory(value) {
    if (value === null || value === undefined) {
        return "";
    }

    if (typeof value !== "string") {
        throw new TypeError(
            "Category must be a string."
        );
    }

    const category = value
        .normalize("NFKC")
        .trim()
        .toLowerCase();

    if (
        category === "" ||
        category === "unknown" ||
        category === "n/a"
    ) {
        return "";
    }

    if (!validCategories.has(category)) {
        throw new RangeError(
            `Invalid maintenance category: ${value}`
        );
    }

    return category;
}

export function categorySimilarity(categoryA, categoryB) {
    const a = normalizeCategory(categoryA);
    const b = normalizeCategory(categoryB);

    if (!a || !b) {
        return {
            score: 0,
            agreement: "unknown"
        };
    }

    return {
        score: a === b ? 1 : 0,
        agreement: a === b ? "match" : "different"
    };
}

export function calculateDuplicateScore(
    input,
    options = {}
) {
    if (
        !input ||
        typeof input !== "object" ||
        Array.isArray(input)
    ) {
        throw new TypeError(
            "Duplicate scoring input must be an object."
        );
    }

    const config = validateDuplicateConfig(options);

    const textScore = validateScore(
        input.textSimilarity,
        "Text similarity"
    );

    const location = locationSimilarity(
        input.locationA ?? {},
        input.locationB ?? {}
    );

    const category = categorySimilarity(
        input.categoryA,
        input.categoryB
    );

    const contributions = {
        text: textScore * config.textWeight,
        location:
            location.score * config.locationWeight,
        category:
            category.score * config.categoryWeight
    };

    const rawScore = Math.min(
        1,
        Math.max(
            0,
            contributions.text +
            contributions.location +
            contributions.category
        )
    );

    let decision;
    let reason;

    const tolerance = 1e-12;

    if (location.hasConflict) {
        decision = DUPLICATE_DECISIONS.BLOCKED;
        reason = "Explicit location conflict.";
    } else if (
        textScore + tolerance <
        config.minimumTextSimilarity
    ) {
        decision = DUPLICATE_DECISIONS.LOW;
        reason = "Insufficient textual similarity.";
    } else if (
        location.score + tolerance <
        config.minimumLocationSimilarity
    ) {
        decision = DUPLICATE_DECISIONS.MANUAL_REVIEW;
        reason = "Insufficient location evidence.";
    } else if (
        rawScore + tolerance >= config.strongThreshold
    ) {
        decision = DUPLICATE_DECISIONS.STRONG;
        reason = "High combined similarity.";
    } else if (
        rawScore + tolerance >= config.possibleThreshold
    ) {
        decision = DUPLICATE_DECISIONS.POSSIBLE;
        reason = "Moderate combined similarity.";
    } else {
        decision = DUPLICATE_DECISIONS.LOW;
        reason = "Combined similarity below threshold.";
    }

    return {
        version: DUPLICATE_SCORING_VERSION,

        score: Number(rawScore.toFixed(10)),

        textSimilarity: textScore,
        locationSimilarity: location.score,
        categorySimilarity: category.score,

        contributions,
        location,
        category,

        decision,
        reason,

        isCandidate:
            decision === DUPLICATE_DECISIONS.STRONG ||
            decision === DUPLICATE_DECISIONS.POSSIBLE,

        requiresHumanVerification: true,

        config
    };
}