import test from "node:test";
import assert from "node:assert/strict";

import {
    mkdtemp,
    writeFile,
    readFile,
    readdir,
    mkdir,
    unlink,
    rm,
    access
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    fingerprintBytes,
    readFileSnapshot,
    atomicReplaceFile,
    StaleFileError,
    FileBusyError
} from "../../tools/dataset-reviewer/lib/persistence.js";

const original = Buffer.from(
    '\uFEFF"ID","Notes"\r\n"001",""\r\n',
    "utf8"
);

const replacement = Buffer.from(
    '\uFEFF"ID","Notes"\r\n"001","Reviewed"\r\n',
    "utf8"
);

async function fixture(fn) {
    const root = await mkdtemp(
        join(tmpdir(), "fixit-persistence-test-")
    );

    const filePath = join(root, "sample.csv");
    const backupDirectory = join(root, "backups");

    try {
        await writeFile(filePath, original);

        const options = {
            filePath,
            backupDirectory,
            replacementBytes: replacement,
            expectedFingerprint:
                fingerprintBytes(original)
        };

        const save = overrides =>
            atomicReplaceFile({
                ...options,
                ...overrides
            });

        await fn({
            root,
            filePath,
            backupDirectory,
            options,
            save,
            lockPath: `${filePath}.reviewer.lock`
        });

    } finally {
        await rm(root, {
            recursive: true,
            force: true
        });
    }
}

async function assertClean(root) {
    const entries = await readdir(root);

    assert.equal(
        entries.some(name =>
            name.endsWith(".tmp") ||
            name.endsWith(".reviewer.lock")
        ),
        false
    );
}

// GROUP 1: FINGERPRINTING AND EXPORTS

test("01 - Required persistence exports exist", () => {
    for (const fn of [
        fingerprintBytes,
        readFileSnapshot,
        atomicReplaceFile,
        StaleFileError,
        FileBusyError
    ]) {
        assert.equal(typeof fn, "function");
    }
});

test("02 - Known SHA-256 digest is correct", () => {
    assert.equal(
        fingerprintBytes(Buffer.from("abc")),
        "ba7816bf8f01cfea414140de5dae2223" +
        "b00361a396177a9cb410ff61f20015ad"
    );
});

test("03 - Fingerprints are deterministic", () => {
    assert.equal(
        fingerprintBytes(original),
        fingerprintBytes(Buffer.from(original))
    );

    assert.notEqual(
        fingerprintBytes(original),
        fingerprintBytes(replacement)
    );
});

test("04 - Invalid fingerprint input is rejected", () => {
    for (const value of [
        null,
        undefined,
        "text",
        123,
        {}
    ]) {
        assert.throws(
            () => fingerprintBytes(value),
            /Expected file bytes/
        );
    }
});

// GROUP 2: FILE SNAPSHOTS

test("05 - Snapshot preserves exact file bytes", async () => {
    await fixture(async ({ filePath }) => {
        const snapshot = await readFileSnapshot(filePath);

        assert.deepEqual(snapshot.bytes, original);

        assert.equal(
            snapshot.fingerprint,
            fingerprintBytes(original)
        );
    });
});

test("06 - Snapshot reflects external file changes", async () => {
    await fixture(async ({ filePath }) => {
        const before = await readFileSnapshot(filePath);

        await writeFile(filePath, replacement);

        const after = await readFileSnapshot(filePath);

        assert.notEqual(
            before.fingerprint,
            after.fingerprint
        );

        assert.deepEqual(after.bytes, replacement);
    });
});

test("07 - Missing snapshot file is rejected", async () => {
    await fixture(async ({ root }) => {
        await assert.rejects(
            () => readFileSnapshot(
                join(root, "missing.csv")
            ),
            { code: "ENOENT" }
        );
    });
});

test("08 - Directory snapshot is rejected", async () => {
    await fixture(async ({ root }) => {
        await assert.rejects(
            () => readFileSnapshot(root),
            /Expected a regular file/
        );
    });
});

// GROUP 3: INPUT VALIDATION

test("09 - Missing destination path is rejected", async () => {
    await fixture(async ({ save }) => {
        await assert.rejects(
            () => save({ filePath: "" }),
            /File path is required/
        );
    });
});

test("10 - Missing backup directory is rejected", async () => {
    await fixture(async ({ save }) => {
        await assert.rejects(
            () => save({ backupDirectory: "" }),
            /Backup directory is required/
        );
    });
});

test("11 - Non-byte replacement is rejected", async () => {
    await fixture(async ({ save }) => {
        await assert.rejects(
            () => save({ replacementBytes: "text" }),
            /Replacement must contain bytes/
        );
    });
});

test("12 - Empty replacement is rejected", async () => {
    await fixture(async ({ save, filePath }) => {
        await assert.rejects(
            () => save({
                replacementBytes: Buffer.alloc(0)
            }),
            /Empty replacement/
        );

        assert.deepEqual(
            await readFile(filePath),
            original
        );
    });
});

test("13 - Invalid fingerprint formats are rejected", async () => {
    await fixture(async ({ save }) => {
        for (const value of [
            "",
            null,
            "invalid",
            "a".repeat(63),
            "g".repeat(64),
            "A".repeat(64)
        ]) {
            await assert.rejects(
                () => save({
                    expectedFingerprint: value
                }),
                /Invalid expected fingerprint/
            );
        }
    });
});

test("14 - Validation failure leaves no artifacts", async () => {
    await fixture(async ({ save, root }) => {
        await assert.rejects(
            () => save({
                replacementBytes: Buffer.alloc(0)
            })
        );

        assert.deepEqual(
            await readdir(root),
            ["sample.csv"]
        );
    });
});

// GROUP 4: ATOMIC REPLACEMENT AND BACKUPS

test("15 - Successful save replaces destination bytes", async () => {
    await fixture(async ({ save, filePath }) => {
        const result = await save();

        assert.equal(result.changed, true);

        assert.deepEqual(
            await readFile(filePath),
            replacement
        );

        assert.deepEqual(result.cleanupWarnings, []);
    });
});

test("16 - Backup preserves exact original bytes", async () => {
    await fixture(async ({ save }) => {
        const result = await save();

        assert.ok(result.backupPath);

        assert.deepEqual(
            await readFile(result.backupPath),
            original
        );
    });
});

test("17 - Returned fingerprint matches replacement", async () => {
    await fixture(async ({ save, filePath }) => {
        const result = await save();
        const current = await readFileSnapshot(filePath);

        assert.equal(
            result.fingerprint,
            current.fingerprint
        );

        assert.equal(
            result.fingerprint,
            fingerprintBytes(replacement)
        );
    });
});

test("18 - Identical save does not create a backup", async () => {
    await fixture(async ({
        save,
        backupDirectory
    }) => {
        const result = await save({
            replacementBytes: original
        });

        assert.equal(result.changed, false);
        assert.equal(result.backupPath, null);

        assert.deepEqual(result.cleanupWarnings, []);

        await assert.rejects(
            () => access(backupDirectory),
            { code: "ENOENT" }
        );
    });
});

test("19 - Sequential saves create unique backups", async () => {
    await fixture(async ({
        save,
        backupDirectory
    }) => {
        const first = await save();

        const second = await save({
            replacementBytes: original,
            expectedFingerprint: first.fingerprint
        });

        assert.notEqual(
            first.backupPath,
            second.backupPath
        );

        assert.equal(
            (await readdir(backupDirectory)).length,
            2
        );

        assert.deepEqual(
            await readFile(first.backupPath),
            original
        );

        assert.deepEqual(
            await readFile(second.backupPath),
            replacement
        );
    });
});

test("20 - Multilingual replacement preserves bytes", async () => {
    await fixture(async ({ save, filePath }) => {
        const bytes = Buffer.from(
            '\uFEFF"ID","Notes"\r\n' +
            '"001","Dili moandar \u2014 caf\u00E9"\r\n',
            "utf8"
        );

        await save({
            replacementBytes: bytes
        });

        assert.deepEqual(
            await readFile(filePath),
            bytes
        );
    });
});

// GROUP 5: LOCKING AND CONCURRENCY

test("21 - Stale fingerprint rejects replacement", async () => {
    await fixture(async ({ save, filePath }) => {
        await assert.rejects(
            () => save({
                expectedFingerprint: "0".repeat(64)
            }),
            StaleFileError
        );

        assert.deepEqual(
            await readFile(filePath),
            original
        );
    });
});

test("22 - Old snapshot cannot overwrite a newer save", async () => {
    await fixture(async ({ save, filePath }) => {
        await save();

        await assert.rejects(
            () => save({
                replacementBytes: original
            }),
            StaleFileError
        );

        assert.deepEqual(
            await readFile(filePath),
            replacement
        );
    });
});

test("23 - Existing lock rejects competing save", async () => {
    await fixture(async ({
        save,
        lockPath,
        filePath
    }) => {
        await writeFile(lockPath, "existing lock");

        await assert.rejects(
            () => save(),
            FileBusyError
        );

        assert.equal(
            await readFile(lockPath, "utf8"),
            "existing lock"
        );

        assert.deepEqual(
            await readFile(filePath),
            original
        );
    });
});

test("24 - Two competing saves produce one winner", async () => {
    await fixture(async ({ save, filePath }) => {
        const outcomes = await Promise.allSettled([
            save({
                replacementBytes: Buffer.from("A")
            }),
            save({
                replacementBytes: Buffer.from("B")
            })
        ]);

        const success = outcomes.filter(
            item => item.status === "fulfilled"
        );

        const failure = outcomes.filter(
            item => item.status === "rejected"
        );

        assert.equal(success.length, 1);
        assert.equal(failure.length, 1);

        assert.ok(
            failure[0].reason instanceof FileBusyError ||
            failure[0].reason instanceof StaleFileError
        );

        const current = await readFileSnapshot(filePath);

        assert.equal(
            current.fingerprint,
            success[0].value.fingerprint
        );
    });
});

test("25 - Independent files can be saved concurrently", async () => {
    await fixture(async ({
        root,
        save,
        options,
        filePath
    }) => {
        const secondPath = join(root, "second.csv");

        await writeFile(secondPath, original);

        const results = await Promise.all([
            save(),
            atomicReplaceFile({
                ...options,
                filePath: secondPath
            })
        ]);

        assert.equal(results.length, 2);

        assert.ok(
            results.every(result => result.changed)
        );

        assert.notEqual(
            results[0].backupPath,
            results[1].backupPath
        );

        assert.deepEqual(
            await readFile(filePath),
            replacement
        );

        assert.deepEqual(
            await readFile(secondPath),
            replacement
        );
    });
});

// GROUP 6: FAILURE HANDLING AND CLEANUP

test("26 - Backup failure preserves original file", async () => {
    await fixture(async ({
        root,
        save,
        filePath
    }) => {
        const blockingFile = join(root, "blocked");

        await writeFile(blockingFile, "not a directory");

        await assert.rejects(
            () => save({
                backupDirectory: blockingFile
            })
        );

        assert.deepEqual(
            await readFile(filePath),
            original
        );

        await assertClean(root);
    });
});

test("27 - Missing destination is not recreated", async () => {
    await fixture(async ({
        save,
        filePath,
        root
    }) => {
        await unlink(filePath);

        await assert.rejects(
            () => save(),
            { code: "ENOENT" }
        );

        await assert.rejects(
            () => access(filePath),
            { code: "ENOENT" }
        );

        await assertClean(root);
    });
});

test("28 - Directory destination is not overwritten", async () => {
    await fixture(async ({ root, save }) => {
        const directory = join(root, "directory.csv");

        await mkdir(directory);

        await assert.rejects(
            () => save({ filePath: directory }),
            /Expected a regular file/
        );

        assert.deepEqual(
            await readdir(directory),
            []
        );

        await assertClean(root);
    });
});

test("29 - Stale failure releases lock for valid retry", async () => {
    await fixture(async ({
        save,
        root,
        filePath
    }) => {
        await assert.rejects(
            () => save({
                expectedFingerprint: "0".repeat(64)
            }),
            StaleFileError
        );

        await assertClean(root);

        const result = await save();

        assert.equal(result.changed, true);

        assert.deepEqual(
            await readFile(filePath),
            replacement
        );

        await assertClean(root);
    });
});

test("30 - Successful save leaves no temporary files", async () => {
    await fixture(async ({
        save,
        root,
        backupDirectory
    }) => {
        const result = await save();

        assert.deepEqual(result.cleanupWarnings, []);

        await assertClean(root);

        assert.equal(
            (await readdir(backupDirectory)).length,
            1
        );
    });
});