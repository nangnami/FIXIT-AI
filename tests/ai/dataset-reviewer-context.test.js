import test from "node:test";
import assert from "node:assert/strict";

import {
    mkdtemp, rm, readFile, writeFile,
    unlink, access, link
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    validateContextAlignment
} from "../../tools/dataset-reviewer/lib/context-alignment.js";

import {
    validateContextExposure,
    verifyExposureBinding,
    createContextExposureStore
} from "../../tools/dataset-reviewer/lib/context-exposure.js";

import {
    createAuthorizationCore,
    createStageAuthorization
} from "../../tools/dataset-reviewer/lib/stage-authorization.js";

import {
    createContextReaderCore,
    createContextReader
} from "../../tools/dataset-reviewer/lib/context-reader.js";

import {
    createStageFinalization,
    createFinalizationCore
} from "../../tools/dataset-reviewer/lib/stage-finalization.js";

import {
    createStageLockStore,
    REVIEWER_STATE_ROOT
} from "../../tools/dataset-reviewer/lib/stage-lock.js";

import {
    createReviewerSession
} from "../../tools/dataset-reviewer/lib/reviewer-session.js";

import {
    fingerprintBytes
} from "../../tools/dataset-reviewer/lib/persistence.js";

const counts = { original: 180, active: 30 };

const hash = value =>
    fingerprintBytes(Buffer.from(JSON.stringify(value)));

const complete = () => ({
    observedRelationship: "Duplicate",
    evidenceSufficiency: "Sufficient",
    locationConsistency: "Consistent",
    naturalLanguageA: "Yes",
    naturalLanguageB: "Yes",
    reviewerNotes: ""
});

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

const markerRecord = (id = 1) => ({
    version: 1,
    reviewerId: id,
    stage: 2,
    exposureRecorded: true,
    recordedAt: "2026-12-13T01:00:00.000Z",
    stage1Lock: lockRecord(id)
});

const alignmentError = {
    code: "CONTEXT_ALIGNMENT_FAILED"
};

const exposureError = {
    code: "CONTEXT_EXPOSURE_INVALID"
};

const missing = path =>
    assert.rejects(access(path), { code: "ENOENT" });

function projection(dataset, stage, id = 1) {
    return {
        reviewer: { id },
        dataset,
        stage,
        rowCount: counts[dataset],
        records: Array.from(
            { length: counts[dataset] },
            (_, i) => ({
                pairId: `TEST-${dataset}-${i}`
            })
        )
    };
}

async function fixture(fn, id = 1) {
    const root = await mkdtemp(
        join(tmpdir(), "fixit-context-test-")
    );

    try {
        const store = createStageLockStore(id, root);
        const exposure = createContextExposureStore(id, root);
        const session = createReviewerSession(id, root);
        const reviewer = store.reviewer;

        const directory = join(root, `reviewer-${id}`);

        const lockPath = join(
            directory, "stage-1-lock.json"
        );

        const markerPath = join(
            directory, "stage-2-exposure.json"
        );

        const sessionPath = join(
            directory, "session.lock"
        );

        const data = {};
        const contexts = {};

        for (const [dataset, count] of Object.entries(counts)) {
            data[dataset] = Array.from(
                { length: count },
                (_, i) => ({
                    pairId: `TEST-${dataset}-${i}`,
                    answers: complete()
                })
            );

            contexts[dataset] = data[dataset].map(record => ({
                "Pair ID": record.pairId,
                "Synthetic Incident Context": "Artificial test context.",
                "Reviewed Incident Identity": "",
                "Review Decision": "",
                "Reviewer Notes": ""
            }));
        }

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
                    fingerprint: hash(records)
                };
            }
        };

        const makeFinalization = overrides =>
            createFinalizationCore({
                reviewerId: id,
                reader,
                store,
                session,
                exposure,
                ...overrides
            });

        const finalization = makeFinalization();

        const makeAuthorization = overrides =>
            createAuthorizationCore({
                reviewerId: id,
                finalization,
                session,
                store,
                exposure,
                ...overrides
            });

        const authorization = makeAuthorization();

        let loads = 0;

        async function loadWorksheet(dataset) {
            loads++;

            const rows = structuredClone(contexts[dataset]);

            return {
                reviewerId: id,
                dataset,
                stage: 2,
                rows,
                fingerprint: hash(rows)
            };
        }

        const makeContext = overrides =>
            createContextReaderCore({
                reviewerId: id,
                authorization,
                loadWorksheet,
                stage1Reader: reader,
                ...overrides
            });

        await fn({
            id, root, reviewer, store, exposure, session,
            directory, lockPath, markerPath, sessionPath,
            data, contexts, reader, finalization,
            authorization, loadWorksheet,
            makeFinalization, makeAuthorization, makeContext,
            context: makeContext(),
            loads: () => loads,
            finalize: () => finalization.finalizeStage1()
        });

    } finally {
        await rm(root, { recursive: true, force: true });
    }
}

function check(name, fn, id = 1) {
    test(name, () => fixture(fn, id));
}

// GROUP 1: CROSS-STAGE ALIGNMENT

test("01 - Original pair membership accepted", () => {
    const result = validateContextAlignment(
        1, "original",
        projection("original", 1),
        projection("original", 2)
    );

    assert.deepEqual(result, {
        valid: true,
        dataset: "original",
        matchedRecords: 180
    });

    assert.ok(Object.isFrozen(result));
});

test("02 - Active pair membership accepted", () => {
    assert.equal(validateContextAlignment(
        1, "active",
        projection("active", 1),
        projection("active", 2)
    ).matchedRecords, 30);
});

test("03 - Reviewer 2 membership accepted", () => {
    assert.equal(validateContextAlignment(
        2, "active",
        projection("active", 1, 2),
        projection("active", 2, 2)
    ).valid, true);
});

test("04 - Row order does not affect membership", () => {
    const first = projection("active", 1);
    const second = projection("active", 2);

    second.records.reverse();

    assert.equal(validateContextAlignment(
        1, "active", first, second
    ).valid, true);
});

test("05 - Unknown pair rejected", () => {
    const first = projection("active", 1);
    const second = projection("active", 2);

    second.records[0].pairId = "UNKNOWN";

    assert.throws(() => validateContextAlignment(
        1, "active", first, second
    ), alignmentError);
});

test("06 - Duplicate pair rejected in either stage", () => {
    for (const stage of [1, 2]) {
        const first = projection("active", 1);
        const second = projection("active", 2);
        const target = stage === 1 ? first : second;

        target.records[1].pairId = target.records[0].pairId;

        assert.throws(() => validateContextAlignment(
            1, "active", first, second
        ), alignmentError);
    }
});

test("07 - Missing and extra records rejected", () => {
    for (const extra of [false, true]) {
        const first = projection("active", 1);
        const second = projection("active", 2);

        if (extra) {
            second.records.push({ pairId: "EXTRA" });
        } else {
            second.records.pop();
        }

        assert.throws(() => validateContextAlignment(
            1, "active", first, second
        ), alignmentError);
    }
});

test("08 - Invalid and padded identifiers rejected", () => {
    for (const value of ["", " ", " TEST-active-0", 123, null]) {
        const first = projection("active", 1);
        const second = projection("active", 2);

        second.records[0].pairId = value;

        assert.throws(() => validateContextAlignment(
            1, "active", first, second
        ), alignmentError);
    }
});

test("09 - Case-sensitive membership enforced", () => {
    const first = projection("active", 1);
    const second = projection("active", 2);

    second.records[0].pairId =
        second.records[0].pairId.toLowerCase();

    assert.throws(() => validateContextAlignment(
        1, "active", first, second
    ), alignmentError);
});

test("10 - Identity and accessor restrictions enforced", () => {
    const first = projection("active", 1);

    assert.throws(() => validateContextAlignment(
        1, "active", first, projection("active", 2, 2)
    ), alignmentError);

    assert.throws(() => validateContextAlignment(
        1, "active", first, projection("original", 2)
    ), alignmentError);

    const second = projection("active", 2);
    let getterCalled = false;

    Object.defineProperty(second.records[0], "pairId", {
        get() {
            getterCalled = true;
            return "TEST-active-0";
        }
    });

    assert.throws(() => validateContextAlignment(
        1, "active", first, second
    ), alignmentError);

    assert.equal(getterCalled, false);
});

// GROUP 2: EXPOSURE STORAGE

test("11 - Exposure schema deeply frozen", () => {
    const marker = validateContextExposure(markerRecord(), 1);

    assert.deepEqual(marker, markerRecord());
    assert.ok(Object.isFrozen(marker));
    assert.ok(Object.isFrozen(marker.stage1Lock));
    assert.ok(Object.isFrozen(marker.stage1Lock.worksheets));
    assert.ok(Object.isFrozen(
        marker.stage1Lock.worksheets.original
    ));
});

test("12 - Invalid exposure metadata rejected", () => {
    for (const changes of [
        { version: 2 },
        { reviewerId: 2 },
        { stage: 1 },
        { exposureRecorded: false },
        { recordedAt: "invalid" },
        { unexpected: true }
    ]) {
        assert.throws(() => validateContextExposure({
            ...markerRecord(), ...changes
        }, 1), exposureError);
    }
});

test("13 - Exposure cannot precede finalization", () => {
    const marker = markerRecord();

    marker.recordedAt = "2026-12-12T00:00:00.000Z";

    assert.throws(() =>
        validateContextExposure(marker, 1),
        exposureError
    );
});

test("14 - Full permanent lock binding verified", () => {
    assert.deepEqual(
        verifyExposureBinding(markerRecord(), lockRecord(), 1),
        markerRecord()
    );

    for (const dataset of ["original", "active"]) {
        const lock = lockRecord();

        lock.worksheets[dataset].fingerprint = "c".repeat(64);

        assert.throws(() =>
            verifyExposureBinding(markerRecord(), lock, 1),
            exposureError
        );
    }

    assert.throws(() =>
        verifyExposureBinding(markerRecord(), null, 1),
        exposureError
    );
});

check("15 - Missing exposure does not create reviewer state", async f => {
    assert.equal(await f.exposure.readExposure(), null);
    await missing(f.directory);
});

check("16 - Exposure persisted in canonical format", async f => {
    const marker = await f.exposure.recordExposure(lockRecord());

    assert.equal(
        await readFile(f.markerPath, "utf8"),
        JSON.stringify(marker, null, 2) + "\n"
    );

    assert.deepEqual(await f.exposure.readExposure(), marker);
});

check("17 - Repeated exposure preserves exact bytes", async f => {
    await f.exposure.recordExposure(lockRecord());

    const before = await readFile(f.markerPath);

    await f.exposure.recordExposure(lockRecord());

    assert.deepEqual(await readFile(f.markerPath), before);
});

check("18 - Existing exposure cannot be rebound", async f => {
    await f.exposure.recordExposure(lockRecord());

    const before = await readFile(f.markerPath);
    const changed = lockRecord();

    changed.worksheets.active.fingerprint = "c".repeat(64);

    await assert.rejects(
        f.exposure.recordExposure(changed),
        exposureError
    );

    assert.deepEqual(await readFile(f.markerPath), before);
});

check("19 - Recreated stores preserve isolated exposure", async f => {
    const marker = await f.exposure.recordExposure(lockRecord());

    assert.deepEqual(
        await createContextExposureStore(1, f.root).readExposure(),
        marker
    );

    assert.equal(
        await createContextExposureStore(2, f.root).readExposure(),
        null
    );
});

check("20 - Corrupted and noncanonical markers fail closed", async f => {
    await f.exposure.recordExposure(lockRecord());

    const valid = await readFile(f.markerPath, "utf8");

    for (const bytes of [
        "",
        "{",
        "x".repeat(4097),
        "\uFEFF" + valid,
        valid.replace('"version": 1,', '"version": 1, "version": 1,'),
        Buffer.from([0xff, 0xfe]),
        JSON.stringify(markerRecord(2), null, 2) + "\n"
    ]) {
        await writeFile(f.markerPath, bytes);

        await assert.rejects(
            f.exposure.readExposure(),
            exposureError
        );
    }
});

// GROUP 3: AUTHORIZATION AND EXPOSURE

check("21 - Complete but unfinalized review remains blocked", async f => {
    let called = false;

    await assert.rejects(
        f.authorization.runAuthorized(() => {
            called = true;
        }),
        { code: "STAGE_LOCKED" }
    );

    assert.equal(called, false);
    assert.equal(await f.exposure.readExposure(), null);
});

check("22 - Incomplete review remains blocked", async f => {
    f.data.active[0].answers.naturalLanguageA = "";

    await assert.rejects(
        f.authorization.runAuthorized(() => assert.fail()),
        { code: "STAGE_LOCKED" }
    );

    assert.equal(await f.exposure.readExposure(), null);
});

check("23 - Finalization alone records no exposure", async f => {
    await f.finalize();

    assert.equal(await f.exposure.readExposure(), null);
});

check("24 - Exposure precedes operation under shared session", async f => {
    await f.finalize();

    const result = await f.authorization.runAuthorized(async metadata => {
        const marker = await f.exposure.readExposure();

        assert.ok(marker);
        await access(f.sessionPath);

        assert.deepEqual(metadata.stage1Lock, marker.stage1Lock);
        assert.ok(Object.isFrozen(metadata));

        return "authorized";
    });

    assert.equal(result, "authorized");
    await missing(f.sessionPath);
});

check("25 - Busy reviewer session prevents exposure", async f => {
    await f.finalize();

    await f.session.runExclusive(async () => {
        await assert.rejects(
            f.authorization.runAuthorized(() => assert.fail()),
            { code: "REVIEWER_SESSION_BUSY" }
        );
    });

    assert.equal(await f.exposure.readExposure(), null);
});

check("26 - Exposure write failure prevents operation", async f => {
    await f.finalize();

    const authorization = f.makeAuthorization({
        exposure: {
            reviewer: f.reviewer,
            readExposure: f.exposure.readExposure,
            async recordExposure() {
                throw Object.assign(new Error("private detail"), {
                    code: "CONTEXT_EXPOSURE_WRITE_FAILED"
                });
            }
        }
    });

    let called = false;

    await assert.rejects(
        authorization.runAuthorized(() => {
            called = true;
        }),
        {
            code: "CONTEXT_EXPOSURE_WRITE_FAILED",
            message: "Reviewer authorization unavailable."
        }
    );

    assert.equal(called, false);
});

check("27 - Recreated authorization preserves marker bytes", async f => {
    await f.finalize();
    await f.authorization.runAuthorized(() => true);

    const before = await readFile(f.markerPath);

    await f.makeAuthorization().runAuthorized(() => true);

    assert.deepEqual(await readFile(f.markerPath), before);
});

check("28 - Deleted permanent lock prevents authorization", async f => {
    await f.finalize();
    await f.authorization.runAuthorized(() => true);
    await unlink(f.lockPath);

    await assert.rejects(
        f.authorization.runAuthorized(() => assert.fail()),
        exposureError
    );
});

check("29 - Corrupted marker prevents authorization", async f => {
    await f.finalize();
    await f.authorization.runAuthorized(() => true);

    await writeFile(f.markerPath, "{");

    await assert.rejects(
        f.authorization.runAuthorized(() => assert.fail()),
        exposureError
    );
});

check("30 - Changed finalized answers prevent exposure", async f => {
    await f.finalize();

    f.data.original[0].answers.reviewerNotes = "Changed.";

    await assert.rejects(
        f.authorization.runAuthorized(() => assert.fail()),
        { code: "FINALIZED_WORKSHEET_CHANGED" }
    );

    assert.equal(await f.exposure.readExposure(), null);
});

// GROUP 4: CONTROLLED CONTEXT READING

check("31 - Unfinalized context never invokes loader", async f => {
    await assert.rejects(
        f.context.readContext("original"),
        { code: "STAGE_LOCKED" }
    );

    assert.equal(f.loads(), 0);
});

check("32 - Original context projection accepted", async f => {
    await f.finalize();

    const result = await f.context.readContext("original");

    assert.equal(result.rowCount, 180);
    assert.equal(result.stage, 2);
    assert.equal(result.reviewer.id, 1);
    assert.equal(f.loads(), 1);
});

check("33 - Active context projection accepted", async f => {
    await f.finalize();

    const result = await f.context.readContext("active");

    assert.equal(result.rowCount, 30);
    assert.equal(result.dataset, "active");
});

check("34 - Reviewer 2 context remains isolated", async f => {
    await f.finalize();

    const result = await f.context.readContext("active");

    assert.equal(result.reviewer.id, 2);

    assert.equal(
        await createContextExposureStore(1, f.root).readExposure(),
        null
    );
}, 2);

check("35 - Context row reordering accepted", async f => {
    await f.finalize();

    f.contexts.active.reverse();

    const result = await f.context.readContext("active");

    assert.equal(result.records[0].pairId, "TEST-active-29");
});

check("36 - Unknown context pair rejected", async f => {
    await f.finalize();

    f.contexts.active[0]["Pair ID"] = "UNKNOWN";

    await assert.rejects(f.context.readContext("active"));
});

check("37 - Duplicate and missing context rows rejected", async f => {
    await f.finalize();

    const original = structuredClone(f.contexts.active);

    f.contexts.active[1]["Pair ID"] =
        f.contexts.active[0]["Pair ID"];

    await assert.rejects(f.context.readContext("active"));

    f.contexts.active = original;
    f.contexts.active.pop();

    await assert.rejects(f.context.readContext("active"));
});

check("38 - Stage 1 fingerprint mismatch prevents loader", async f => {
    await f.finalize();

    const context = f.makeContext({
        stage1Reader: {
            reviewer: f.reviewer,
            async readWorksheet(dataset, stage) {
                const result = await f.reader.readWorksheet(dataset, stage);

                return {
                    ...result,
                    fingerprint: "f".repeat(64)
                };
            }
        }
    });

    await assert.rejects(context.readContext("active"));

    assert.equal(f.loads(), 0);
});

check("39 - Incomplete Stage 1 projection prevents loader", async f => {
    await f.finalize();

    const context = f.makeContext({
        stage1Reader: {
            reviewer: f.reviewer,
            async readWorksheet(dataset, stage) {
                const result = await f.reader.readWorksheet(dataset, stage);

                result.records[0].answers.naturalLanguageA = "";

                return result;
            }
        }
    });

    await assert.rejects(context.readContext("active"));

    assert.equal(f.loads(), 0);
});

check("40 - Invalid Stage 2 answers rejected", async f => {
    await f.finalize();

    f.contexts.active[0]["Reviewed Incident Identity"] = "INVALID";

    await assert.rejects(f.context.readContext("active"));

    f.contexts.active[0]["Reviewed Incident Identity"] = "";
    f.contexts.active[0]["Reviewer Notes"] = "=1+1";

    await assert.rejects(f.context.readContext("active"));
});

// GROUP 5: POST-OPERATION INTEGRITY AND RECOVERY

check("41 - Valid blank incomplete and complete answers readable", async f => {
    await f.finalize();

    const blank = await f.context.readContext("active");

    assert.equal(
        blank.records[0].answers.reviewedIncidentIdentity, ""
    );

    f.contexts.active[0]["Reviewed Incident Identity"] = "Duplicate";

    const partial = await f.context.readContext("active");

    assert.equal(partial.records[0].answers.reviewDecision, "");

    f.contexts.active[0]["Review Decision"] = "Accept";

    const completeResult = await f.context.readContext("active");

    assert.equal(
        completeResult.records[0].answers.reviewDecision, "Accept"
    );
});

check("42 - Context projection restricted and frozen", async f => {
    await f.finalize();

    const result = await f.context.readContext("active");

    assert.deepEqual(Object.keys(result).sort(), [
        "dataset", "fingerprint", "records",
        "reviewer", "rowCount", "stage"
    ]);

    assert.deepEqual(Object.keys(result.records[0]).sort(), [
        "answers", "pairId", "syntheticIncidentContext"
    ]);

    assert.ok(Object.isFrozen(result));
    assert.ok(Object.isFrozen(result.records));
    assert.ok(Object.isFrozen(result.records[0]));
    assert.ok(Object.isFrozen(result.records[0].answers));
});

check("43 - Marker exists before context loading", async f => {
    await f.finalize();

    const context = f.makeContext({
        async loadWorksheet(dataset) {
            assert.ok(await f.exposure.readExposure());
            await access(f.sessionPath);

            return f.loadWorksheet(dataset);
        }
    });

    assert.equal(
        (await context.readContext("active")).rowCount, 30
    );
});

check("44 - Post-load Stage 1 mutation blocks result", async f => {
    await f.finalize();

    const context = f.makeContext({
        async loadWorksheet(dataset) {
            const result = await f.loadWorksheet(dataset);

            f.data.active[0].answers.reviewerNotes = "Changed.";

            return result;
        }
    });

    await assert.rejects(
        context.readContext("active"),
        { code: "FINALIZED_WORKSHEET_CHANGED" }
    );
});

check("45 - Post-load marker deletion blocks result", async f => {
    await f.finalize();

    const context = f.makeContext({
        async loadWorksheet(dataset) {
            const result = await f.loadWorksheet(dataset);

            await unlink(f.markerPath);

            return result;
        }
    });

    await assert.rejects(
        context.readContext("active"),
        exposureError
    );
});

check("46 - Post-operation lock deletion blocks result", async f => {
    await f.finalize();

    await assert.rejects(
        f.authorization.runAuthorized(async () => {
            await unlink(f.lockPath);
            return "must not escape";
        }),
        exposureError
    );
});

check("47 - Deleted lock cannot be recreated after exposure", async f => {
    await f.finalize();
    await f.authorization.runAuthorized(() => true);
    await unlink(f.lockPath);

    const recreated = f.makeFinalization();

    await assert.rejects(
        recreated.getStage1Status(),
        exposureError
    );

    await assert.rejects(
        recreated.finalizeStage1(),
        exposureError
    );

    await missing(f.lockPath);
    assert.ok(await f.exposure.readExposure());
});

check("48 - Failed context operation preserves exposure history", async f => {
    await f.finalize();

    const context = f.makeContext({
        async loadWorksheet() {
            throw new Error("private filesystem detail");
        }
    });

    await assert.rejects(
        context.readContext("active"),
        {
            code: "STAGE_AUTHORIZATION_FAILED",
            message: "Stage 2 access denied."
        }
    );

    assert.ok(await f.exposure.readExposure());
    await missing(f.sessionPath);
});

check("49 - Dependency identity and request overrides rejected", async f => {
    assert.throws(() => f.makeAuthorization({
        exposure: createContextExposureStore(2, f.root)
    }));

    assert.throws(() => f.makeAuthorization({
        exposure: undefined
    }));

    assert.throws(() => f.makeContext({
        stage1Reader: undefined
    }));

    assert.throws(() => f.makeContext({
        stage1Reader: {
            ...f.reader,
            reviewer: { id: 2 }
        }
    }));

    await assert.rejects(
        f.context.readContext("../active"),
        { code: "INVALID_CONTEXT_REQUEST" }
    );

    assert.equal(f.loads(), 0);
});

test("50 - Production factories fixed and actual state absent", async () => {
    await missing(REVIEWER_STATE_ROOT);

    for (const id of [1, 2]) {
        assert.equal(createContextReader(id).reviewer.id, id);
        assert.equal(createStageAuthorization(id).reviewer.id, id);

        const status =
            await createStageFinalization(id).getStage1Status();

        assert.equal(status.locked, false);
        assert.equal(status.completedRecords, 0);
        assert.equal(status.stage2AccessEnabled, false);
    }

    assert.throws(() => createContextReader(3));
    assert.throws(() => createContextReader(1, {}));
    assert.throws(() => createStageAuthorization(1, {}));

    await missing(REVIEWER_STATE_ROOT);
});