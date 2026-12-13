import { join } from "node:path";

import {
    REVIEW_ROOT,
    REVIEWERS
} from "./config.js";

export const STAGE1_ANSWER_FIELDS = Object.freeze([
    "Observed Relationship",
    "Evidence Sufficiency",
    "Location Consistency",
    "Natural Language A",
    "Natural Language B",
    "Reviewer Notes"
]);

export const STAGE2_ANSWER_FIELDS = Object.freeze([
    "Reviewed Incident Identity",
    "Review Decision",
    "Reviewer Notes"
]);

export const STAGE1_IMMUTABLE_FIELDS = Object.freeze([
    "Pair ID",
    "Report A ID",
    "Report A Title",
    "Report A Description",
    "Report A Building",
    "Report A Floor",
    "Report A Room",
    "Report A Category",
    "Report A AI Category",
    "Report A Status",
    "Report B ID",
    "Report B Title",
    "Report B Description",
    "Report B Building",
    "Report B Floor",
    "Report B Room",
    "Report B Category",
    "Report B AI Category",
    "Report B Status"
]);

export const STAGE2_IMMUTABLE_FIELDS = Object.freeze([
    "Pair ID",
    "Synthetic Incident Context"
]);

export const STAGE1_HEADERS = Object.freeze([
    ...STAGE1_IMMUTABLE_FIELDS,
    ...STAGE1_ANSWER_FIELDS
]);

export const STAGE2_HEADERS = Object.freeze([
    ...STAGE2_IMMUTABLE_FIELDS,
    ...STAGE2_ANSWER_FIELDS
]);

const DATASETS = Object.freeze({
    original: Object.freeze({
        prefix: "duplicate",
        directory: REVIEW_ROOT,
        expectedRows: 180
    }),

    active: Object.freeze({
        prefix: "active-status",
        directory: join(REVIEW_ROOT, "active-status"),
        expectedRows: 30
    })
});

function validateReviewer(reviewerId) {
    if (
        !Number.isInteger(reviewerId) ||
        ![1, 2].includes(reviewerId) ||
        !Object.hasOwn(REVIEWERS, reviewerId)
    ) {
        throw new Error("Invalid reviewer identity.");
    }
}

function validateDataset(dataset) {
    if (
        typeof dataset !== "string" ||
        !Object.hasOwn(DATASETS, dataset)
    ) {
        throw new Error("Invalid worksheet dataset.");
    }
}

function validateStage(stage) {
    if (stage !== 1 && stage !== 2) {
        throw new Error("Invalid review stage.");
    }
}

const registry = new Map();

for (const reviewerId of [1, 2]) {
    for (const dataset of ["original", "active"]) {
        for (const stage of [1, 2]) {
            const definition = DATASETS[dataset];

            const context = stage === 2
                ? "-context"
                : "";

            const filename =
                `${definition.prefix}${context}` +
                `-reviewer-${reviewerId}.csv`;

            const key =
                `${reviewerId}:${dataset}:${stage}`;

            registry.set(
                key,
                Object.freeze({
                    key,
                    reviewerId,
                    dataset,
                    stage,
                    filename,

                    filePath: join(
                        definition.directory,
                        filename
                    ),

                    expectedRows:
                        definition.expectedRows,

                    headers: stage === 1
                        ? STAGE1_HEADERS
                        : STAGE2_HEADERS,

                    immutableFields: stage === 1
                        ? STAGE1_IMMUTABLE_FIELDS
                        : STAGE2_IMMUTABLE_FIELDS,

                    answerFields: stage === 1
                        ? STAGE1_ANSWER_FIELDS
                        : STAGE2_ANSWER_FIELDS
                })
            );
        }
    }
}

// Internal server-side lookup only.
// Do not expose this function directly through an API.

export function getWorksheetDefinition(
    reviewerId,
    dataset,
    stage
) {
    validateReviewer(reviewerId);
    validateDataset(dataset);
    validateStage(stage);

    const key = `${reviewerId}:${dataset}:${stage}`;

    const definition = registry.get(key);

    if (!definition) {
        throw new Error("Worksheet is not registered.");
    }

    return definition;
}

export function listReviewerWorksheets(reviewerId) {
    validateReviewer(reviewerId);

    return Object.freeze(
        [...registry.values()].filter(
            definition =>
                definition.reviewerId === reviewerId
        )
    );
}