import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

import {
    activeStatusChallengePairs as pairs,
    activeStatusDatasetVersion as version
} from "../tests/fixtures/duplicates/active-status.js";

const root = fileURLToPath(
    new URL("../", import.meta.url)
);

const directory = path.resolve(
    process.argv[2] ??
    path.join(
        root,
        "docs/ai-development/duplicate-detection/review/active-status"
    )
);

const expectedFingerprint =
    "fd17f381307134b5eef1ad291b5d43e8a4428a5f339bd8f0fc74660cdf574776";

const fingerprint = createHash("sha256")
    .update(JSON.stringify(pairs), "utf8")
    .digest("hex");

assert.equal(
    version,
    "duplicate-active-status-v0.1"
);

assert.equal(
    fingerprint,
    expectedFingerprint,
    "Dataset fingerprint mismatch."
);

assert.equal(pairs.length, 30);

const pairMap = new Map(
    pairs.map(pair => [pair.id, pair])
);

assert.equal(pairMap.size, 30);

function readUTF8(filename) {
    const bytes = fs.readFileSync(filename);

    return new TextDecoder(
        "utf-8",
        { fatal: true }
    ).decode(bytes);
}

function parseCSV(text) {

    text = text.replace(/^\uFEFF/, "");

    const records = [];

    let record = [];
    let field = "";
    let quoted = false;
    let closedQuote = false;
    let started = false;

    function finishField() {
        record.push(field);
        field = "";
        quoted = false;
        closedQuote = false;
        started = false;
    }

    function finishRecord() {
        finishField();
        records.push(record);
        record = [];
    }

    for (let i = 0; i < text.length; i++) {

        const char = text[i];

        if (quoted) {

            if (char === '"') {

                if (text[i + 1] === '"') {
                    field += '"';
                    i++;
                } else {
                    quoted = false;
                    closedQuote = true;
                }

            } else {
                field += char;
            }

            continue;
        }

        if (closedQuote) {

            assert.ok(
                char === "," ||
                char === "\r" ||
                char === "\n",
                "Unexpected character after closing quote."
            );
        }

        if (char === '"') {

            assert.ok(
                !started &&
                !closedQuote &&
                field === "",
                "Unexpected quote in CSV field."
            );

            quoted = true;
            started = true;

        } else if (char === ",") {

            finishField();

        } else if (
            char === "\r" ||
            char === "\n"
        ) {

            if (
                char === "\r" &&
                text[i + 1] === "\n"
            ) {
                i++;
            }

            finishRecord();

        } else {

            field += char;
            started = true;
        }
    }

    assert.equal(
        quoted,
        false,
        "Unclosed quoted CSV field."
    );

    if (
        record.length > 0 ||
        field !== "" ||
        started ||
        closedQuote
    ) {
        finishRecord();
    }

    assert.ok(
        records.length > 0,
        "CSV file is empty."
    );

    const headers = records.shift();

    assert.ok(
        headers.every(
            header => header.trim() !== ""
        ),
        "Blank CSV header."
    );

    assert.equal(
        new Set(
            headers.map(
                header => header.toLowerCase()
            )
        ).size,
        headers.length,
        "Duplicate CSV headers."
    );

    const rows = records.map(
        (values, index) => {

            assert.equal(
                values.length,
                headers.length,
                `Incorrect field count at CSV row ${index + 2}.`
            );

            return Object.fromEntries(
                headers.map(
                    (header, position) => [
                        header,
                        values[position]
                    ]
                )
            );
        }
    );

    return {
        headers,
        rows
    };
}

const reportFields = [
    ["ID", "id"],
    ["Title", "title"],
    ["Description", "description"],
    ["Building", "building"],
    ["Floor", "floor"],
    ["Room", "room"],
    ["Category", "category_name"],
    ["AI Category", "ai_category_name"],
    ["Status", "status"]
];

const stage1Answers = [
    "Observed Relationship",
    "Evidence Sufficiency",
    "Location Consistency",
    "Natural Language A",
    "Natural Language B",
    "Reviewer Notes"
];

const stage2Answers = [
    "Reviewed Incident Identity",
    "Review Decision",
    "Reviewer Notes"
];

const stage1Headers = [
    "Pair ID",
    ...reportFields.map(
        ([label]) => `Report A ${label}`
    ),
    ...reportFields.map(
        ([label]) => `Report B ${label}`
    ),
    ...stage1Answers
];

const stage2Headers = [
    "Pair ID",
    "Synthetic Incident Context",
    ...stage2Answers
];

const originalHeaders = [
    "Pair ID",
    "Dataset",
    "Category",
    "Language Combination",
    "Scenario",
    "Proposed Incident Identity",
    "Expected Handling",
    "Source",
    "Review Status"
];

const specifications = [
    {
        filename: "active-status-reviewer-1.csv",
        type: "stage1",
        headers: stage1Headers,
        mutable: stage1Answers
    },
    {
        filename: "active-status-reviewer-2.csv",
        type: "stage1",
        headers: stage1Headers,
        mutable: stage1Answers
    },
    {
        filename: "active-status-context-reviewer-1.csv",
        type: "stage2",
        headers: stage2Headers,
        mutable: stage2Answers
    },
    {
        filename: "active-status-context-reviewer-2.csv",
        type: "stage2",
        headers: stage2Headers,
        mutable: stage2Answers
    },
    {
        filename: "active-status-original-labels.csv",
        type: "original",
        headers: originalHeaders,
        mutable: []
    }
];

const manifest = JSON.parse(
    readUTF8(
        path.join(
            directory,
            "active-status-fingerprint.json"
        )
    )
);

assert.equal(
    manifest.datasetVersion,
    version
);

assert.equal(
    manifest.datasetFingerprint,
    expectedFingerprint
);

assert.equal(
    manifest.algorithm,
    "SHA-256"
);

assert.equal(
    manifest.serialization,
    "JSON.stringify(pairs)"
);

assert.equal(manifest.encoding, "UTF-8");
assert.equal(manifest.pairCount, 30);
assert.equal(manifest.reportCount, 60);
assert.equal(manifest.proposedDuplicates, 15);
assert.equal(manifest.proposedNonDuplicates, 15);
assert.equal(manifest.source, "synthetic-ai-generated");
assert.equal(manifest.reviewStatus, "Pending");
assert.equal(manifest.worksheetCount, 5);
assert.equal(manifest.worksheetRows, 150);
assert.equal(manifest.worksheetFields, 2070);
assert.equal(manifest.blankHumanAnswerFields, 540);
assert.equal(manifest.humanReviewCompleted, false);
assert.equal(manifest.evaluationAuthorized, false);

assert.ok(
    Array.isArray(manifest.worksheetSchemas)
);

assert.equal(
    manifest.worksheetSchemas.length,
    5
);

let immutableFields = 0;
let mutableFields = 0;
let populatedAnswers = 0;
let totalRows = 0;
let verifiedFiles = 0;

function verifyField(
    row,
    field,
    expected,
    filename
) {

    assert.ok(
        Object.hasOwn(row, field),
        `${filename}: Missing field ${field}.`
    );

    assert.equal(
        row[field],
        String(expected ?? ""),
        `${filename}: Immutable field mismatch: ${row["Pair ID"]} / ${field}`
    );

    immutableFields++;
}

function verifyStage1(row, pair, filename) {

    for (const side of ["A", "B"]) {

        const report = pair[`report${side}`];

        for (const [label, key] of reportFields) {

            verifyField(
                row,
                `Report ${side} ${label}`,
                report[key],
                filename
            );
        }
    }
}

function verifyStage2(row, pair, filename) {

    verifyField(
        row,
        "Synthetic Incident Context",
        pair.incidentContext,
        filename
    );
}

function verifyOriginal(row, pair, filename) {

    const expected = {
        "Dataset": version,
        "Category": pair.category,
        "Language Combination":
            pair.languageCombination,
        "Scenario": pair.scenario,
        "Proposed Incident Identity":
            pair.expectedDuplicate
                ? "Duplicate"
                : "Non-Duplicate",
        "Expected Handling":
            pair.expectedHandling ?? "",
        "Source": pair.source,
        "Review Status": pair.labelReviewStatus
    };

    for (
        const [field, value]
        of Object.entries(expected)
    ) {

        verifyField(
            row,
            field,
            value,
            filename
        );
    }
}

for (const spec of specifications) {

    const schemas = manifest.worksheetSchemas.filter(
        schema => schema.filename === spec.filename
    );

    assert.equal(
        schemas.length,
        1,
        `Missing or duplicate manifest schema: ${spec.filename}`
    );

    const schema = schemas[0];

    assert.deepEqual(
        schema.headers,
        spec.headers
    );

    assert.deepEqual(
        schema.mutableFields,
        spec.mutable
    );

    assert.equal(schema.rows, 30);

    assert.match(
        schema.initialFileSHA256,
        /^[a-f0-9]{64}$/
    );

    const parsed = parseCSV(
        readUTF8(
            path.join(
                directory,
                spec.filename
            )
        )
    );

    assert.deepEqual(
        parsed.headers,
        spec.headers,
        `${spec.filename}: Exact header mismatch.`
    );

    assert.equal(
        parsed.rows.length,
        30,
        `${spec.filename}: Incorrect row count.`
    );

    const seen = new Set();

    for (const row of parsed.rows) {

        const id = row["Pair ID"];

        assert.ok(
            pairMap.has(id),
            `${spec.filename}: Unknown pair ID: ${id}`
        );

        assert.ok(
            !seen.has(id),
            `${spec.filename}: Duplicate pair ID: ${id}`
        );

        seen.add(id);

        const pair = pairMap.get(id);

        verifyField(
            row,
            "Pair ID",
            pair.id,
            spec.filename
        );

        if (spec.type === "stage1") {

            verifyStage1(
                row,
                pair,
                spec.filename
            );

        } else if (spec.type === "stage2") {

            verifyStage2(
                row,
                pair,
                spec.filename
            );

        } else {

            verifyOriginal(
                row,
                pair,
                spec.filename
            );
        }

        for (const field of spec.mutable) {

            assert.ok(
                Object.hasOwn(row, field)
            );

            mutableFields++;

            if (row[field].trim() !== "") {
                populatedAnswers++;
            }
        }

        totalRows++;
    }

    assert.equal(
        seen.size,
        pairMap.size
    );

    verifiedFiles++;

    console.log(`PASS: ${spec.filename}`);
}

assert.equal(verifiedFiles, 5);
assert.equal(totalRows, 150);
assert.equal(immutableFields, 1530);
assert.equal(mutableFields, 540);

assert.equal(
    immutableFields + mutableFields,
    2070
);

console.log("\nACTIVE-STATUS CONTENT VERIFICATION SUMMARY");

console.table({
    DatasetVersion: version,
    DatasetFingerprintVerified: true,
    ManifestSchemaVerified: true,
    DatasetPairs: pairs.length,
    ReviewFilesVerified: verifiedFiles,
    TotalCSVRowsVerified: totalRows,
    ImmutableFieldsVerified: immutableFields,
    MutableAnswerFields: mutableFields,
    PopulatedAnswerFields: populatedAnswers,
    BlankAnswerFields:
        mutableFields - populatedAnswers,
    ExactHeadersVerified: true,
    CaseSensitivePairIDsVerified: true,
    RowReorderingAllowed: true,
    ReviewerAnswerValidityAssessed: false,
    HumanReviewCompletionAssessed: false,
    EvaluationAuthorized: false
});

console.log(
    "\nACTIVE-STATUS REVIEW CONTENT VERIFIED"
);
