import {
    createWorksheetReader
} from "./worksheet-reader.js";

import {
    validateStage1Answers,
    validateStage2Answers
} from "./answer-validation.js";

export class ReviewProgressError extends Error {
    constructor(
        message = "Review progress could not be calculated."
    ) {
        super(message);
        this.name = "ReviewProgressError";
        this.code = "REVIEW_PROGRESS_FAILED";
    }
}

const DATASETS = Object.freeze({
    original: 180,
    active: 30
});

const STAGE1_MAPPING = Object.freeze({
    observedRelationship:
        "Observed Relationship",

    evidenceSufficiency:
        "Evidence Sufficiency",

    locationConsistency:
        "Location Consistency",

    naturalLanguageA:
        "Natural Language A",

    naturalLanguageB:
        "Natural Language B",

    reviewerNotes:
        "Reviewer Notes"
});

const STAGE2_MAPPING = Object.freeze({
    reviewedIncidentIdentity:
        "Reviewed Incident Identity",

    reviewDecision:
        "Review Decision",

    reviewerNotes:
        "Reviewer Notes"
});

function fail() {
    throw new ReviewProgressError();
}

function plainObject(value) {
    if (
        value === null ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) return false;

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype ||
        prototype === null;
}

function mapAnswers(answers, mapping) {
    if (!plainObject(answers)) {
        fail();
    }

    const keys = Reflect.ownKeys(answers);
    const expected = Object.keys(mapping);

    if (
        keys.length !== expected.length ||
        keys.some(key =>
            typeof key !== "string" ||
            !Object.hasOwn(mapping, key)
        )
    ) {
        fail();
    }

    const mapped = {};

    for (const [key, column] of
        Object.entries(mapping)) {

        const descriptor =
            Object.getOwnPropertyDescriptor(
                answers,
                key
            );

        if (
            !descriptor ||
            !Object.hasOwn(descriptor, "value")
        ) {
            fail();
        }

        mapped[column] = descriptor.value;
    }

    return mapped;
}

function indexRecords(records, expectedRows) {
    if (
        !Array.isArray(records) ||
        records.length !== expectedRows
    ) {
        fail();
    }

    const index = new Map();

    for (const record of records) {
        if (
            !plainObject(record) ||
            typeof record.pairId !== "string" ||
            record.pairId.trim() === "" ||
            index.has(record.pairId)
        ) {
            fail();
        }

        index.set(record.pairId, record);
    }

    return index;
}

function newCounts() {
    return {
        blank: 0,
        incomplete: 0,
        invalid: 0,
        complete: 0
    };
}

function increment(counts, validation) {
    const status = validation.status.toLowerCase();

    if (!Object.hasOwn(counts, status)) {
        fail();
    }

    counts[status]++;
}

function summarize(counts, total) {
    const counted = Object.values(counts)
        .reduce((sum, value) => sum + value, 0);

    if (
        !Number.isInteger(total) ||
        total <= 0 ||
        counted !== total
    ) {
        fail();
    }

    return Object.freeze({
        total,
        blank: counts.blank,
        incomplete: counts.incomplete,
        invalid: counts.invalid,
        complete: counts.complete,
        started: total - counts.blank,
        remaining: total - counts.complete,

        percentage: Number(
            (counts.complete / total * 100)
                .toFixed(2)
        ),

        allComplete: counts.complete === total
    });
}

export function calculateWorksheetProgress({
    dataset,
    stage,
    records,
    stage1Records
} = {}) {
    if (
        typeof dataset !== "string" ||
        !Object.hasOwn(DATASETS, dataset) ||
        (stage !== 1 && stage !== 2)
    ) {
        fail();
    }

    const expectedRows = DATASETS[dataset];

    const index = indexRecords(
        records,
        expectedRows
    );

    let stage1Index = null;

    if (stage === 2) {
        stage1Index = indexRecords(
            stage1Records,
            expectedRows
        );

        for (const pairId of index.keys()) {
            if (!stage1Index.has(pairId)) {
                fail();
            }
        }

        // Require complete corresponding Stage 1
        // records before calculating Stage 2.
        for (const record of stage1Index.values()) {
            const answers = mapAnswers(
                record.answers,
                STAGE1_MAPPING
            );

            if (
                !validateStage1Answers(
                    answers
                ).complete
            ) {
                fail();
            }
        }
    }

    const counts = newCounts();

    for (const [pairId, record] of index) {
        let validation;

        if (stage === 1) {
            validation = validateStage1Answers(
                mapAnswers(
                    record.answers,
                    STAGE1_MAPPING
                )
            );

        } else {
            const previous =
                stage1Index.get(pairId);

            validation = validateStage2Answers(
                mapAnswers(
                    record.answers,
                    STAGE2_MAPPING
                ),
                mapAnswers(
                    previous.answers,
                    STAGE1_MAPPING
                )
            );
        }

        increment(counts, validation);
    }

    return Object.freeze({
        dataset,
        stage,
        ...summarize(counts, expectedRows)
    });
}

export function calculateStageProgress(
    stage,
    worksheets
) {
    if (
        (stage !== 1 && stage !== 2) ||
        !Array.isArray(worksheets) ||
        worksheets.length !== 2
    ) {
        fail();
    }

    const counts = newCounts();
    const seen = new Set();
    const datasets = [];

    for (const worksheet of worksheets) {
        if (
            !plainObject(worksheet) ||
            seen.has(worksheet.dataset)
        ) {
            fail();
        }

        const progress =
            calculateWorksheetProgress({
                dataset: worksheet.dataset,
                stage,
                records: worksheet.records,
                stage1Records:
                    worksheet.stage1Records
            });

        seen.add(progress.dataset);
        datasets.push(progress);

        for (const key of Object.keys(counts)) {
            counts[key] += progress[key];
        }
    }

    if (
        !seen.has("original") ||
        !seen.has("active")
    ) {
        fail();
    }

    const overall = summarize(counts, 210);

    return Object.freeze({
        stage,
        datasets: Object.freeze(datasets),
        overall,

        eligibleForFinalization:
            overall.allComplete
    });
}

export function createReviewProgress(reviewerId) {
    const reader =
        createWorksheetReader(reviewerId);

    async function getStage1Progress() {
        if (arguments.length !== 0) {
            fail();
        }

        try {
            const original =
                await reader.readWorksheet(
                    "original",
                    1
                );

            const active =
                await reader.readWorksheet(
                    "active",
                    1
                );

            const progress =
                calculateStageProgress(
                    1,
                    [original, active]
                );

            return Object.freeze({
                reviewer: reader.reviewer,
                ...progress,

                // Eligibility is not authorization.
                stage2AccessEnabled: false
            });

        } catch {
            throw new ReviewProgressError();
        }
    }

    return Object.freeze({
        reviewer: reader.reviewer,
        getStage1Progress
    });
}