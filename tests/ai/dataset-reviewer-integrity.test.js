import test from "node:test";
import assert from "node:assert/strict";

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { relative, sep } from "node:path";

import {
    PROJECT_ROOT
} from "../../tools/dataset-reviewer/lib/config.js";

import {
    parseCSVBytes
} from "../../tools/dataset-reviewer/lib/csv.js";

import {
    listReviewerWorksheets
} from "../../tools/dataset-reviewer/lib/worksheet-registry.js";

import {
    WorksheetIntegrityError,
    fingerprintImmutableRows,
    validateWorksheetIntegrity
} from "../../tools/dataset-reviewer/lib/worksheet-integrity.js";

const baseline =
    "eb538c81dea1d209c7c9b7220760d0bd45298a5a";

const manifest = JSON.parse(
    readFileSync(
        new URL(
            "../../tools/dataset-reviewer/lib/worksheet-fingerprints.json",
            import.meta.url
        ),
        "utf8"
    )
);

const definitions = [
    ...listReviewerWorksheets(1),
    ...listReviewerWorksheets(2)
];

const samples = definitions.map(definition => {
    const path = relative(
        PROJECT_ROOT,
        definition.filePath
    ).split(sep).join("/");

    const bytes = execFileSync(
        "git",
        ["show", `${baseline}:${path}`],
        {
            cwd: PROJECT_ROOT,
            maxBuffer: 16 * 1024 * 1024
        }
    );

    return {
        definition,
        rows: parseCSVBytes(
            bytes,
            definition.headers
        ).rows
    };
});

function copy(rows) {
    return rows.map(row => ({ ...row }));
}

function reject(definition, rows) {
    assert.throws(
        () => validateWorksheetIntegrity(
            definition,
            rows
        ),
        WorksheetIntegrityError
    );
}

function forEachSample(fn) {
    for (const sample of samples) {
        fn(sample.definition, sample.rows);
    }
}

// GROUP 1: TRUSTED BASELINE AND MANIFEST (5)

test("01 - Manifest schema version is correct", () => {
    assert.equal(manifest.version, 1);
});

test("02 - Manifest is anchored to the trusted commit", () => {
    assert.equal(manifest.baseline, baseline);
});

test("03 - Manifest contains exactly eight worksheet keys", () => {
    assert.deepEqual(
        Object.keys(manifest.worksheets).sort(),
        definitions.map(x => x.key).sort()
    );
});

test("04 - Manifest entries contain valid row counts and hashes", () => {
    for (const definition of definitions) {
        const entry =
            manifest.worksheets[definition.key];

        assert.equal(
            entry.rows,
            definition.expectedRows
        );

        assert.match(
            entry.sha256,
            /^[a-f0-9]{64}$/
        );
    }
});

test("05 - Every fingerprint matches the committed baseline", () => {
    forEachSample((definition, rows) => {
        assert.equal(
            fingerprintImmutableRows(
                definition,
                rows
            ),
            manifest.worksheets[
                definition.key
            ].sha256
        );
    });
});

// GROUP 2: VALID WORKSHEET CONTENT (8)

for (const [index, sample] of samples.entries()) {
    test(
        `${String(index + 6).padStart(2, "0")} - ` +
        `Trusted worksheet accepted: ${sample.definition.key}`,
        () => {
            const result =
                validateWorksheetIntegrity(
                    sample.definition,
                    sample.rows
                );

            assert.equal(result.valid, true);

            assert.equal(
                result.rows,
                sample.definition.expectedRows
            );

            assert.equal(
                result.immutableFields,
                sample.rows.length *
                sample.definition.immutableFields.length
            );
        }
    );
}

// GROUP 3: MUTABLE ANSWER INDEPENDENCE (4)

test("14 - Stage 1 answer changes preserve integrity", () => {
    forEachSample((definition, rows) => {
        if (definition.stage !== 1) return;

        const changed = copy(rows);

        for (const field of definition.answerFields) {
            changed[0][field] = "Synthetic test";
        }

        assert.equal(
            validateWorksheetIntegrity(
                definition,
                changed
            ).valid,
            true
        );
    });
});

test("15 - Stage 2 answer changes preserve integrity", () => {
    forEachSample((definition, rows) => {
        if (definition.stage !== 2) return;

        const changed = copy(rows);

        for (const field of definition.answerFields) {
            changed[0][field] = "Synthetic test";
        }

        assert.equal(
            validateWorksheetIntegrity(
                definition,
                changed
            ).valid,
            true
        );
    });
});

test("16 - Multiline and Unicode notes preserve integrity", () => {
    forEachSample((definition, rows) => {
        const changed = copy(rows);

        changed[0]["Reviewer Notes"] =
            "Test note, \"quoted\"\nUnicode: \u00E9 \u00F1";

        assert.equal(
            fingerprintImmutableRows(
                definition,
                changed
            ),
            fingerprintImmutableRows(
                definition,
                rows
            )
        );
    });
});

test("17 - Changing every answer cell preserves integrity", () => {
    forEachSample((definition, rows) => {
        const changed = copy(rows);

        for (const row of changed) {
            for (const field of definition.answerFields) {
                row[field] = "Temporary test";
            }
        }

        assert.equal(
            validateWorksheetIntegrity(
                definition,
                changed
            ).valid,
            true
        );
    });
});

// GROUP 4: IMMUTABLE FIELD PROTECTION (8)

for (const [index, sample] of samples.entries()) {
    test(
        `${String(index + 18).padStart(2, "0")} - ` +
        `Every immutable column protected: ${sample.definition.key}`,
        () => {
            const { definition, rows } = sample;

            for (const field of definition.immutableFields) {
                for (const rowIndex of [
                    0,
                    Math.floor(rows.length / 2),
                    rows.length - 1
                ]) {
                    const changed = copy(rows);

                    changed[rowIndex][field] +=
                        " synthetic alteration";

                    reject(definition, changed);
                }
            }
        }
    );
}

// GROUP 5: STRUCTURAL AND ASSIGNMENT INTEGRITY (10)

test("26 - Deleted rows rejected", () => {
    forEachSample((definition, rows) => {
        reject(definition, rows.slice(1));
    });
});

test("27 - Added rows rejected", () => {
    forEachSample((definition, rows) => {
        reject(definition, [...rows, rows[0]]);
    });
});

test("28 - Repeated pair IDs rejected", () => {
    forEachSample((definition, rows) => {
        const changed = copy(rows);

        changed[1]["Pair ID"] =
            changed[0]["Pair ID"];

        reject(definition, changed);
    });
});

test("29 - Blank and whitespace-only IDs rejected", () => {
    forEachSample((definition, rows) => {
        for (const value of ["", " ", "\t"]) {
            const changed = copy(rows);
            changed[0]["Pair ID"] = value;

            reject(definition, changed);
        }
    });
});

test("30 - Case-altered pair IDs rejected", () => {
    forEachSample((definition, rows) => {
        const changed = copy(rows);

        changed[0]["Pair ID"] =
            changed[0]["Pair ID"].toLowerCase();

        assert.notEqual(
            changed[0]["Pair ID"],
            rows[0]["Pair ID"]
        );

        reject(definition, changed);
    });
});

test("31 - Reordered worksheet rows rejected", () => {
    forEachSample((definition, rows) => {
        const changed = copy(rows);

        [changed[0], changed[1]] =
            [changed[1], changed[0]];

        reject(definition, changed);

        reject(
            definition,
            copy(rows).reverse()
        );
    });
});

test("32 - Cross-reviewer substitutions rejected", () => {
    forEachSample((definition, rows) => {
        const other = definitions.find(item =>
            item.reviewerId !== definition.reviewerId &&
            item.dataset === definition.dataset &&
            item.stage === definition.stage
        );

        reject(other, rows);
    });
});

test("33 - Cross-dataset substitutions rejected", () => {
    forEachSample((definition, rows) => {
        const other = definitions.find(item =>
            item.reviewerId === definition.reviewerId &&
            item.dataset !== definition.dataset &&
            item.stage === definition.stage
        );

        reject(other, rows);
    });
});

test("34 - Cross-stage substitutions rejected", () => {
    forEachSample((definition, rows) => {
        const other = definitions.find(item =>
            item.reviewerId === definition.reviewerId &&
            item.dataset === definition.dataset &&
            item.stage !== definition.stage
        );

        reject(other, rows);
    });
});

test("35 - Unexpected and missing fields rejected", () => {
    forEachSample((definition, rows) => {
        const extra = copy(rows);
        extra[0]["Unexpected Field"] = "test";

        reject(definition, extra);

        for (const field of definition.headers) {
            const missing = copy(rows);
            delete missing[0][field];

            reject(definition, missing);
        }
    });
});

// GROUP 6: VALIDATION RESULT SAFETY (5)

test("36 - Non-string field values rejected", () => {
    forEachSample((definition, rows) => {
        for (const value of [
            null, undefined, 123, true, {}, []
        ]) {
            const changed = copy(rows);

            changed[0][definition.answerFields[0]] =
                value;

            reject(definition, changed);
        }
    });
});

test("37 - Invalid row objects rejected", () => {
    forEachSample((definition, rows) => {
        for (const value of [
            null, [], "test", 123
        ]) {
            const changed = copy(rows);
            changed[0] = value;

            reject(definition, changed);
        }
    });
});

test("38 - Invalid row collections rejected", () => {
    const definition = definitions[0];

    for (const value of [
        null, undefined, {}, "", 123
    ]) {
        reject(definition, value);
    }
});

test("39 - Validation result contains only safe metadata", () => {
    forEachSample((definition, rows) => {
        const result = validateWorksheetIntegrity(
            definition,
            rows
        );

        assert.deepEqual(
            Object.keys(result).sort(),
            ["immutableFields", "rows", "valid"]
        );

        assert.ok(Object.isFrozen(result));
    });
});

test("40 - Validation does not mutate supplied rows", () => {
    forEachSample((definition, rows) => {
        const before = JSON.stringify(rows);

        const frozen = Object.freeze(
            rows.map(row =>
                Object.freeze({ ...row })
            )
        );

        assert.equal(
            validateWorksheetIntegrity(
                definition,
                frozen
            ).valid,
            true
        );

        assert.ok(
            JSON.stringify(frozen) === before,
            "Input worksheet content changed."
        );
    });
});