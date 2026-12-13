import {
    createReviewerAccess
} from "./reviewer-access.js";

const COUNTS = Object.freeze({
    original: 180,
    active: 30
});

export class ContextAlignmentError extends Error {
    constructor() {
        super("Cross-stage worksheet alignment failed.");
        this.name = "ContextAlignmentError";
        this.code = "CONTEXT_ALIGNMENT_FAILED";
    }
}

function fail() {
    throw new ContextAlignmentError();
}

function collectIds(records, expectedRows) {
    if (
        !Array.isArray(records) ||
        records.length !== expectedRows
    ) fail();

    const ids = new Set();

    for (const record of records) {
        if (
            !record ||
            typeof record !== "object" ||
            Array.isArray(record)
        ) fail();

        const descriptor =
            Object.getOwnPropertyDescriptor(
                record,
                "pairId"
            );

        if (
            !descriptor ||
            !Object.hasOwn(descriptor, "value") ||
            typeof descriptor.value !== "string" ||
            descriptor.value.trim() === "" ||
            descriptor.value.trim() !== descriptor.value ||
            ids.has(descriptor.value)
        ) fail();

        ids.add(descriptor.value);
    }

    return ids;
}

export function validateContextAlignment(
    reviewerId,
    dataset,
    stage1,
    stage2
) {
    try {
        if (arguments.length !== 4) fail();

        createReviewerAccess(reviewerId);

        if (
            typeof dataset !== "string" ||
            !Object.hasOwn(COUNTS, dataset)
        ) fail();

        const expectedRows = COUNTS[dataset];

        for (const [worksheet, stage] of [
            [stage1, 1],
            [stage2, 2]
        ]) {
            if (
                !worksheet ||
                worksheet.reviewer?.id !== reviewerId ||
                worksheet.dataset !== dataset ||
                worksheet.stage !== stage ||
                worksheet.rowCount !== expectedRows
            ) fail();
        }

        const first = collectIds(
            stage1.records,
            expectedRows
        );

        const second = collectIds(
            stage2.records,
            expectedRows
        );

        for (const id of first) {
            if (!second.has(id)) fail();
        }

        return Object.freeze({
            valid: true,
            dataset,
            matchedRecords: expectedRows
        });

    } catch {
        fail();
    }
}
