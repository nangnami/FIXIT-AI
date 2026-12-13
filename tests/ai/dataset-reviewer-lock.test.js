import test from "node:test";
import assert from "node:assert/strict";
import {
    mkdtemp, mkdir, writeFile, readFile,
    rm, access, link
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

import {
    createStageLockStore,
    validateStage1Lock
} from "../../tools/dataset-reviewer/lib/stage-lock.js";

import {
    createReviewerSession
} from "../../tools/dataset-reviewer/lib/reviewer-session.js";

import {
    createFinalizationCore,
    createStageFinalization
} from "../../tools/dataset-reviewer/lib/stage-finalization.js";

import {
    createWorksheetReader
} from "../../tools/dataset-reviewer/lib/worksheet-reader.js";

import {
    fingerprintBytes
} from "../../tools/dataset-reviewer/lib/persistence.js";

const lockRecord = (id = 1) => ({
    version: 1,
    reviewerId: id,
    stage: 1,
    locked: true,
    finalizedAt: "2026-12-13T00:00:00.000Z",
    completedRecords: 210,
    worksheets: {
        original: {
            rows: 180,
            fingerprint: "a".repeat(64)
        },
        active: {
            rows: 30,
            fingerprint: "b".repeat(64)
        }
    }
});

const complete = () => ({
    observedRelationship: "Duplicate",
    evidenceSufficiency: "Sufficient",
    locationConsistency: "Consistent",
    naturalLanguageA: "Yes",
    naturalLanguageB: "Yes",
    reviewerNotes: ""
});

const blank = () => Object.fromEntries(
    Object.keys(complete()).map(key => [key, ""])
);

const missing = path =>
    assert.rejects(access(path), { code: "ENOENT" });

async function fixture(fn, id = 1) {
    const root = await mkdtemp(join(tmpdir(), "fixit-lock-test-"));

    try {
        const store = createStageLockStore(id, root);
        const session = createReviewerSession(id, root);
        const reviewer = store.reviewer;

        const data = Object.fromEntries(
            Object.entries({ original: 180, active: 30 })
                .map(([dataset, count]) => [
                    dataset,
                    Array.from({ length: count }, (_, index) => ({
                        pairId: `TEST-${dataset}-${index}`,
                        answers: complete()
                    }))
                ])
        );

        const reader = {
            reviewer,
            async readWorksheet(dataset, stage) {
                assert.equal(stage, 1);

                const records = structuredClone(data[dataset]);

                return {
                    reviewer,
                    dataset,
                    stage,
                    rowCount: records.length,
                    records,
                    fingerprint: fingerprintBytes(
                        Buffer.from(JSON.stringify(records))
                    )
                };
            }
        };

        const makeCore = overrides => createFinalizationCore({
            reviewerId: id,
            reader,
            store,
            session,
            ...overrides
        });

        const directory = join(root, `reviewer-${id}`);

        await fn({
            root, store, session, reviewer, data, reader,
            makeCore,
            core: makeCore(),
            lockPath: join(directory, "stage-1-lock.json"),
            sessionPath: join(directory, "session.lock"),
            directory
        });
    } finally {
        await rm(root, { recursive: true, force: true });
    }
}

function check(name, fn) {
    test(name, () => fixture(fn));
}

// GROUP 1: PERSISTENT LOCK STORAGE

test("01 - Valid schema is deeply frozen", () => {
    const value = validateStage1Lock(lockRecord(), 1);
    assert.deepEqual(value, lockRecord());
    assert.ok(Object.isFrozen(value));
    assert.ok(Object.isFrozen(value.worksheets));
    assert.ok(Object.isFrozen(value.worksheets.original));
    assert.ok(Object.isFrozen(value.worksheets.active));
});

test("02 - Invalid lock metadata rejected", () => {
    for (const [key, value] of [
        ["version", 2],
        ["stage", 2],
        ["locked", false],
        ["completedRecords", 209],
        ["finalizedAt", "invalid"],
        ["reviewerId", 2]
    ]) {
        assert.throws(() => validateStage1Lock({
            ...lockRecord(), [key]: value
        }, 1));
    }
});

test("03 - Invalid worksheet entries rejected", () => {
    for (const dataset of ["original", "active"]) {
        for (const patch of [
            { rows: 0 },
            { fingerprint: "invalid" },
            { fingerprint: "A".repeat(64) },
            { extra: true }
        ]) {
            const record = lockRecord();
            Object.assign(record.worksheets[dataset], patch);
            assert.throws(() => validateStage1Lock(record, 1));
        }
    }
});

test("04 - Unexpected and missing keys rejected", () => {
    const record = lockRecord();
    delete record.finalizedAt;
    assert.throws(() => validateStage1Lock(record, 1));
    assert.throws(() => validateStage1Lock({
        ...lockRecord(), extra: true
    }, 1));
});

check("05 - Missing lock does not create state", async f => {
    assert.equal(await f.store.readLock(), null);
    await missing(f.directory);
});

check("06 - Invalid lock creates no state", async f => {
    await assert.rejects(f.store.createLock({}));
    await missing(f.directory);
});

check("07 - Lock persisted in canonical format", async f => {
    await f.store.createLock(lockRecord());
    assert.equal(
        await readFile(f.lockPath, "utf8"),
        JSON.stringify(lockRecord(), null, 2) + "\n"
    );
});

check("08 - Existing lock cannot be replaced", async f => {
    await f.store.createLock(lockRecord());
    const before = await readFile(f.lockPath);

    await assert.rejects(f.store.createLock({
        ...lockRecord(),
        finalizedAt: "2026-12-14T00:00:00.000Z"
    }), { code: "STAGE_LOCK_EXISTS" });

    assert.deepEqual(await readFile(f.lockPath), before);
});

check("09 - Reviewer locks are isolated", async f => {
    await f.store.createLock(lockRecord());

    const other = createStageLockStore(2, f.root);
    assert.equal(await other.readLock(), null);
    await other.createLock(lockRecord(2));

    assert.equal((await f.store.readLock()).reviewerId, 1);
    assert.equal((await other.readLock()).reviewerId, 2);
});

check("10 - Concurrent lock creation has one winner", async f => {
    const results = await Promise.allSettled([
        f.store.createLock(lockRecord()),
        f.store.createLock(lockRecord())
    ]);

    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);

    const rejected = results.find(r => r.status === "rejected");
    assert.equal(rejected.reason.code, "STAGE_LOCK_EXISTS");
    assert.deepEqual(await f.store.readLock(), lockRecord());
});

// GROUP 2: SESSION SYNCHRONIZATION

check("11 - Session returns operation result", async f => {
    assert.equal(await f.session.runExclusive(() => 42), 42);
    await missing(f.sessionPath);
});

check("12 - Session exists throughout operation", async f => {
    await f.session.runExclusive(async () => {
        const value = JSON.parse(await readFile(f.sessionPath, "utf8"));
        assert.equal(value.reviewerId, 1);
        assert.equal(value.pid, process.pid);
        assert.ok(value.token);
    });
    await missing(f.sessionPath);
});

check("13 - Same reviewer concurrent operation blocked", async f => {
    await f.session.runExclusive(async () => {
        await assert.rejects(
            f.session.runExclusive(() => assert.fail("Executed")),
            { code: "REVIEWER_SESSION_BUSY" }
        );
    });
});

check("14 - Separate instances share session lock", async f => {
    const second = createReviewerSession(1, f.root);

    await f.session.runExclusive(async () => {
        await assert.rejects(
            second.runExclusive(() => assert.fail("Executed")),
            { code: "REVIEWER_SESSION_BUSY" }
        );
    });
});

check("15 - Different reviewers operate independently", async f => {
    const other = createReviewerSession(2, f.root);

    await f.session.runExclusive(async () => {
        assert.equal(await other.runExclusive(() => 2), 2);
    });
});

check("16 - Operation errors preserved and cleaned up", async f => {
    const error = new Error("Artificial operation failure");

    await assert.rejects(
        f.session.runExclusive(() => { throw error; }),
        actual => actual === error
    );

    await missing(f.sessionPath);
});

check("17 - Existing session bytes preserved", async f => {
    await mkdir(f.directory);
    await writeFile(f.sessionPath, "existing");

    await assert.rejects(
        f.session.runExclusive(() => assert.fail("Executed")),
        { code: "REVIEWER_SESSION_BUSY" }
    );

    assert.equal(await readFile(f.sessionPath, "utf8"), "existing");
});

check("18 - Invalid operation and override rejected", async f => {
    await assert.rejects(f.session.runExclusive(null));
    await assert.rejects(f.session.runExclusive(() => 1, 2));
    await missing(f.directory);
});

check("19 - Directory at session path fails closed", async f => {
    await mkdir(f.directory);
    await mkdir(f.sessionPath);

    await assert.rejects(
        f.session.runExclusive(() => assert.fail("Executed"))
    );
});

check("20 - Sequential operations remain available", async f => {
    for (let i = 0; i < 5; i++) {
        assert.equal(await f.session.runExclusive(() => i), i);
    }
    await missing(f.sessionPath);
});

// GROUP 3: FINALIZATION ELIGIBILITY

check("21 - All blank records cannot finalize", async f => {
    for (const records of Object.values(f.data)) {
        for (const row of records) row.answers = blank();
    }

    const status = await f.core.getStage1Status();
    assert.equal(status.completedRecords, 0);
    assert.equal(status.locked, false);

    await assert.rejects(f.core.finalizeStage1(), {
        code: "STAGE1_INCOMPLETE"
    });
    assert.equal(await f.store.readLock(), null);
});

check("22 - Incomplete answer blocks finalization", async f => {
    f.data.original[0].answers.naturalLanguageA = "";

    await assert.rejects(f.core.finalizeStage1(), {
        code: "STAGE1_INCOMPLETE"
    });
});

check("23 - Invalid categorical answer blocks finalization", async f => {
    f.data.active[0].answers.observedRelationship = "Invalid";

    await assert.rejects(f.core.finalizeStage1(), {
        code: "STAGE1_INCOMPLETE"
    });
});

check("24 - Missing required notes block finalization", async f => {
    f.data.original[0].answers.evidenceSufficiency = "Insufficient";

    await assert.rejects(f.core.finalizeStage1(), {
        code: "STAGE1_INCOMPLETE"
    });
});

check("25 - 209 completed records are insufficient", async f => {
    f.data.active[29].answers = blank();

    assert.equal(
        (await f.core.getStage1Status()).completedRecords, 209
    );

    await assert.rejects(f.core.finalizeStage1(), {
        code: "STAGE1_INCOMPLETE"
    });
});

check("26 - 210 completed records are eligible but unlocked", async f => {
    const status = await f.core.getStage1Status();
    assert.equal(status.completedRecords, 210);
    assert.equal(status.eligibleForFinalization, true);
    assert.equal(status.locked, false);
    assert.equal(status.stage2AccessEnabled, false);
});

check("27 - Complete records finalize successfully", async f => {
    const status = await f.core.finalizeStage1();

    assert.equal(status.locked, true);
    assert.equal(status.completedRecords, 210);
    assert.equal(status.eligibleForFinalization, false);
    assert.equal(status.stage2AccessEnabled, false);
    await missing(f.sessionPath);
});

check("28 - Finalization stores both worksheet fingerprints", async f => {
    await f.core.finalizeStage1();
    const lock = await f.store.readLock();

    for (const dataset of ["original", "active"]) {
        const worksheet = await f.reader.readWorksheet(dataset, 1);
        assert.equal(
            lock.worksheets[dataset].fingerprint,
            worksheet.fingerprint
        );
        assert.equal(lock.worksheets[dataset].rows, worksheet.rowCount);
    }
});

check("29 - Required notes permit complete assessment", async f => {
    f.data.original[0].answers.evidenceSufficiency = "Insufficient";
    f.data.original[0].answers.reviewerNotes = "Artificial test note.";

    assert.equal((await f.core.finalizeStage1()).locked, true);
});

check("30 - Repeated finalization preserves original lock", async f => {
    const first = await f.core.finalizeStage1();
    const bytes = await readFile(f.lockPath);

    assert.deepEqual(await f.core.finalizeStage1(), first);
    assert.deepEqual(await readFile(f.lockPath), bytes);
});

// GROUP 4: FINALIZED WORKSHEET INTEGRITY

check("31 - Changed original worksheet rejected", async f => {
    await f.core.finalizeStage1();
    f.data.original[0].answers.reviewerNotes = "Changed.";

    await assert.rejects(f.core.getStage1Status(), {
        code: "FINALIZED_WORKSHEET_CHANGED"
    });
});

check("32 - Changed active worksheet rejected", async f => {
    await f.core.finalizeStage1();
    f.data.active[0].answers.reviewerNotes = "Changed.";

    await assert.rejects(f.core.finalizeStage1(), {
        code: "FINALIZED_WORKSHEET_CHANGED"
    });
});

check("33 - Incomplete finalized worksheet rejected", async f => {
    await f.core.finalizeStage1();
    f.data.original[0].answers = blank();

    await assert.rejects(f.core.getStage1Status(), {
        code: "FINALIZED_WORKSHEET_CHANGED"
    });
});

check("34 - Precommit worksheet change rejected", async f => {
    let reads = 0;

    const reader = {
        ...f.reader,
        async readWorksheet(dataset, stage) {
            if (++reads === 3) {
                f.data.original[0].answers.reviewerNotes = "Changed.";
            }
            return f.reader.readWorksheet(dataset, stage);
        }
    };

    await assert.rejects(f.makeCore({ reader }).finalizeStage1(), {
        code: "FINALIZED_WORKSHEET_CHANGED"
    });

    assert.equal(await f.store.readLock(), null);
});

check("35 - Postcommit change preserves fail-closed lock", async f => {
    const store = {
        ...f.store,
        async createLock(record) {
            const result = await f.store.createLock(record);
            f.data.active[0].answers.reviewerNotes = "Changed.";
            return result;
        }
    };

    await assert.rejects(f.makeCore({ store }).finalizeStage1(), {
        code: "FINALIZED_WORKSHEET_CHANGED"
    });

    assert.ok(await f.store.readLock());

    await assert.rejects(f.core.getStage1Status(), {
        code: "FINALIZED_WORKSHEET_CHANGED"
    });
});

check("36 - Cross-reviewer dependencies rejected", async f => {
    for (const key of ["reader", "store", "session"]) {
        assert.throws(() => f.makeCore({
            [key]: { reviewer: { id: 2 } }
        }));
    }
});

check("37 - Incorrect worksheet identity rejected", async f => {
    const reader = {
        ...f.reader,
        async readWorksheet(dataset, stage) {
            return {
                ...await f.reader.readWorksheet(dataset, stage),
                reviewer: { id: 2 }
            };
        }
    };

    await assert.rejects(f.makeCore({ reader }).finalizeStage1());
    assert.equal(await f.store.readLock(), null);
});

check("38 - Invalid worksheet fingerprint rejected", async f => {
    const reader = {
        ...f.reader,
        async readWorksheet(dataset, stage) {
            return {
                ...await f.reader.readWorksheet(dataset, stage),
                fingerprint: "invalid"
            };
        }
    };

    await assert.rejects(f.makeCore({ reader }).finalizeStage1());
    assert.equal(await f.store.readLock(), null);
});

check("39 - Busy session prevents finalization", async f => {
    await f.session.runExclusive(async () => {
        await assert.rejects(f.core.finalizeStage1(), {
            code: "REVIEWER_SESSION_BUSY"
        });
    });

    assert.equal(await f.store.readLock(), null);
});

check("40 - Safe status metadata and fixed arguments", async f => {
    const status = await f.core.finalizeStage1();

    assert.deepEqual(Object.keys(status).sort(), [
        "reviewer", "stage", "locked", "finalizedAt",
        "completedRecords", "totalRecords",
        "eligibleForFinalization", "stage2AccessEnabled"
    ].sort());

    assert.ok(Object.isFrozen(status));
    await assert.rejects(f.core.getStage1Status(2));
    await assert.rejects(f.core.finalizeStage1(2));
    assert.throws(() => createStageFinalization(1, f.root));
});

// GROUP 5: RESTART AND FAIL-CLOSED RECOVERY

check("41 - Recreated service recognizes finalized state", async f => {
    const first = await f.core.finalizeStage1();

    const recreated = f.makeCore({
        store: createStageLockStore(1, f.root),
        session: createReviewerSession(1, f.root)
    });

    assert.deepEqual(await recreated.getStage1Status(), first);
});

check("42 - New Node process reads persisted lock", async f => {
    await f.store.createLock(lockRecord());

    const output = execFileSync(process.execPath, [
        "--input-type=module",
        "-e",
        `
        import { createStageLockStore } from
            "./tools/dataset-reviewer/lib/stage-lock.js";
        const store = createStageLockStore(1, process.argv[1]);
        console.log(JSON.stringify(await store.readLock()));
        `,
        f.root
    ], { encoding: "utf8", timeout: 15000 });

    assert.deepEqual(JSON.parse(output), lockRecord());
});

check("43 - Malformed and empty locks fail closed", async f => {
    await mkdir(f.directory);

    for (const value of ["", "{", "null", "x".repeat(4097)]) {
        await writeFile(f.lockPath, value);

        await assert.rejects(f.store.readLock(), {
            code: "STAGE_LOCK_INVALID"
        });
    }
});

check("44 - Duplicate JSON keys rejected", async f => {
    await mkdir(f.directory);

    const text = JSON.stringify(lockRecord(), null, 2)
        .replace('"version": 1,', '"version": 1,\n  "version": 1,');

    await writeFile(f.lockPath, text + "\n");

    await assert.rejects(f.store.readLock(), {
        code: "STAGE_LOCK_INVALID"
    });
});

check("45 - Copied reviewer lock rejected", async f => {
    await mkdir(f.directory);
    await writeFile(
        f.lockPath,
        JSON.stringify(lockRecord(2), null, 2) + "\n"
    );

    await assert.rejects(f.store.readLock(), {
        code: "STAGE_LOCK_INVALID"
    });
});

check("46 - Invalid UTF-8 lock rejected", async f => {
    await mkdir(f.directory);
    await writeFile(f.lockPath, Buffer.from([0xC3, 0x28]));

    await assert.rejects(f.store.readLock(), {
        code: "STAGE_LOCK_INVALID"
    });
});

check("47 - Hard-linked lock rejected", async f => {
    await f.store.createLock(lockRecord());
    await link(f.lockPath, join(f.root, "duplicate-link.json"));

    await assert.rejects(f.store.readLock(), {
        code: "STAGE_LOCK_INVALID"
    });
});

check("48 - Corrupt lock blocks status and finalization", async f => {
    await mkdir(f.directory);
    await writeFile(f.lockPath, "corrupted");

    await assert.rejects(f.core.getStage1Status(), {
        code: "STAGE_LOCK_INVALID"
    });

    await assert.rejects(f.core.finalizeStage1(), {
        code: "STAGE_LOCK_INVALID"
    });

    assert.equal(await readFile(f.lockPath, "utf8"), "corrupted");
});

check("49 - Stale session is not automatically removed", async f => {
    await mkdir(f.directory);
    await writeFile(f.sessionPath, "");

    const restarted = createReviewerSession(1, f.root);

    await assert.rejects(
        restarted.runExclusive(() => assert.fail("Executed")),
        { code: "REVIEWER_SESSION_BUSY" }
    );

    assert.equal(await readFile(f.sessionPath, "utf8"), "");
});

test("50 - Finalization does not enable Stage 2 reader", async () => {
    await fixture(async f => {
        const status = await f.core.finalizeStage1();
        assert.equal(status.reviewer.id, 2);
        assert.equal(status.stage2AccessEnabled, false);

        const reader = createWorksheetReader(2);

        for (const dataset of ["original", "active"]) {
            await assert.rejects(reader.readWorksheet(dataset, 2), {
                code: "STAGE_LOCKED"
            });
        }
    }, 2);
});