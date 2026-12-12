/**
 * Validate a nonnegative sparse numerical vector.
 *
 * Keys represent feature indices.
 * Values represent feature weights.
 */
export function validateSparseVector(vector) {
    if (!(vector instanceof Map)) {
        throw new TypeError(
            "Vector must be a Map."
        );
    }

    for (const [index, weight] of vector) {
        if (
            !Number.isSafeInteger(index) ||
            index < 0
        ) {
            throw new TypeError(
                "Invalid vector feature index."
            );
        }

        if (
            typeof weight !== "number" ||
            !Number.isFinite(weight) ||
            weight < 0
        ) {
            throw new TypeError(
                "Invalid vector feature weight."
            );
        }
    }
}

/**
 * Find the largest feature weight.
 */
function getMaximumWeight(vector) {
    let maximum = 0;

    for (const weight of vector.values()) {
        maximum = Math.max(maximum, weight);
    }

    return maximum;
}

/**
 * Calculate the dot product of two sparse vectors.
 */
export function dotProduct(vectorA, vectorB) {
    validateSparseVector(vectorA);
    validateSparseVector(vectorB);

    const [smaller, larger] =
        vectorA.size <= vectorB.size
            ? [vectorA, vectorB]
            : [vectorB, vectorA];

    let result = 0;

    for (const [index, weight] of smaller) {
        result += weight * (larger.get(index) ?? 0);
    }

    if (!Number.isFinite(result)) {
        throw new RangeError(
            "Dot product exceeds numerical range."
        );
    }

    return result;
}

/**
 * Calculate the Euclidean magnitude of a sparse vector.
 */
export function vectorMagnitude(vector) {
    validateSparseVector(vector);

    let magnitude = 0;

    for (const weight of vector.values()) {
        magnitude = Math.hypot(magnitude, weight);
    }

    if (!Number.isFinite(magnitude)) {
        throw new RangeError(
            "Vector magnitude exceeds numerical range."
        );
    }

    return magnitude;
}

/**
 * Calculate cosine similarity between two
 * nonnegative sparse vectors.
 *
 * Both vectors must use the same feature vocabulary.
 *
 * Returns a value between 0 and 1.
 * Empty or zero-weight vectors return 0 by convention.
 */
export function cosineSimilarity(vectorA, vectorB) {
    validateSparseVector(vectorA);
    validateSparseVector(vectorB);

    const scaleA = getMaximumWeight(vectorA);
    const scaleB = getMaximumWeight(vectorB);

    if (scaleA === 0 || scaleB === 0) {
        return 0;
    }

    // Scale weights before calculating norms
    // to reduce overflow and underflow risks.
    let squaredA = 0;
    let squaredB = 0;

    for (const weight of vectorA.values()) {
        squaredA += (weight / scaleA) ** 2;
    }

    for (const weight of vectorB.values()) {
        squaredB += (weight / scaleB) ** 2;
    }

    let dot = 0;

    if (vectorA.size <= vectorB.size) {
        for (const [index, weight] of vectorA) {
            dot +=
                (weight / scaleA) *
                ((vectorB.get(index) ?? 0) / scaleB);
        }
    } else {
        for (const [index, weight] of vectorB) {
            dot +=
                (weight / scaleB) *
                ((vectorA.get(index) ?? 0) / scaleA);
        }
    }

    const similarity =
        dot / (Math.sqrt(squaredA) * Math.sqrt(squaredB));

    // Protect against floating-point rounding errors.
    return Math.max(0, Math.min(1, similarity));
}