import {
    mkdir,
    lstat,
    realpath,
    open,
    unlink
} from "node:fs/promises";

import {
    resolve,
    relative,
    join
} from "node:path";

import {
    randomUUID
} from "node:crypto";

import {
    createReviewerAccess
} from "./reviewer-access.js";

import {
    REVIEWER_STATE_ROOT
} from "./stage-lock.js";

export class ReviewerSessionError extends Error {
    constructor(
        message = "Reviewer session unavailable.",
        code = "REVIEWER_SESSION_FAILED"
    ) {
        super(message);
        this.name = "ReviewerSessionError";
        this.code = code;
    }
}

function fail() {
    throw new ReviewerSessionError();
}

async function ensureDirectory(path) {
    try {
        await mkdir(path, {
            mode: 0o700
        });

    } catch (error) {
        if (error.code !== "EEXIST") {
            throw error;
        }
    }

    const info = await lstat(path);

    if (
        !info.isDirectory() ||
        info.isSymbolicLink()
    ) fail();

    const canonical = await realpath(path);

    if (relative(path, canonical) !== "") {
        fail();
    }
}

// Internal synchronization primitive.
// All future reviewer writes and finalization
// must cooperate through this same lock.
export function createReviewerSession(
    reviewerId,
    stateRoot = REVIEWER_STATE_ROOT
) {
    const access = createReviewerAccess(reviewerId);

    if (
        typeof stateRoot !== "string" ||
        stateRoot.trim() === ""
    ) fail();

    const root = resolve(stateRoot);

    const directory = join(
        root,
        `reviewer-${access.reviewer.id}`
    );

    const lockPath = join(
        directory,
        "session.lock"
    );

    async function runExclusive(operation) {
        if (
            arguments.length !== 1 ||
            typeof operation !== "function"
        ) fail();

        let handle;

        try {
            await ensureDirectory(root);
            await ensureDirectory(directory);

            try {
                handle = await open(
                    lockPath,
                    "wx",
                    0o600
                );

            } catch (error) {
                if (error.code === "EEXIST") {
                    throw new ReviewerSessionError(
                        "Reviewer session is busy.",
                        "REVIEWER_SESSION_BUSY"
                    );
                }

                throw error;
            }

            await handle.writeFile(
                JSON.stringify({
                    version: 1,
                    reviewerId: access.reviewer.id,
                    pid: process.pid,
                    token: randomUUID(),
                    createdAt: new Date().toISOString()
                }) + "\n"
            );

            await handle.sync();

        } catch (error) {
            if (handle) {
                await handle.close().catch(() => {});

                // Preserve uncertain lock state.
                // Never automatically remove a lock
                // after an acquisition failure.
            }

            if (error instanceof ReviewerSessionError) {
                throw error;
            }

            throw new ReviewerSessionError();
        }

        let result;
        let operationError;
        let operationFailed = false;

        try {
            result = await operation();

        } catch (error) {
            operationFailed = true;
            operationError = error;
        }

        try {
            await handle.close();
            await unlink(lockPath);

        } catch {
            throw new ReviewerSessionError(
                "Reviewer session cleanup failed.",
                "REVIEWER_SESSION_CLEANUP_FAILED"
            );
        }

        if (operationFailed) {
            throw operationError;
        }

        return result;
    }

    return Object.freeze({
        reviewer: access.reviewer,
        runExclusive
    });
}
