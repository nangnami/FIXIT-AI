import {
    createWorksheetReader
} from "./worksheet-reader.js";

import {
    calculateStageProgress
} from "./review-progress.js";

import {
    createStageLockStore,
    validateStage1Lock,
    REVIEWER_STATE_ROOT
} from "./stage-lock.js";

import {
    createReviewerSession
} from "./reviewer-session.js";

import {
    createReviewerAccess
} from "./reviewer-access.js";

import {
    createContextExposureStore,
    verifyExposureBinding
} from "./context-exposure.js";

const DATASETS = Object.freeze({
    original: 180,
    active: 30
});

export class StageFinalizationError extends Error {
    constructor(
        message = "Stage 1 finalization failed.",
        code = "STAGE_FINALIZATION_FAILED"
    ) {
        super(message);
        this.name = "StageFinalizationError";
        this.code = code;
    }
}

function fail(
    message,
    code
) {
    throw new StageFinalizationError(
        message,
        code
    );
}

function summarize(
    reviewer,
    progress,
    lock
) {
    return Object.freeze({
        reviewer,
        stage: 1,
        locked: lock !== null,
        finalizedAt: lock?.finalizedAt ?? null,
        completedRecords:
            progress.overall.complete,
        totalRecords: 210,

        eligibleForFinalization:
            lock === null &&
            progress.eligibleForFinalization,

        // This service never authorizes Stage 2.
        stage2AccessEnabled: false
    });
}

// Internal dependency-injected implementation.
// Production callers must use createStageFinalization.
// Never accept these dependencies from HTTP requests.
export function createFinalizationCore({
    reviewerId,
    reader,
    store,
    session,
    exposure
}) {
    const access =
        createReviewerAccess(reviewerId);

    const reviewer = access.reviewer;

    for (const dependency of [
        reader, store, session
    ]) {
        if (
            !dependency ||
            dependency.reviewer?.id !== reviewerId
        ) fail();
    }

    async function readValidatedStage1() {
        const worksheets = [];

        for (const [dataset, expectedRows] of
            Object.entries(DATASETS)) {

            const worksheet =
                await reader.readWorksheet(
                    dataset,
                    1
                );

            if (
                worksheet.reviewer?.id !== reviewerId ||
                worksheet.dataset !== dataset ||
                worksheet.stage !== 1 ||
                worksheet.rowCount !== expectedRows ||
                typeof worksheet.fingerprint !== "string" ||
                !/^[a-f0-9]{64}$/.test(
                    worksheet.fingerprint
                )
            ) fail();

            worksheets.push(worksheet);
        }

        const progress =
            calculateStageProgress(
                1,
                worksheets
            );

        return {
            worksheets,
            progress
        };
    }

    function verifyLock(lock, snapshot) {
        const validated = validateStage1Lock(
            lock,
            reviewerId
        );

        if (
            !snapshot.progress
                .eligibleForFinalization
        ) {
            fail(
                "Finalized worksheet integrity failed.",
                "FINALIZED_WORKSHEET_CHANGED"
            );
        }

        for (const worksheet of
            snapshot.worksheets) {

            const expected =
                validated.worksheets[
                    worksheet.dataset
                ];

            if (
                expected.rows !== worksheet.rowCount ||
                expected.fingerprint !==
                    worksheet.fingerprint
            ) {
                fail(
                    "Finalized worksheet integrity failed.",
                    "FINALIZED_WORKSHEET_CHANGED"
                );
            }
        }

        return validated;
    }

    async function safeOperation(operation) {
        try {
            return await operation();

        } catch (error) {
            if (
                error instanceof
                    StageFinalizationError
            ) {
                throw error;
            }

            const safeCodes = new Set([
                "REVIEWER_SESSION_BUSY",
                "REVIEWER_SESSION_FAILED",
                "REVIEWER_SESSION_CLEANUP_FAILED",
                "STAGE_LOCK_INVALID",
                "STAGE_LOCK_EXISTS",
                "STAGE_LOCK_WRITE_FAILED",
                "CONTEXT_EXPOSURE_INVALID"
            ]);

            if (safeCodes.has(error?.code)) {
                fail(
                    "Reviewer finalization unavailable.",
                    error.code
                );
            }

            fail();
        }
    }

    // Internal exposure protection.
    async function readProtectedLock() {
        const lock = await store.readLock();

        if (exposure !== undefined) {
            if (
                exposure?.reviewer?.id !== reviewerId ||
                typeof exposure.readExposure !== "function"
            ) {
                fail(
                    "Reviewer exposure state unavailable.",
                    "CONTEXT_EXPOSURE_INVALID"
                );
            }

            const marker = await exposure.readExposure();

            if (marker !== null) {
                verifyExposureBinding(
                    marker,
                    lock,
                    reviewerId
                );
            }
        }

        return lock;
    }

    async function getStage1Status() {
        if (arguments.length !== 0) fail();

        return safeOperation(async () => {
            // Read-only status inspection.
            // It is not an authorization decision.
            const lock = await readProtectedLock();

            const snapshot =
                await readValidatedStage1();

            const validated = lock === null
                ? null
                : verifyLock(lock, snapshot);

            return summarize(
                reviewer,
                snapshot.progress,
                validated
            );
        });
    }

    async function finalizeStage1() {
        if (arguments.length !== 0) fail();

        return safeOperation(() =>
            session.runExclusive(async () => {

                const existing =
                    await readProtectedLock();

                const initial =
                    await readValidatedStage1();

                if (existing !== null) {
                    const validated = verifyLock(
                        existing,
                        initial
                    );

                    return summarize(
                        reviewer,
                        initial.progress,
                        validated
                    );
                }

                if (
                    !initial.progress
                        .eligibleForFinalization
                ) {
                    fail(
                        "Complete all 210 Stage 1 assessments first.",
                        "STAGE1_INCOMPLETE"
                    );
                }

                const worksheets = {};

                for (const worksheet of
                    initial.worksheets) {

                    worksheets[worksheet.dataset] = {
                        rows: worksheet.rowCount,
                        fingerprint:
                            worksheet.fingerprint
                    };
                }

                const proposed = validateStage1Lock({
                    version: 1,
                    reviewerId,
                    stage: 1,
                    locked: true,
                    finalizedAt:
                        new Date().toISOString(),
                    completedRecords: 210,
                    worksheets
                }, reviewerId);

                // Revalidate before committing the lock.
                const beforeCommit =
                    await readValidatedStage1();

                verifyLock(
                    proposed,
                    beforeCommit
                );

                await store.createLock(proposed);

                const persisted =
                    await store.readLock();

                if (persisted === null) fail();

                const afterCommit =
                    await readValidatedStage1();

                const validated = verifyLock(
                    persisted,
                    afterCommit
                );

                if (
                    JSON.stringify(validated) !==
                    JSON.stringify(proposed)
                ) fail();

                return summarize(
                    reviewer,
                    afterCommit.progress,
                    validated
                );
            })
        );
    }

    return Object.freeze({
        reviewer,
        getStage1Status,
        finalizeStage1
    });
}

// Production factory: fixed reviewer, registered
// worksheets and fixed local state directory.
export function createStageFinalization(reviewerId) {
    if (arguments.length !== 1) fail();

    return createFinalizationCore({
        exposure: createContextExposureStore(reviewerId),
        reviewerId,

        reader:
            createWorksheetReader(reviewerId),

        store:
            createStageLockStore(
                reviewerId,
                REVIEWER_STATE_ROOT
            ),

        session:
            createReviewerSession(
                reviewerId,
                REVIEWER_STATE_ROOT
            )
    });
}
