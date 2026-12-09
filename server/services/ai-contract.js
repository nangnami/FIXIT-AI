export const AI_CATEGORIES = Object.freeze([
    "Electrical",
    "Plumbing",
    "Furniture",
    "Structural",
    "Others"
]);

export const AI_PRIORITIES = Object.freeze([
    "Low",
    "Medium",
    "High"
]);

export function validateAIResult(result) {

    if (!result || typeof result !== "object") {
        throw new Error("Missing AI classification result.");
    }

    if (!AI_CATEGORIES.includes(result.category)) {
        throw new Error("Invalid AI category.");
    }

    if (!AI_PRIORITIES.includes(result.priority)) {
        throw new Error("Invalid AI priority.");
    }

    if (
        typeof result.reason !== "string" ||
        !result.reason.trim() ||
        result.reason.length > 2000
    ) {
        throw new Error("Invalid AI explanation.");
    }

    if (
        typeof result.provider !== "string" ||
        !result.provider.trim()
    ) {
        throw new Error("Missing AI provider.");
    }

    return {
        category: result.category,
        priority: result.priority,
        reason: result.reason.trim(),
        provider: result.provider.trim()
    };
}