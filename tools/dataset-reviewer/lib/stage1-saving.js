import {
    createReviewerAccess
} from "./reviewer-access.js";

import {
    getWorksheetDefinition
} from "./worksheet-registry.js";

import {
    prepareAnswerUpdate
} from "./answer-updates.js";

import {
    parseCSVBytes,
    serializeCSVBytes
} from "./csv.js";

import {
    fingerprintBytes
} from "./persistence.js";

import {
    validateStage1Lock
} from "./stage-lock.js";

import {
    verifyExposureBinding
} from "./context-exposure.js";

export class Stage1SaveError extends Error {
    constructor(code = "STAGE1_SAVE_FAILED") {
        super("Stage 1 answer save rejected.");
        this.name = "Stage1SaveError";
        this.code = code;
    }
}

const SAFE_CODES = new Set([
    "STALE_FILE",
    "FILE_BUSY",
    "REVIEWER_SESSION_BUSY",
    "REVIEWER_SESSION_FAILED",
    "REVIEWER_SESSION_CLEANUP_FAILED",
    "STAGE_LOCK_INVALID",
    "CONTEXT_EXPOSURE_INVALID",
    "INVALID_ANSWERS",
    "INVALID_ANSWER_FIELDS",
    "INVALID_WORKSHEET_ANSWERS",
    "INVALID_WORKSHEET_ROWS",
    "INVALID_PAIR_ID",
    "PAIR_NOT_FOUND",
    "WORKSHEET_INTEGRITY_FAILED"
]);

function requireCondition(condition, code) {
    if (!condition) {
        throw new Stage1SaveError(code);
    }
}

function validFingerprint(value) {
    return (
        typeof value === "string" &&
        /^[a-f0-9]{64}$/.test(value)
    );
}

function copyRequest(request) {
    const fields = [
        "dataset",
        "pairId",
        "answers",
        "expectedFingerprint"
    ];

    requireCondition(
        request !== null &&
        typeof request === "object" &&
        !Array.isArray(request),
        "INVALID_SAVE_REQUEST"
    );

    const prototype = Object.getPrototypeOf(request);

    requireCondition(
        prototype === Object.prototype ||
        prototype === null,
        "INVALID_SAVE_REQUEST"
    );

    const keys = Reflect.ownKeys(request);

    requireCondition(
        keys.length === fields.length &&
        keys.every(key => fields.includes(key)),
        "INVALID_SAVE_REQUEST"
    );

    const result = {};

    for (const field of fields) {
        const descriptor =
            Object.getOwnPropertyDescriptor(
                request,
                field
            );

        requireCondition(
            descriptor &&
            Object.hasOwn(descriptor, "value"),
            "INVALID_SAVE_REQUEST"
        );

        result[field] = descriptor.value;
    }

    return result;
}

// Trusted internal dependency seam.
// Do not expose this factory directly through an API.
// Production dependencies will be connected separately.

export function createStage1SavingCore({
    reviewerId,
    session,
    store,
    exposure,
    loadWorksheet,
    verifyIntegrity,
    commitWorksheet
}) {
    const access = createReviewerAccess(reviewerId);
    const reviewer = access.reviewer;

    for (const dependency of [
        session,
        store,
        exposure
    ]) {
        requireCondition(
            dependency &&
            dependency.reviewer?.id === reviewerId,
            "INVALID_SAVE_DEPENDENCY"
        );
    }

    requireCondition(
        typeof session.runExclusive === "function" &&
        typeof store.readLock === "function" &&
        typeof exposure.readExposure === "function" &&
        typeof loadWorksheet === "function" &&
        typeof verifyIntegrity === "function" &&
        typeof commitWorksheet === "function",
        "INVALID_SAVE_DEPENDENCY"
    );

    async function assertWritable() {
        const lock = await store.readLock();
        const marker = await exposure.readExposure();

        if (marker !== null) {
            verifyExposureBinding(
                marker,
                lock,
                reviewerId
            );

            throw new Stage1SaveError(
                "STAGE1_PERMANENTLY_LOCKED"
            );
        }

        if (lock !== null) {
            validateStage1Lock(lock, reviewerId);

            throw new Stage1SaveError(
                "STAGE1_PERMANENTLY_LOCKED"
            );
        }
    }

    async function readVerified(dataset) {
        const definition = getWorksheetDefinition(
            reviewerId,
            dataset,
            1
        );

        const snapshot = await loadWorksheet(dataset);

        requireCondition(
            snapshot &&
            snapshot.reviewerId === reviewerId &&
            snapshot.dataset === dataset &&
            snapshot.stage === 1 &&
            snapshot.bytes instanceof Uint8Array &&
            validFingerprint(snapshot.fingerprint),
            "INVALID_WORKSHEET_SNAPSHOT"
        );

        const bytes = Buffer.from(snapshot.bytes);

        requireCondition(
            fingerprintBytes(bytes) ===
                snapshot.fingerprint,
            "INVALID_WORKSHEET_SNAPSHOT"
        );

        const parsed = parseCSVBytes(
            bytes,
            definition.headers
        );

        const integrity = await verifyIntegrity(
            definition,
            parsed.rows
        );

        requireCondition(
            integrity?.valid === true,
            "WORKSHEET_INTEGRITY_FAILED"
        );

        return {
            definition,
            bytes,
            fingerprint: snapshot.fingerprint,
            rows: parsed.rows
        };
    }

    async function saveAnswers(request) {
        try {
            requireCondition(
                arguments.length === 1,
                "INVALID_SAVE_REQUEST"
            );

            const input = copyRequest(request);

            requireCondition(
                input.dataset === "original" ||
                input.dataset === "active",
                "INVALID_SAVE_REQUEST"
            );

            requireCondition(
                typeof input.pairId === "string" &&
                input.pairId.trim() !== "" &&
                input.pairId.trim() === input.pairId &&
                validFingerprint(
                    input.expectedFingerprint
                ),
                "INVALID_SAVE_REQUEST"
            );

            const definition = getWorksheetDefinition(
                reviewerId,
                input.dataset,
                1
            );

            const answers = input.answers;

            requireCondition(
                answers !== null &&
                typeof answers === "object" &&
                !Array.isArray(answers),
                "INVALID_ANSWER_FIELDS"
            );

            const prototype =
                Object.getPrototypeOf(answers);

            requireCondition(
                prototype === Object.prototype ||
                prototype === null,
                "INVALID_ANSWER_FIELDS"
            );

            const keys = Reflect.ownKeys(answers);

            requireCondition(
                keys.length ===
                    definition.answerFields.length &&
                keys.every(key =>
                    definition.answerFields.includes(key)
                ),
                "INVALID_ANSWER_FIELDS"
            );

            const copiedAnswers = {};

            for (const field of definition.answerFields) {
                const descriptor =
                    Object.getOwnPropertyDescriptor(
                        answers,
                        field
                    );

                requireCondition(
                    descriptor &&
                    Object.hasOwn(descriptor, "value") &&
                    typeof descriptor.value === "string",
                    "INVALID_ANSWER_FIELDS"
                );

                copiedAnswers[field] = descriptor.value;
            }

            Object.freeze(copiedAnswers);

            return await session.runExclusive(async () => {
                await assertWritable();

                const original = await readVerified(
                    input.dataset
                );

                requireCondition(
                    original.fingerprint ===
                        input.expectedFingerprint,
                    "STALE_FILE"
                );

                const update = prepareAnswerUpdate(
                    reviewerId,
                    input.dataset,
                    1,
                    original.rows,
                    input.pairId,
                    copiedAnswers
                );

                const integrity = await verifyIntegrity(
                    definition,
                    update.rows
                );

                requireCondition(
                    integrity?.valid === true,
                    "WORKSHEET_INTEGRITY_FAILED"
                );

                const replacement = update.changed
                    ? serializeCSVBytes(
                        definition.headers,
                        update.rows
                    )
                    : Buffer.from(original.bytes);

                const expectedResultFingerprint =
                    fingerprintBytes(replacement);

                const latest = await readVerified(
                    input.dataset
                );

                requireCondition(
                    latest.fingerprint ===
                        original.fingerprint,
                    "STALE_FILE"
                );

                await assertWritable();

                if (update.changed) {
                    const committed =
                        await commitWorksheet(
                            Object.freeze({
                                reviewerId,
                                dataset: input.dataset,
                                stage: 1,
                                expectedFingerprint:
                                    original.fingerprint,
                                replacementBytes:
                                    Buffer.from(replacement)
                            })
                        );

                    requireCondition(
                        committed?.changed === true &&
                        committed.fingerprint ===
                            expectedResultFingerprint,
                        "SAVE_VERIFICATION_FAILED"
                    );
                }

                const persisted = await readVerified(
                    input.dataset
                );

                requireCondition(
                    persisted.fingerprint ===
                        expectedResultFingerprint,
                    "SAVE_VERIFICATION_FAILED"
                );

                await assertWritable();

                return Object.freeze({
                    reviewer,
                    dataset: input.dataset,
                    stage: 1,
                    pairId: input.pairId,
                    changed: update.changed,
                    fingerprint: persisted.fingerprint,
                    validation: update.validation
                });
            });

        } catch (error) {
            if (error instanceof Stage1SaveError) {
                throw error;
            }

            if (SAFE_CODES.has(error?.code)) {
                throw new Stage1SaveError(error.code);
            }

            throw new Stage1SaveError();
        }
    }

    return Object.freeze({
        reviewer,
        saveAnswers
    });
}
