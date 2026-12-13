import {
    createReviewerAccess
} from "./reviewer-access.js";

import {
    createStageAuthorization,
    StageAuthorizationError
} from "./stage-authorization.js";

import {
    readFileSnapshot
} from "./persistence.js";

import {
    parseCSVBytes
} from "./csv.js";

import {
    validateWorksheetIntegrity
} from "./worksheet-integrity.js";

import {
    createWorksheetReader
} from "./worksheet-reader.js";

import {
    validateContextAlignment
} from "./context-alignment.js";

import {
    calculateWorksheetProgress
} from "./review-progress.js";

import {
    validateStage1Lock
} from "./stage-lock.js";

export class ContextReadError extends Error {
    constructor(
        message = "Context worksheet could not be read.",
        code = "CONTEXT_READ_FAILED"
    ) {
        super(message);
        this.name = "ContextReadError";
        this.code = code;
    }
}

const COUNTS = Object.freeze({
    original: 180,
    active: 30
});

function fail(
    message = "Context worksheet could not be read.",
    code = "CONTEXT_READ_FAILED"
) {
    throw new ContextReadError(message, code);
}

function projectContextRow(row) {
    const fields = [
        "Pair ID",
        "Synthetic Incident Context",
        "Reviewed Incident Identity",
        "Review Decision",
        "Reviewer Notes"
    ];

    if (
        !row ||
        typeof row !== "object" ||
        Array.isArray(row) ||
        Object.keys(row).length !== fields.length ||
        !fields.every(field =>
            Object.hasOwn(row, field) &&
            typeof row[field] === "string"
        ) ||
        row["Pair ID"].trim() === ""
    ) fail();

    return Object.freeze({
        pairId: row["Pair ID"],

        syntheticIncidentContext:
            row["Synthetic Incident Context"],

        answers: Object.freeze({
            reviewedIncidentIdentity:
                row["Reviewed Incident Identity"],

            reviewDecision:
                row["Review Decision"],

            reviewerNotes:
                row["Reviewer Notes"]
        })
    });
}

// Internal test seam.
// Never accept these dependencies from HTTP requests.
export function createContextReaderCore({
    reviewerId,
    authorization,
    loadWorksheet,
    stage1Reader
}) {
    const access = createReviewerAccess(reviewerId);
    const reviewer = access.reviewer;

    if (
        !authorization ||
        authorization.reviewer?.id !== reviewerId ||
        typeof authorization.runAuthorized !== "function" ||
        typeof loadWorksheet !== "function" ||
        !stage1Reader ||
        stage1Reader.reviewer?.id !== reviewerId ||
        typeof stage1Reader.readWorksheet !== "function"
    ) fail();

    async function readContext(dataset) {
        if (
            arguments.length !== 1 ||
            typeof dataset !== "string" ||
            !Object.hasOwn(COUNTS, dataset)
        ) {
            fail(
                "Invalid context worksheet request.",
                "INVALID_CONTEXT_REQUEST"
            );
        }

        try {
            return await authorization.runAuthorized(
                async metadata => {
                    if (
                        metadata?.reviewer?.id !== reviewerId ||
                        metadata.stage !== 2
                    ) fail();

                    const lock = validateStage1Lock(
                        metadata.stage1Lock,
                        reviewerId
                    );

                    if (
                        lock.finalizedAt !== metadata.finalizedAt
                    ) fail();

                    const stage1 =
                        await stage1Reader.readWorksheet(
                            dataset,
                            1
                        );

                    if (
                        !stage1 ||
                        stage1.reviewer?.id !== reviewerId ||
                        stage1.dataset !== dataset ||
                        stage1.stage !== 1 ||
                        stage1.rowCount !== COUNTS[dataset] ||
                        stage1.fingerprint !==
                            lock.worksheets[dataset].fingerprint
                    ) fail();

                    const stage1Progress =
                        calculateWorksheetProgress({
                            dataset,
                            stage: 1,
                            records: stage1.records
                        });

                    if (!stage1Progress.allComplete) fail();

                    const worksheet =
                        await loadWorksheet(dataset);

                    if (
                        !worksheet ||
                        worksheet.reviewerId !== reviewerId ||
                        worksheet.dataset !== dataset ||
                        worksheet.stage !== 2 ||
                        !Array.isArray(worksheet.rows) ||
                        worksheet.rows.length !== COUNTS[dataset] ||
                        typeof worksheet.fingerprint !== "string" ||
                        !/^[a-f0-9]{64}$/.test(
                            worksheet.fingerprint
                        )
                    ) fail();

                    const records =
                        worksheet.rows.map(projectContextRow);

                    const ids = new Set(
                        records.map(record => record.pairId)
                    );

                    if (
                        ids.size !== COUNTS[dataset]
                    ) fail();

                    const context = Object.freeze({
                        reviewer,
                        dataset,
                        stage: 2,
                        rowCount: records.length,
                        fingerprint: worksheet.fingerprint,
                        records: Object.freeze(records)
                    });

                    validateContextAlignment(
                        reviewerId,
                        dataset,
                        stage1,
                        context
                    );

                    const progress =
                        calculateWorksheetProgress({
                            dataset,
                            stage: 2,
                            records: context.records,
                            stage1Records: stage1.records
                        });

                    if (progress.invalid !== 0) fail();

                    return context;
                }
            );

        } catch (error) {
            if (error instanceof StageAuthorizationError) {
                throw error;
            }

            // Never return filesystem paths or raw CSV errors.
            fail();
        }
    }

    return Object.freeze({
        reviewer,
        readContext
    });
}

// Fixed production dependencies.
// Context loading occurs only inside authorization.
export function createContextReader(reviewerId) {
    if (arguments.length !== 1) fail();

    const access = createReviewerAccess(reviewerId);

    const authorization =
        createStageAuthorization(reviewerId);

    async function loadWorksheet(dataset) {
        const definition =
            await access.resolveVerifiedWorksheet(
                dataset,
                2
            );

        const snapshot =
            await readFileSnapshot(
                definition.filePath
            );

        const parsed = parseCSVBytes(
            snapshot.bytes,
            definition.headers
        );

        validateWorksheetIntegrity(
            definition,
            parsed.rows
        );

        return {
            reviewerId: definition.reviewerId,
            dataset: definition.dataset,
            stage: definition.stage,
            fingerprint: snapshot.fingerprint,
            rows: parsed.rows
        };
    }

    return createContextReaderCore({
        reviewerId,
        authorization,
        loadWorksheet,
        stage1Reader:
            createWorksheetReader(reviewerId)
    });
}