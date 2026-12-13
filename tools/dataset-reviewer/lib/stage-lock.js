import {
    lstat,
    realpath,
    mkdir,
    open,
    readFile
} from "node:fs/promises";

import {
    resolve,
    relative,
    join
} from "node:path";

import {
    fileURLToPath
} from "node:url";

import {
    createReviewerAccess,
    verifyContainedRegularFile
} from "./reviewer-access.js";

export const REVIEWER_STATE_ROOT = fileURLToPath(
    new URL("../.state/", import.meta.url)
);

const COUNTS = Object.freeze({
    original: 180,
    active: 30
});

const MAX_LOCK_BYTES = 4096;

export class StageLockError extends Error {
    constructor(
        message = "Reviewer lock state is invalid.",
        code = "STAGE_LOCK_INVALID"
    ) {
        super(message);
        this.name = "StageLockError";
        this.code = code;
    }
}

function fail() {
    throw new StageLockError();
}

function exactObject(value, keys) {
    if (
        value === null ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) return false;

    const prototype = Object.getPrototypeOf(value);

    if (
        prototype !== Object.prototype &&
        prototype !== null
    ) return false;

    const actual = Reflect.ownKeys(value);

    return (
        actual.length === keys.length &&
        keys.every(key => {
            const descriptor =
                Object.getOwnPropertyDescriptor(
                    value,
                    key
                );

            return descriptor &&
                Object.hasOwn(descriptor, "value");
        })
    );
}

function validFingerprint(value) {
    return typeof value === "string" &&
        /^[a-f0-9]{64}$/.test(value);
}

function validTimestamp(value) {
    if (typeof value !== "string") return false;

    const date = new Date(value);

    return Number.isFinite(date.getTime()) &&
        date.toISOString() === value;
}

export function validateStage1Lock(
    record,
    reviewerId
) {
    createReviewerAccess(reviewerId);

    if (!exactObject(record, [
        "version",
        "reviewerId",
        "stage",
        "locked",
        "finalizedAt",
        "completedRecords",
        "worksheets"
    ])) fail();

    if (
        record.version !== 1 ||
        record.reviewerId !== reviewerId ||
        record.stage !== 1 ||
        record.locked !== true ||
        record.completedRecords !== 210 ||
        !validTimestamp(record.finalizedAt)
    ) fail();

    if (!exactObject(record.worksheets, [
        "original",
        "active"
    ])) fail();

    const worksheets = {};

    for (const dataset of Object.keys(COUNTS)) {
        const entry = record.worksheets[dataset];

        if (
            !exactObject(entry, [
                "rows",
                "fingerprint"
            ]) ||
            entry.rows !== COUNTS[dataset] ||
            !validFingerprint(entry.fingerprint)
        ) fail();

        worksheets[dataset] = Object.freeze({
            rows: entry.rows,
            fingerprint: entry.fingerprint
        });
    }

    return Object.freeze({
        version: 1,
        reviewerId,
        stage: 1,
        locked: true,
        finalizedAt: record.finalizedAt,
        completedRecords: 210,
        worksheets: Object.freeze(worksheets)
    });
}

async function inspectDirectory(path) {
    let info;

    try {
        info = await lstat(path);
    } catch (error) {
        if (error.code === "ENOENT") {
            return false;
        }

        throw error;
    }

    if (
        !info.isDirectory() ||
        info.isSymbolicLink()
    ) fail();

    const canonical = await realpath(path);

    if (relative(path, canonical) !== "") {
        fail();
    }

    return true;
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

    if (!(await inspectDirectory(path))) {
        fail();
    }
}

// Internal storage primitive.
// This does not authorize Stage 2 access.
export function createStageLockStore(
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
        "stage-1-lock.json"
    );

    async function readLock() {
        if (arguments.length !== 0) fail();

        try {
            if (!(await inspectDirectory(root))) {
                return null;
            }

            if (!(await inspectDirectory(directory))) {
                return null;
            }

            let verified;

            try {
                verified =
                    await verifyContainedRegularFile(
                        root,
                        lockPath
                    );
            } catch (error) {
                if (error.code === "ENOENT") {
                    return null;
                }

                throw error;
            }

            const info = await lstat(verified);

            if (
                info.size === 0 ||
                info.size > MAX_LOCK_BYTES
            ) fail();

            const bytes = await readFile(verified);

            if (
                bytes.length === 0 ||
                bytes.length > MAX_LOCK_BYTES
            ) fail();

            const text = new TextDecoder(
                "utf-8",
                { fatal: true }
            ).decode(bytes);

            const parsed = JSON.parse(text);

            const validated = validateStage1Lock(
                parsed,
                reviewerId
            );

            // Accept only the canonical format produced
            // by this store. Reject duplicate JSON keys
            // and unexpected serialization changes.
            const canonical =
                JSON.stringify(validated, null, 2) +
                "\n";

            if (text !== canonical) fail();

            return validated;

        } catch {
            throw new StageLockError();
        }
    }

    async function createLock(record) {
        if (arguments.length !== 1) fail();

        const validated = validateStage1Lock(
            record,
            reviewerId
        );

        const bytes = Buffer.from(
            JSON.stringify(validated, null, 2) +
            "\n",
            "utf8"
        );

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
                    throw new StageLockError(
                        "Stage 1 lock already exists.",
                        "STAGE_LOCK_EXISTS"
                    );
                }

                throw error;
            }

            await handle.writeFile(bytes);
            await handle.sync();
            await handle.close();

            handle = undefined;

            const persisted = await readLock();

            if (
                !persisted ||
                JSON.stringify(persisted) !==
                    JSON.stringify(validated)
            ) fail();

            return persisted;

        } catch (error) {
            if (handle) {
                await handle.close().catch(() => {});
            }

            // Never delete a partially created lock.
            // A failed write must remain fail-closed.

            if (
                error instanceof StageLockError &&
                error.code === "STAGE_LOCK_EXISTS"
            ) {
                throw error;
            }

            throw new StageLockError(
                "Reviewer lock could not be persisted.",
                "STAGE_LOCK_WRITE_FAILED"
            );
        }
    }

    return Object.freeze({
        reviewer: access.reviewer,
        readLock,
        createLock
    });
}
