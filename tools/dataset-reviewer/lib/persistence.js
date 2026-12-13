import {
    open,
    readFile,
    rename,
    unlink,
    mkdir,
    lstat
} from "node:fs/promises";

import {
    dirname,
    basename,
    join,
    resolve
} from "node:path";

import {
    createHash,
    randomUUID
} from "node:crypto";

export function fingerprintBytes(bytes) {
    if (!(bytes instanceof Uint8Array)) {
        throw new TypeError("Expected file bytes.");
    }

    return createHash("sha256")
        .update(bytes)
        .digest("hex");
}

export class StaleFileError extends Error {
    constructor() {
        super("File changed since it was loaded.");
        this.name = "StaleFileError";
        this.code = "STALE_FILE";
    }
}

export class FileBusyError extends Error {
    constructor() {
        super("Another save holds the file lock.");
        this.name = "FileBusyError";
        this.code = "FILE_BUSY";
    }
}

async function requireRegularFile(path) {
    const info = await lstat(path);

    if (!info.isFile() || info.isSymbolicLink()) {
        throw new Error("Expected a regular file.");
    }
}

export async function readFileSnapshot(path) {
    await requireRegularFile(path);

    const bytes = await readFile(path);

    return {
        bytes,
        fingerprint: fingerprintBytes(bytes)
    };
}

async function writeExclusive(path, bytes) {
    let handle;
    let created = false;

    try {
        handle = await open(path, "wx", 0o600);
        created = true;

        await handle.writeFile(bytes);
        await handle.sync();
        await handle.close();

        handle = undefined;

    } catch (error) {
        if (handle) {
            await handle.close().catch(() => {});
        }

        if (created) {
            await unlink(path).catch(() => {});
        }

        throw error;
    }
}

async function acquireLock(path) {
    let handle;

    try {
        handle = await open(path, "wx", 0o600);

    } catch (error) {
        if (error.code === "EEXIST") {
            throw new FileBusyError();
        }

        throw error;
    }

    try {
        await handle.writeFile(
            JSON.stringify({
                pid: process.pid,
                createdAt: new Date().toISOString()
            })
        );

        await handle.sync();

        return handle;

    } catch (error) {
        await handle.close().catch(() => {});
        await unlink(path).catch(() => {});
        throw error;
    }
}

export async function atomicReplaceFile({
    filePath,
    replacementBytes,
    expectedFingerprint,
    backupDirectory
}) {
    if (
        typeof filePath !== "string" ||
        filePath.trim() === ""
    ) {
        throw new TypeError("File path is required.");
    }

    if (
        typeof backupDirectory !== "string" ||
        backupDirectory.trim() === ""
    ) {
        throw new TypeError("Backup directory is required.");
    }

    if (!(replacementBytes instanceof Uint8Array)) {
        throw new TypeError("Replacement must contain bytes.");
    }

    if (replacementBytes.byteLength === 0) {
        throw new Error("Empty replacement is not allowed.");
    }

    if (
        typeof expectedFingerprint !== "string" ||
        !/^[a-f0-9]{64}$/.test(expectedFingerprint)
    ) {
        throw new Error("Invalid expected fingerprint.");
    }

    const destination = resolve(filePath);
    const backupRoot = resolve(backupDirectory);

    const replacement = Buffer.from(replacementBytes);
    const replacementFingerprint =
        fingerprintBytes(replacement);

    const lockPath = `${destination}.reviewer.lock`;

    const token = randomUUID();

    const temporaryPath = join(
        dirname(destination),
        `.${basename(destination)}.${token}.tmp`
    );

    const lock = await acquireLock(lockPath);

    let temporaryCreated = false;
    let backupPath = null;
    let result;
    let failure;

    const cleanupWarnings = [];

    try {
        const original = await readFileSnapshot(destination);

        if (
            original.fingerprint !== expectedFingerprint
        ) {
            throw new StaleFileError();
        }

        if (original.bytes.equals(replacement)) {
            result = {
                changed: false,
                fingerprint: original.fingerprint,
                backupPath: null
            };

        } else {
            await mkdir(backupRoot, {
                recursive: true,
                mode: 0o700
            });

            const stamp = new Date()
                .toISOString()
                .replace(/[:.]/g, "-");

            backupPath = join(
                backupRoot,
                `${basename(destination)}.${stamp}.${token}.bak`
            );

            await writeExclusive(
                backupPath,
                original.bytes
            );

            const backup = await readFileSnapshot(backupPath);

            if (
                backup.fingerprint !== original.fingerprint
            ) {
                throw new Error("Backup verification failed.");
            }

            await writeExclusive(
                temporaryPath,
                replacement
            );

            temporaryCreated = true;

            const staged = await readFileSnapshot(
                temporaryPath
            );

            if (
                staged.fingerprint !== replacementFingerprint
            ) {
                throw new Error(
                    "Temporary file verification failed."
                );
            }

            const latest = await readFileSnapshot(
                destination
            );

            if (
                latest.fingerprint !== expectedFingerprint
            ) {
                throw new StaleFileError();
            }

            await rename(
                temporaryPath,
                destination
            );

            temporaryCreated = false;

            result = {
                changed: true,
                fingerprint: replacementFingerprint,
                backupPath
            };
        }

    } catch (error) {
        failure = error;

    } finally {
        if (temporaryCreated) {
            try {
                await unlink(temporaryPath);
            } catch (error) {
                cleanupWarnings.push(
                    `Temporary cleanup failed: ${error.code}`
                );
            }
        }

        try {
            await lock.close();
        } catch (error) {
            cleanupWarnings.push(
                `Lock close failed: ${error.code}`
            );
        }

        try {
            await unlink(lockPath);
        } catch (error) {
            cleanupWarnings.push(
                `Lock cleanup failed: ${error.code}`
            );
        }
    }

    if (failure) {
        failure.backupPath = backupPath;
        failure.cleanupWarnings = cleanupWarnings;
        throw failure;
    }

    return {
        ...result,
        cleanupWarnings
    };
}