import test from "node:test";
import assert from "node:assert/strict";

import {
    mkdtemp,
    mkdir,
    writeFile,
    readFile,
    link,
    symlink,
    realpath,
    rm
} from "node:fs/promises";

import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";

import {
    getWorksheetDefinition,
    listReviewerWorksheets
} from "../../tools/dataset-reviewer/lib/worksheet-registry.js";

import {
    parseReviewerArguments,
    createReviewerAccess,
    verifyContainedRegularFile
} from "../../tools/dataset-reviewer/lib/reviewer-access.js";

import {
    createWorksheetReader,
    WorksheetReadError
} from "../../tools/dataset-reviewer/lib/worksheet-reader.js";

import {
    parseCSVBytes
} from "../../tools/dataset-reviewer/lib/csv.js";

import {
    fingerprintBytes
} from "../../tools/dataset-reviewer/lib/persistence.js";

const definitions = [
    ...listReviewerWorksheets(1),
    ...listReviewerWorksheets(2)
];

const sessions = [
    createWorksheetReader(1),
    createWorksheetReader(2)
];

const datasets = ["original", "active"];

async function temporaryWorkspace(fn) {
    const base = await mkdtemp(
        join(tmpdir(), "fixit-reviewer-access-")
    );

    try {
        const canonical = await realpath(base);
        const root = join(canonical, "root");
        const outside = join(canonical, "outside");

        await mkdir(root);
        await mkdir(outside);

        const file = join(root, "worksheet.csv");

        await writeFile(file, "Synthetic test");

        await fn({
            base: canonical,
            root,
            outside,
            file
        });

    } finally {
        await rm(base, {
            recursive: true,
            force: true
        });
    }
}

async function eachStage1(fn) {
    for (const session of sessions) {
        for (const dataset of datasets) {
            const result =
                await session.readWorksheet(
                    dataset,
                    1
                );

            await fn(session, dataset, result);
        }
    }
}

// GROUP 1: WORKSHEET REGISTRY (8)

test("01 - Exactly eight worksheet definitions", () => {
    assert.equal(definitions.length, 8);
});

test("02 - Registry keys and paths are unique", () => {
    assert.equal(
        new Set(definitions.map(x => x.key)).size,
        8
    );

    assert.equal(
        new Set(definitions.map(x => x.filePath)).size,
        8
    );
});

test("03 - Each reviewer has 210 records per stage", () => {
    for (const reviewerId of [1, 2]) {
        const assignments =
            listReviewerWorksheets(reviewerId);

        assert.equal(assignments.length, 4);

        for (const stage of [1, 2]) {
            assert.equal(
                assignments
                    .filter(x => x.stage === stage)
                    .reduce(
                        (sum, x) => sum + x.expectedRows,
                        0
                    ),
                210
            );
        }
    }
});

test("04 - Exact registered schema sizes", () => {
    for (const definition of definitions) {
        assert.equal(
            definition.headers.length,
            definition.stage === 1 ? 25 : 5
        );

        assert.equal(
            definition.immutableFields.length,
            definition.stage === 1 ? 19 : 2
        );

        assert.equal(
            definition.answerFields.length,
            definition.stage === 1 ? 6 : 3
        );
    }
});

test("05 - Immutable and answer fields are disjoint", () => {
    for (const definition of definitions) {
        for (const field of definition.answerFields) {
            assert.ok(
                !definition.immutableFields.includes(
                    field
                )
            );
        }

        assert.deepEqual(
            [
                ...definition.immutableFields,
                ...definition.answerFields
            ].sort(),
            [...definition.headers].sort()
        );
    }
});

test("06 - Registry definitions are immutable", () => {
    for (const definition of definitions) {
        assert.ok(Object.isFrozen(definition));
        assert.ok(Object.isFrozen(definition.headers));

        assert.ok(
            Object.isFrozen(definition.immutableFields)
        );

        assert.ok(
            Object.isFrozen(definition.answerFields)
        );
    }
});

test("07 - Invalid registry requests rejected", () => {
    for (const reviewer of [
        0, 3, "1", null, undefined
    ]) {
        assert.throws(() =>
            getWorksheetDefinition(
                reviewer,
                "original",
                1
            )
        );
    }

    for (const dataset of [
        "../", "__proto__", "constructor", "overlap"
    ]) {
        assert.throws(() =>
            getWorksheetDefinition(1, dataset, 1)
        );
    }

    for (const stage of [0, 3, "1", null]) {
        assert.throws(() =>
            getWorksheetDefinition(
                1,
                "original",
                stage
            )
        );
    }
});

test("08 - Stage 1 excludes context and proposed labels", () => {
    const forbidden = [
        "Synthetic Incident Context",
        "Proposed Incident Identity",
        "Expected Handling",
        "Reviewed Incident Identity",
        "Review Decision"
    ];

    for (const definition of definitions) {
        if (definition.stage !== 1) continue;

        for (const field of forbidden) {
            assert.ok(
                !definition.headers.includes(field)
            );
        }
    }
});

// GROUP 2: REVIEWER IDENTITY AND ACCESS (8)

test("09 - Reviewer 1 startup argument accepted", () => {
    assert.equal(
        parseReviewerArguments(["--reviewer=1"]),
        1
    );
});

test("10 - Reviewer 2 startup argument accepted", () => {
    assert.equal(
        parseReviewerArguments(["--reviewer=2"]),
        2
    );
});

test("11 - Missing startup argument rejected", () => {
    assert.throws(() =>
        parseReviewerArguments([])
    );
});

test("12 - Invalid startup arguments rejected", () => {
    for (const argument of [
        "--reviewer=0",
        "--reviewer=3",
        "--reviewer=01",
        "--reviewer=1 ",
        "--reviewer",
        "1"
    ]) {
        assert.throws(() =>
            parseReviewerArguments([argument])
        );
    }
});

test("13 - Multiple startup arguments rejected", () => {
    assert.throws(() =>
        parseReviewerArguments([
            "--reviewer=1",
            "--reviewer=2"
        ])
    );
});

test("14 - Reviewer identities are fixed and immutable", () => {
    for (const id of [1, 2]) {
        const access = createReviewerAccess(id);

        assert.equal(access.reviewer.id, id);
        assert.ok(Object.isFrozen(access));
        assert.ok(Object.isFrozen(access.reviewer));

        assert.throws(() => {
            access.reviewer.id = id === 1 ? 2 : 1;
        });
    }
});

test("15 - Reviewer resolves only own assignments", async () => {
    for (const id of [1, 2]) {
        const access = createReviewerAccess(id);

        for (const dataset of datasets) {
            for (const stage of [1, 2]) {
                const definition =
                    await access.resolveVerifiedWorksheet(
                        dataset,
                        stage
                    );

                assert.equal(
                    definition.reviewerId,
                    id
                );

                assert.ok(
                    basename(definition.filePath)
                        .endsWith(`-${id}.csv`)
                );
            }
        }
    }
});

test("16 - Reviewer override arguments rejected", async () => {
    const access = createReviewerAccess(1);

    assert.throws(() =>
        access.resolveWorksheet("original", 1, 2)
    );

    await assert.rejects(async () =>
        access.resolveVerifiedWorksheet(
            "original",
            1,
            2
        )
    );
});

// GROUP 3: FILESYSTEM CONTAINMENT (8)

test("17 - Contained regular file accepted", async () => {
    await temporaryWorkspace(async ({ root, file }) => {
        assert.equal(
            await verifyContainedRegularFile(
                root,
                file
            ),
            await realpath(file)
        );
    });
});

test("18 - Outside-root file rejected", async () => {
    await temporaryWorkspace(async ({ root, outside }) => {
        const file = join(outside, "outside.csv");

        await writeFile(file, "Test");

        await assert.rejects(async () =>
            verifyContainedRegularFile(root, file)
        );
    });
});

test("19 - Parent traversal rejected", async () => {
    await temporaryWorkspace(async ({ root, outside }) => {
        await writeFile(
            join(outside, "outside.csv"),
            "Test"
        );

        await assert.rejects(async () =>
            verifyContainedRegularFile(
                root,
                root + "/../outside/outside.csv"
            )
        );
    });
});

test("20 - Directory destination rejected", async () => {
    await temporaryWorkspace(async ({ root }) => {
        await assert.rejects(async () =>
            verifyContainedRegularFile(root, root)
        );
    });
});

test("21 - Missing destination rejected", async () => {
    await temporaryWorkspace(async ({ root }) => {
        await assert.rejects(async () =>
            verifyContainedRegularFile(
                root,
                join(root, "missing.csv")
            )
        );
    });
});

test("22 - Hard-linked destination rejected", async () => {
    await temporaryWorkspace(async ({ root, file }) => {
        const alias = join(root, "alias.csv");

        await link(file, alias);

        await assert.rejects(async () =>
            verifyContainedRegularFile(root, alias)
        );

        await assert.rejects(async () =>
            verifyContainedRegularFile(root, file)
        );
    });
});

test("23 - Redirected child directory rejected", async () => {
    await temporaryWorkspace(async ({ root, outside }) => {
        const redirect = join(root, "redirect");

        await writeFile(
            join(outside, "test.csv"),
            "Test"
        );

        await symlink(
            outside,
            redirect,
            process.platform === "win32"
                ? "junction"
                : "dir"
        );

        await assert.rejects(async () =>
            verifyContainedRegularFile(
                root,
                join(redirect, "test.csv")
            )
        );
    });
});

test("24 - Redirected root rejected", async () => {
    await temporaryWorkspace(async ({ base, root }) => {
        const redirect = join(base, "redirect");

        await symlink(
            root,
            redirect,
            process.platform === "win32"
                ? "junction"
                : "dir"
        );

        await assert.rejects(async () =>
            verifyContainedRegularFile(
                redirect,
                join(redirect, "worksheet.csv")
            )
        );
    });
});

// GROUP 4: SAFE WORKSHEET READING (8)

test("25 - All four Stage 1 worksheets readable", async () => {
    let count = 0;

    await eachStage1(async (session, dataset, result) => {
        assert.equal(
            result.reviewer.id,
            session.reviewer.id
        );

        assert.equal(result.dataset, dataset);
        assert.equal(result.stage, 1);

        count++;
    });

    assert.equal(count, 4);
});

test("26 - Exactly 420 Stage 1 records returned", async () => {
    let count = 0;

    await eachStage1(async (session, dataset, result) => {
        assert.equal(
            result.rowCount,
            dataset === "original" ? 180 : 30
        );

        assert.equal(
            result.records.length,
            result.rowCount
        );

        count += result.rowCount;
    });

    assert.equal(count, 420);
});

test("27 - Snapshot fingerprints match source bytes", async () => {
    await eachStage1(async (session, dataset, result) => {
        const definition = getWorksheetDefinition(
            session.reviewer.id,
            dataset,
            1
        );

        assert.equal(
            result.fingerprint,
            fingerprintBytes(
                await readFile(definition.filePath)
            )
        );
    });
});

test("28 - Stage 2 always remains locked", async () => {
    for (const session of sessions) {
        for (const dataset of datasets) {
            await assert.rejects(
                () => session.readWorksheet(
                    dataset,
                    2
                ),
                {
                    name: "WorksheetReadError",
                    code: "STAGE_LOCKED"
                }
            );
        }
    }
});

test("29 - Invalid dataset requests rejected", async () => {
    for (const session of sessions) {
        for (const dataset of [
            "../",
            "original-labels",
            "overlap",
            "__proto__",
            "constructor",
            "duplicate-reviewer-2.csv",
            null
        ]) {
            await assert.rejects(
                () => session.readWorksheet(
                    dataset,
                    1
                ),
                {
                    code: "INVALID_WORKSHEET_REQUEST"
                }
            );
        }
    }
});

test("30 - Invalid stage requests rejected", async () => {
    for (const stage of [
        0, 3, "1", "2", null, undefined
    ]) {
        await assert.rejects(
            () => sessions[0].readWorksheet(
                "original",
                stage
            ),
            {
                code: "INVALID_WORKSHEET_REQUEST"
            }
        );
    }
});

test("31 - Additional reader arguments rejected", async () => {
    await assert.rejects(
        () => sessions[0].readWorksheet(
            "original",
            1,
            2
        ),
        {
            code: "INVALID_WORKSHEET_REQUEST"
        }
    );
});

test("32 - Assignment metadata exposes only safe fields", () => {
    for (const session of sessions) {
        const assignments =
            session.listAssignments();

        assert.equal(assignments.length, 4);

        for (const item of assignments) {
            assert.deepEqual(
                Object.keys(item).sort(),
                [
                    "dataset",
                    "expectedRows",
                    "readable",
                    "stage"
                ]
            );

            assert.equal(
                item.readable,
                item.stage === 1
            );
        }
    }
});

// GROUP 5: DATA PROJECTION AND ISOLATION (8)

test("33 - Exact worksheet response fields", async () => {
    await eachStage1(async (session, dataset, result) => {
        assert.deepEqual(
            Object.keys(result).sort(),
            [
                "dataset",
                "fingerprint",
                "records",
                "reviewer",
                "rowCount",
                "stage"
            ]
        );
    });
});

test("34 - Exact projected record and report fields", async () => {
    await eachStage1(async (session, dataset, result) => {
        for (const row of result.records) {
            assert.deepEqual(
                Object.keys(row).sort(),
                [
                    "answers",
                    "pairId",
                    "reportA",
                    "reportB"
                ]
            );

            for (const report of [
                row.reportA,
                row.reportB
            ]) {
                assert.deepEqual(
                    Object.keys(report).sort(),
                    [
                        "aiCategory",
                        "building",
                        "category",
                        "description",
                        "floor",
                        "id",
                        "room",
                        "status",
                        "title"
                    ]
                );
            }
        }
    });
});

test("35 - Projected answers match own worksheet", async () => {
    const fields = {
        observedRelationship:
            "Observed Relationship",
        evidenceSufficiency:
            "Evidence Sufficiency",
        locationConsistency:
            "Location Consistency",
        naturalLanguageA:
            "Natural Language A",
        naturalLanguageB:
            "Natural Language B",
        reviewerNotes:
            "Reviewer Notes"
    };

    await eachStage1(async (session, dataset, result) => {
        const definition = getWorksheetDefinition(
            session.reviewer.id,
            dataset,
            1
        );

        const { rows } = parseCSVBytes(
            await readFile(definition.filePath),
            definition.headers
        );

        for (let i = 0; i < rows.length; i++) {
            assert.deepEqual(
                Object.keys(
                    result.records[i].answers
                ).sort(),
                Object.keys(fields).sort()
            );

            for (const [key, column] of
                Object.entries(fields)) {

                assert.ok(
                    result.records[i].answers[key] ===
                    rows[i][column],
                    "Projected answer mismatch."
                );
            }
        }
    });
});

test("36 - Reviewer-specific pair ordering preserved", async () => {
    for (const dataset of datasets) {
        const first =
            await sessions[0].readWorksheet(
                dataset,
                1
            );

        const second =
            await sessions[1].readWorksheet(
                dataset,
                1
            );

        const a = first.records.map(x => x.pairId);
        const b = second.records.map(x => x.pairId);

        assert.notDeepEqual(a, b);

        assert.deepEqual(
            [...a].sort(),
            [...b].sort()
        );
    }
});

test("37 - Projected responses are deeply immutable", async () => {
    await eachStage1(async (session, dataset, result) => {
        assert.ok(Object.isFrozen(result));
        assert.ok(Object.isFrozen(result.reviewer));
        assert.ok(Object.isFrozen(result.records));

        for (const row of result.records) {
            assert.ok(Object.isFrozen(row));
            assert.ok(Object.isFrozen(row.reportA));
            assert.ok(Object.isFrozen(row.reportB));
            assert.ok(Object.isFrozen(row.answers));
        }
    });
});

test("38 - Forbidden internal fields are not exposed", async () => {
    const forbidden = new Set([
        "filePath",
        "filename",
        "headers",
        "immutableFields",
        "answerFields",
        "bytes",
        "incidentContext",
        "expectedDuplicate",
        "expectedHandling",
        "originalLabels",
        "Synthetic Incident Context",
        "Proposed Incident Identity",
        "Review Decision"
    ]);

    function inspect(value) {
        if (
            value === null ||
            typeof value !== "object"
        ) return;

        for (const [key, child] of
            Object.entries(value)) {

            assert.ok(!forbidden.has(key));
            inspect(child);
        }
    }

    await eachStage1(async (session, dataset, result) => {
        inspect(result);
    });
});

test("39 - Reader exposes no write operations", () => {
    for (const session of sessions) {
        assert.deepEqual(
            Object.keys(session).sort(),
            [
                "listAssignments",
                "readWorksheet",
                "reviewer"
            ]
        );
    }
});

test("40 - Invalid request errors do not disclose paths", async () => {
    await assert.rejects(
        () => sessions[0].readWorksheet(
            "../../private.csv",
            1
        ),
        error =>
            error instanceof WorksheetReadError &&
            error.code === "INVALID_WORKSHEET_REQUEST" &&
            error.message === "Invalid worksheet dataset."
    );
});