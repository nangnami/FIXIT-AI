import {
    createReviewerAccess
} from "./reviewer-access.js";

import {
    createStageFinalization
} from "./stage-finalization.js";

import {
    createReviewerSession
} from "./reviewer-session.js";

import {
    createStageLockStore,
    validateStage1Lock
} from "./stage-lock.js";

import {
    createContextExposureStore,
    verifyExposureBinding
} from "./context-exposure.js";

export class StageAuthorizationError extends Error {
    constructor(
        message = "Stage 2 access denied.",
        code = "STAGE_AUTHORIZATION_FAILED"
    ) {
        super(message);
        this.name = "StageAuthorizationError";
        this.code = code;
    }
}

function fail(
    message = "Stage 2 access denied.",
    code = "STAGE_AUTHORIZATION_FAILED"
) {
    throw new StageAuthorizationError(message, code);
}

const SAFE_CODES = new Set([
    "STAGE_LOCK_INVALID",
    "CONTEXT_EXPOSURE_INVALID",
    "CONTEXT_EXPOSURE_WRITE_FAILED",
    "FINALIZED_WORKSHEET_CHANGED",
    "REVIEWER_SESSION_BUSY",
    "REVIEWER_SESSION_FAILED",
    "REVIEWER_SESSION_CLEANUP_FAILED"
]);

// Internal dependency-injected service.
// Dependencies must never originate from HTTP requests.
export function createAuthorizationCore({
    reviewerId,
    finalization,
    session,
    store,
    exposure
}) {
    const access = createReviewerAccess(reviewerId);
    const reviewer = access.reviewer;

    for (const dependency of [
        finalization,
        session,
        store,
        exposure
    ]) {
        if (
            !dependency ||
            dependency.reviewer?.id !== reviewerId
        ) fail();
    }

    if (
        typeof finalization.getStage1Status !== "function" ||
        typeof session.runExclusive !== "function" ||
        typeof store.readLock !== "function" ||
        typeof exposure.readExposure !== "function" ||
        typeof exposure.recordExposure !== "function"
    ) fail();

    async function verifyFinalizedState() {
        const status =
            await finalization.getStage1Status();

        if (
            !status ||
            status.reviewer?.id !== reviewerId ||
            status.stage !== 1 ||
            status.totalRecords !== 210
        ) fail();

        if (status.locked !== true) {
            fail(
                "Finalize Stage 1 before accessing Stage 2.",
                "STAGE_LOCKED"
            );
        }

        if (
            status.completedRecords !== 210 ||
            status.eligibleForFinalization !== false ||
            typeof status.finalizedAt !== "string"
        ) fail();

        const date = new Date(status.finalizedAt);

        if (
            !Number.isFinite(date.getTime()) ||
            date.toISOString() !== status.finalizedAt
        ) fail();

        return Object.freeze({
            reviewer,
            stage: 2,
            finalizedAt: status.finalizedAt
        });
    }

    async function verifyPersistentState(metadata) {
        const raw = await store.readLock();

        const lock = validateStage1Lock(
            raw,
            reviewerId
        );

        if (
            lock.finalizedAt !== metadata.finalizedAt
        ) {
            fail(
                "Finalized review state changed.",
                "FINALIZED_WORKSHEET_CHANGED"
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

        return { lock, marker };
    }

    // Execute trusted internal operations while holding
    // the same reviewer lock used by finalization.
    // Never expose this callback interface through HTTP.
    async function runAuthorized(operation) {
        if (
            arguments.length !== 1 ||
            typeof operation !== "function"
        ) fail();

        try {
            return await session.runExclusive(async () => {
                const before =
                    await verifyFinalizedState();

                const initial =
                    await verifyPersistentState(before);

                const recorded =
                    await exposure.recordExposure(
                        initial.lock
                    );

                verifyExposureBinding(
                    recorded,
                    initial.lock,
                    reviewerId
                );

                const confirmed =
                    await verifyPersistentState(before);

                if (
                    confirmed.marker === null ||
                    JSON.stringify(confirmed.lock) !==
                        JSON.stringify(initial.lock) ||
                    JSON.stringify(confirmed.marker) !==
                        JSON.stringify(recorded)
                ) {
                    fail(
                        "Reviewer exposure state changed.",
                        "CONTEXT_EXPOSURE_INVALID"
                    );
                }

                // Context may only be loaded after the
                // exposure marker has been persisted.
                const result =
                    await operation(Object.freeze({
                        ...before,
                        stage1Lock: initial.lock
                    }));

                const after =
                    await verifyFinalizedState();

                if (
                    before.finalizedAt !== after.finalizedAt
                ) {
                    fail(
                        "Finalized review state changed.",
                        "FINALIZED_WORKSHEET_CHANGED"
                    );
                }

                const finalState =
                    await verifyPersistentState(after);

                if (
                    finalState.marker === null ||
                    JSON.stringify(finalState.lock) !==
                        JSON.stringify(initial.lock) ||
                    JSON.stringify(finalState.marker) !==
                        JSON.stringify(recorded)
                ) {
                    fail(
                        "Reviewer exposure state changed.",
                        "CONTEXT_EXPOSURE_INVALID"
                    );
                }

                return result;
            });

        } catch (error) {
            if (
                error instanceof StageAuthorizationError
            ) throw error;

            if (SAFE_CODES.has(error?.code)) {
                fail(
                    "Reviewer authorization unavailable.",
                    error.code
                );
            }

            fail();
        }
    }

    return Object.freeze({
        reviewer,
        runAuthorized
    });
}

// Fixed production dependencies.
// No reviewer or state-directory overrides.
export function createStageAuthorization(reviewerId) {
    if (arguments.length !== 1) fail();

    return createAuthorizationCore({
        reviewerId,
        finalization:
            createStageFinalization(reviewerId),
        session:
            createReviewerSession(reviewerId),
        store:
            createStageLockStore(reviewerId),
        exposure:
            createContextExposureStore(reviewerId)
    });
}