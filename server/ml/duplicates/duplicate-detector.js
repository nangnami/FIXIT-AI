import {
    preprocessText
} from "../preprocessing/text-preprocessor.js";

import {
    TfidfVectorizer
} from "../features/tfidf.js";

import {
    cosineSimilarity
} from "../similarity/cosine-similarity.js";



import {
    calculateDuplicateScore,
    validateDuplicateConfig,
    categorySimilarity,
    DUPLICATE_DECISIONS
} from "../similarity/duplicate-scoring.js";

export const DUPLICATE_DETECTOR_VERSION =
    "duplicate-detector-v0.1";

export const ACTIVE_REPORT_STATUSES = Object.freeze([
    "Pending",
    "In Progress"
]);

export const DEFAULT_DETECTOR_CONFIG = Object.freeze({
    limit: 5,
    minimumUniqueTokens: 2,
    normalizeVocabulary: true,
    removeStopWords: true,
    includeBigrams: false,
    normalizeVectors: true
});

function validateOptions(options = {}) {
    if (
        !options ||
        typeof options !== "object" ||
        Array.isArray(options)
    ) {
        throw new TypeError(
            "Detector options must be an object."
        );
    }

    const allowed = [
        ...Object.keys(DEFAULT_DETECTOR_CONFIG),
        "scoring"
    ];

    for (const key of Object.keys(options)) {
        if (!allowed.includes(key)) {
            throw new TypeError(
                `Unknown detector option: ${key}`
            );
        }
    }

    const config = {
        ...DEFAULT_DETECTOR_CONFIG,
        ...options
    };

    if (
        !Number.isSafeInteger(config.limit) ||
        config.limit < 1 ||
        config.limit > 100
    ) {
        throw new RangeError(
            "Result limit must be between 1 and 100."
        );
    }

    if (
        !Number.isSafeInteger(
            config.minimumUniqueTokens
        ) ||
        config.minimumUniqueTokens < 2
    ) {
        throw new RangeError(
            "Minimum unique tokens must be at least two."
        );
    }

    for (const key of [
        "normalizeVocabulary",
        "removeStopWords",
        "includeBigrams",
        "normalizeVectors"
    ]) {
        if (typeof config[key] !== "boolean") {
            throw new TypeError(
                `${key} must be a boolean.`
            );
        }
    }

    config.scoring = validateDuplicateConfig(
        config.scoring
    );

    return Object.freeze(config);
}

function readText(value, field) {
    if (value === null || value === undefined) {
        return "";
    }

    if (typeof value !== "string") {
        throw new TypeError(
            `${field} must be a string.`
        );
    }

    return value.trim();
}

function readIdentity(report) {
    if (
        !report ||
        typeof report !== "object" ||
        Array.isArray(report)
    ) {
        throw new TypeError(
            "Report must be an object."
        );
    }

    const id = readText(
        report.id,
        "Report ID"
    );

    if (!id) {
        throw new Error("Report ID is required.");
    }

    const status = readText(
        report.status,
        "Report status"
    );

    if (
        ![
            ...ACTIVE_REPORT_STATUSES,
            "Resolved"
        ].includes(status)
    ) {
        throw new RangeError(
            `Invalid report status: ${status}`
        );
    }

    return { id, status };
}

function prepareReport(report, config) {
    const identity = readIdentity(report);

    const title = readText(
        report.title,
        "Report title"
    );

    const description = readText(
        report.description,
        "Report description"
    );

    const officialCategory = readText(
        report.category_name,
        "Official category"
    );

    const aiCategory = readText(
        report.ai_category_name,
        "AI category"
    );

    const officialKnown =
        categorySimilarity(
            officialCategory,
            officialCategory
        ).agreement === "match";

    const aiKnown =
        categorySimilarity(
            aiCategory,
            aiCategory
        ).agreement === "match";

    const category = officialKnown
        ? officialCategory
        : aiKnown
            ? aiCategory
            : null;

    const categorySource = officialKnown
        ? "official"
        : aiKnown
            ? "ai"
            : "unknown";

    const text = `${title} ${description}`.trim();

    const preprocessing = {
        normalizeVocabulary:
            config.normalizeVocabulary,

        removeStopWords:
            config.removeStopWords
    };

    const tokens = preprocessText(text, {
        ...preprocessing,
        includeBigrams: false
    });

    const features = preprocessText(text, {
        ...preprocessing,
        includeBigrams:
            config.includeBigrams
    });

    const location = {
        building: report.building,
        floor: report.floor,
        room: report.room
    };

    // Validate raw location fields without normalizing them.
    // The location similarity module owns normalization.
    for (const value of Object.values(location)) {
        if (value === null || value === undefined) {
            continue;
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
    }

    return {
        ...identity,

        reportNumber: readText(
            report.report_number,
            "Report number"
        ),

        category,
        categorySource,
        location,
        features,

        uniqueTokens:
            new Set(tokens).size
    };
}

function rankResults(a, b) {
    return (
        b.score - a.score ||
        b.textSimilarity - a.textSimilarity ||
        b.locationSimilarity - a.locationSimilarity ||
        (a.reportId < b.reportId
            ? -1
            : a.reportId > b.reportId
                ? 1
                : 0)
    );
}

export function detectDuplicates(
    targetReport,
    existingReports,
    options = {}
) {
    const config = validateOptions(options);

    if (!Array.isArray(existingReports)) {
        throw new TypeError(
            "Existing reports must be an array."
        );
    }

    const target = prepareReport(
        targetReport,
        config
    );

    const summary = {
        totalExistingReports:
            existingReports.length,

        excludedSelf: 0,
        excludedResolved: 0,
        excludedInsufficientText: 0,

        eligibleReports: 0,
        comparedReports: 0,

        strongCandidates: 0,
        possibleCandidates: 0,
        manualReview: 0,
        blocked: 0,
        lowSimilarity: 0
    };

    const result = {
        version: DUPLICATE_DETECTOR_VERSION,
        targetReportId: target.id,

        status: "Completed",
        reason: "",

        requiresHumanVerification: true,

        candidates: [],
        comparisons: [],

        vectorizer: {
            documentCount: 0,
            vocabularySize: 0
        },

        summary,
        config
    };

    if (
        !ACTIVE_REPORT_STATUSES.includes(
            target.status
        )
    ) {
        result.status = "Not Eligible";
        result.reason =
            "Target report is not active.";

        return result;
    }

    if (
        target.uniqueTokens <
        config.minimumUniqueTokens
    ) {
        result.status = "Manual Review";
        result.reason =
            "Target report has insufficient text.";

        return result;
    }

    const eligible = [];
    const seenIds = new Set();

    for (const report of existingReports) {
        const identity = readIdentity(report);

        if (seenIds.has(identity.id)) {
            throw new Error(
                `Repeated existing report ID: ${identity.id}`
            );
        }

        seenIds.add(identity.id);

        if (identity.id === target.id) {
            summary.excludedSelf++;
            continue;
        }

        if (
            !ACTIVE_REPORT_STATUSES.includes(
                identity.status
            )
        ) {
            summary.excludedResolved++;
            continue;
        }

        const prepared = prepareReport(
            report,
            config
        );

        if (
            prepared.uniqueTokens <
            config.minimumUniqueTokens
        ) {
            summary.excludedInsufficientText++;
            continue;
        }

        eligible.push(prepared);
    }

    summary.eligibleReports = eligible.length;

    if (!eligible.length) {
        result.reason =
            "No eligible existing reports.";

        return result;
    }

    // Stable ordering for reproducible comparisons.
    eligible.sort((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    );

    const vectorizer = new TfidfVectorizer();

    const vectors = vectorizer.fitTransform(
        [
            target.features,
            ...eligible.map(report => report.features)
        ],
        {
            normalize: config.normalizeVectors
        }
    );

    result.vectorizer = vectorizer.getInfo();

    const targetVector = vectors[0];

    for (let i = 0; i < eligible.length; i++) {
        const report = eligible[i];

        const textSimilarity = cosineSimilarity(
            targetVector,
            vectors[i + 1]
        );

        const scoring = calculateDuplicateScore({
            textSimilarity,

            locationA: target.location,
            locationB: report.location,

            categoryA: target.category,
            categoryB: report.category
        }, config.scoring);

        const comparison = {
            reportId: report.id,
            reportNumber: report.reportNumber,
            reportStatus: report.status,

            targetCategorySource:
                target.categorySource,

            candidateCategorySource:
                report.categorySource,

            ...scoring
        };

        result.comparisons.push(comparison);

        summary.comparedReports++;

        switch (scoring.decision) {
            case DUPLICATE_DECISIONS.STRONG:
                summary.strongCandidates++;
                break;

            case DUPLICATE_DECISIONS.POSSIBLE:
                summary.possibleCandidates++;
                break;

            case DUPLICATE_DECISIONS.MANUAL_REVIEW:
                summary.manualReview++;
                break;

            case DUPLICATE_DECISIONS.BLOCKED:
                summary.blocked++;
                break;

            case DUPLICATE_DECISIONS.LOW:
                summary.lowSimilarity++;
                break;
        }
    }

    result.comparisons.sort(rankResults);

    result.candidates = result.comparisons
        .filter(item => item.isCandidate)
        .slice(0, config.limit);

    result.reason = result.candidates.length
        ? "Potential duplicates require human verification."
        : "No candidates met the configured criteria.";

    return result;
}