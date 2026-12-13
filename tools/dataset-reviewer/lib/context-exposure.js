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
    createReviewerAccess,
    verifyContainedRegularFile
} from "./reviewer-access.js";

import {
    REVIEWER_STATE_ROOT,
    validateStage1Lock
} from "./stage-lock.js";

const MAX_BYTES = 4096;

export class ContextExposureError extends Error {
    constructor(
        message = "Context exposure state is invalid.",
        code = "CONTEXT_EXPOSURE_INVALID"
    ) {
        super(message);
        this.name = "ContextExposureError";
        this.code = code;
    }
}

function fail() {
    throw new ContextExposureError();
}

function exactObject(value, keys) {
    if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) return false;

    const prototype = Object.getPrototypeOf(value);

    if (
        prototype !== Object.prototype &&
        prototype !== null
    ) return false;

    return (
        Reflect.ownKeys(value).length === keys.length &&
        keys.every(key => {
            const descriptor =
                Object.getOwnPropertyDescriptor(value, key);

            return descriptor &&
                Object.hasOwn(descriptor, "value");
        })
    );
}

function validTimestamp(value) {
    if (typeof value !== "string") return false;

    const date = new Date(value);

    return Number.isFinite(date.getTime()) &&
        date.toISOString() === value;
}

export function validateContextExposure(
    record,
    reviewerId
) {
    try {
        if (arguments.length !== 2) fail();

        createReviewerAccess(reviewerId);

        if (!exactObject(record, [
            "version",
            "reviewerId",
            "stage",
            "exposureRecorded",
            "recordedAt",
            "stage1Lock"
        ])) fail();

        if (
            record.version !== 1 ||
            record.reviewerId !== reviewerId ||
            record.stage !== 2 ||
            record.exposureRecorded !== true ||
            !validTimestamp(record.recordedAt)
        ) fail();

        const stage1Lock = validateStage1Lock(
            record.stage1Lock,
            reviewerId
        );

        if (
            Date.parse(record.recordedAt) <
            Date.parse(stage1Lock.finalizedAt)
        ) fail();

        return Object.freeze({
            version: 1,
            reviewerId,
            stage: 2,
            exposureRecorded: true,
            recordedAt: record.recordedAt,
            stage1Lock
        });

    } catch {
        fail();
    }
}

export function verifyExposureBinding(
    exposure,
    lock,
    reviewerId
) {
    try {
        if (arguments.length !== 3) fail();

        const marker = validateContextExposure(
            exposure,
            reviewerId
        );

        const validatedLock = validateStage1Lock(
            lock,
            reviewerId
        );

        if (
            JSON.stringify(marker.stage1Lock) !==
            JSON.stringify(validatedLock)
        ) fail();

        return marker;

    } catch {
        fail();
    }
}

async function inspectDirectory(path) {
    let info;

    try {
        info = await lstat(path);
    } catch (error) {
        if (error.code === "ENOENT") return false;
        throw error;
    }

    if (
        !info.isDirectory() ||
        info.isSymbolicLink()
    ) fail();

    const canonical = await realpath(path);

    if (relative(path, canonical) !== "") fail();

    return true;
}

async function ensureDirectory(path) {
    try {
        await mkdir(path, { mode: 0o700 });
    } catch (error) {
        if (error.code !== "EEXIST") throw error;
    }

    if (!(await inspectDirectory(path))) fail();
}

// Internal storage primitive.
// Does not authorize context access independently.
export function createContextExposureStore(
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
        `reviewer-${reviewerId}`
    );

    const markerPath = join(
        directory,
        "stage-2-exposure.json"
    );

    async function readExposure() {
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
                        markerPath
                    );
            } catch (error) {
                if (error.code === "ENOENT") return null;
                throw error;
            }

            const info = await lstat(verified);

            if (
                info.size === 0 ||
                info.size > MAX_BYTES
            ) fail();

            const bytes = await readFile(verified);

            if (
                bytes.length === 0 ||
                bytes.length > MAX_BYTES
            ) fail();

            const text = new TextDecoder(
                "utf-8",
                {
                    fatal: true,
                    ignoreBOM: true
                }
            ).decode(bytes);

            const marker = validateContextExposure(
                JSON.parse(text),
                reviewerId
            );

            const canonical =
                JSON.stringify(marker, null, 2) + "\n";

            if (text !== canonical) fail();

            return marker;

        } catch {
            fail();
        }
    }

    // Must be called under the shared reviewer session
    // after validating the actual permanent Stage 1 lock.
    async function recordExposure(lock) {
        if (arguments.length !== 1) fail();

        const validatedLock = validateStage1Lock(
            lock,
            reviewerId
        );

        const existing = await readExposure();

        if (existing !== null) {
            return verifyExposureBinding(
                existing,
                validatedLock,
                reviewerId
            );
        }

        const proposed = validateContextExposure({
            version: 1,
            reviewerId,
            stage: 2,
            exposureRecorded: true,
            recordedAt: new Date().toISOString(),
            stage1Lock: validatedLock
        }, reviewerId);

        const bytes = Buffer.from(
            JSON.stringify(proposed, null, 2) + "\n",
            "utf8"
        );

        let handle;

        try {
            await ensureDirectory(root);
            await ensureDirectory(directory);

            handle = await open(
                markerPath,
                "wx",
                0o600
            );

            await handle.writeFile(bytes);
            await handle.sync();
            await handle.close();

            handle = undefined;

            const persisted = await readExposure();

            if (
                persisted === null ||
                JSON.stringify(persisted) !==
                JSON.stringify(proposed)
            ) fail();

            return persisted;

        } catch {
            if (handle) {
                await handle.close().catch(() => {});
            }

            // Preserve uncertain or partial marker state.
            // Never overwrite or automatically delete it.
            throw new ContextExposureError(
                "Context exposure could not be persisted.",
                "CONTEXT_EXPOSURE_WRITE_FAILED"
            );
        }
    }

    return Object.freeze({
        reviewer: access.reviewer,
        readExposure,
        recordExposure
    });
}
