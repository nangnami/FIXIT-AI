import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
    activeStatusChallengePairs as pairs,
    activeStatusDatasetVersion as version
} from "../tests/fixtures/duplicates/active-status.js";

const root = fileURLToPath(
    new URL("../", import.meta.url)
);

const output = path.join(
    root,
    "docs/ai-development/duplicate-detection/review/active-status"
);

const expectedFingerprint =
    "fd17f381307134b5eef1ad291b5d43e8a4428a5f339bd8f0fc74660cdf574776";

function sha256(value) {
    return createHash("sha256")
        .update(value, "utf8")
        .digest("hex");
}

const fingerprint = sha256(
    JSON.stringify(pairs)
);

assert.equal(
    version,
    "duplicate-active-status-v0.1"
);

assert.equal(
    fingerprint,
    expectedFingerprint
);

assert.equal(pairs.length, 30);

assert.equal(
    new Set(pairs.map(p => p.id)).size,
    30
);

assert.equal(
    new Set(
        pairs.flatMap(p => [
            p.reportA.id,
            p.reportB.id
        ])
    ).size,
    60
);

assert.equal(
    pairs.filter(p => p.expectedDuplicate).length,
    15
);

for (const pair of pairs) {
    assert.equal(pair.labelReviewStatus, "Pending");
    assert.equal(pair.reportA.status, "Pending");
    assert.equal(pair.reportB.status, "In Progress");
}

function orderPairs(reviewer) {
    return [...pairs].sort((a, b) => {
        const first = sha256(
            `${version}:reviewer:${reviewer}:${a.id}`
        );

        const second = sha256(
            `${version}:reviewer:${reviewer}:${b.id}`
        );

        return first.localeCompare(second);
    });
}

const order1 = orderPairs(1);
const order2 = orderPairs(2);

assert.notDeepEqual(
    order1.map(p => p.id),
    order2.map(p => p.id)
);

assert.deepEqual(
    order1.map(p => p.id).sort(),
    order2.map(p => p.id).sort()
);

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

function stage1Row(pair) {
    const row = {
        "Pair ID": pair.id
    };

    for (const side of ["A", "B"]) {
        const report = pair[`report${side}`];

        for (const [label, key] of reportFields) {
            row[`Report ${side} ${label}`] =
                report[key] ?? "";
        }
    }

    for (const field of stage1Answers) {
        row[field] = "";
    }

    return row;
}

function stage2Row(pair) {
    const row = {
        "Pair ID": pair.id,
        "Synthetic Incident Context":
            pair.incidentContext
    };

    for (const field of stage2Answers) {
        row[field] = "";
    }

    return row;
}

function originalRow(pair) {
    return {
        "Pair ID": pair.id,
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
}

function escapeCSV(value) {
    return `"${String(value ?? "")
        .replace(/"/g, '""')}"`;
}

function serializeCSV(headers, rows) {

    assert.equal(
        new Set(headers).size,
        headers.length
    );

    for (const row of rows) {
        assert.deepEqual(
            Object.keys(row),
            headers
        );
    }

    const lines = [
        headers.map(escapeCSV).join(","),

        ...rows.map(row =>
            headers.map(
                header => escapeCSV(row[header])
            ).join(",")
        )
    ];

    return "\uFEFF" +
        lines.join("\r\n") +
        "\r\n";
}

const worksheets = [
    {
        name: "active-status-reviewer-1.csv",
        headers: stage1Headers,
        rows: order1.map(stage1Row),
        answerFields: stage1Answers
    },
    {
        name: "active-status-reviewer-2.csv",
        headers: stage1Headers,
        rows: order2.map(stage1Row),
        answerFields: stage1Answers
    },
    {
        name: "active-status-context-reviewer-1.csv",
        headers: stage2Headers,
        rows: order1.map(stage2Row),
        answerFields: stage2Answers
    },
    {
        name: "active-status-context-reviewer-2.csv",
        headers: stage2Headers,
        rows: order2.map(stage2Row),
        answerFields: stage2Answers
    },
    {
        name: "active-status-original-labels.csv",
        headers: originalHeaders,
        rows: pairs.map(originalRow),
        answerFields: []
    }
];

const files = new Map();

let totalRows = 0;
let totalFields = 0;
let blankAnswerFields = 0;

for (const worksheet of worksheets) {

    assert.equal(worksheet.rows.length, 30);

    assert.equal(
        new Set(
            worksheet.rows.map(
                row => row["Pair ID"]
            )
        ).size,
        30
    );

    for (const row of worksheet.rows) {
        for (const field of worksheet.answerFields) {
            assert.equal(row[field], "");
            blankAnswerFields++;
        }
    }

    totalRows += worksheet.rows.length;

    totalFields +=
        worksheet.rows.length *
        worksheet.headers.length;

    files.set(
        worksheet.name,
        serializeCSV(
            worksheet.headers,
            worksheet.rows
        )
    );
}

assert.equal(stage1Headers.length, 25);
assert.equal(stage2Headers.length, 5);
assert.equal(originalHeaders.length, 9);

assert.equal(totalRows, 150);
assert.equal(totalFields, 2070);
assert.equal(blankAnswerFields, 540);

const manifest = {
    datasetVersion: version,
    algorithm: "SHA-256",
    serialization: "JSON.stringify(pairs)",
    encoding: "UTF-8",
    datasetFingerprint: fingerprint,
    pairCount: 30,
    reportCount: 60,
    proposedDuplicates: 15,
    proposedNonDuplicates: 15,
    source: "synthetic-ai-generated",
    reviewStatus: "Pending",
    humanReviewCompleted: false,
    evaluationAuthorized: false,
    worksheetCount: 5,
    worksheetRows: 150,
    worksheetFields: 2070,
    blankHumanAnswerFields: 540,
    reviewerOrderMethod:
        "Deterministic SHA-256 sorting by reviewer and pair ID",
    reviewerOrdersDifferent: true,
    worksheetSchemas: worksheets.map(
        worksheet => ({
            filename: worksheet.name,
            headers: worksheet.headers,
            mutableFields: worksheet.answerFields,
            rows: worksheet.rows.length,
            initialFileSHA256: sha256(
                files.get(worksheet.name)
            )
        })
    )
};

files.set(
    "active-status-fingerprint.json",
    JSON.stringify(manifest, null, 2) + "\n"
);

const instructions = `
# Active-Status Independent Human Review

Dataset: ${version}

## Reviewers

- Reviewer 1: Naomi D. Trocio
- Reviewer 2: Vhanjosh Anthony A. Gaviola

Both reviewers must assess all 30 pairs independently.

The proposed labels and context worksheets must remain
unopened until their designated review stages.

## Stage 1: Independent evidence review

Open only the worksheet assigned to your reviewer number.

Allowed values:

Observed Relationship:
- Duplicate
- Non-Duplicate
- Unsure

Evidence Sufficiency:
- Sufficient
- Insufficient
- Unsure

Location Consistency:
- Consistent
- Conflict
- Incomplete
- Unsure

Natural Language A and Natural Language B:
- Yes
- No
- Unsure

Assess natural language based on whether the report is
understandable and plausible as a maintenance report.

Do not assume that similar text necessarily describes
the same incident.

Do not assume that different wording necessarily describes
different incidents.

Reviewer Notes are required for any Unsure, Insufficient,
Conflict, Incomplete, or No response.

Complete Stage 1 before opening the context worksheet.

Preserve Stage 1 answers after reading the context.

## Stage 2: Context-assisted review

Open the context worksheet assigned to your reviewer number.

Read the synthetic incident context and compare it with
the corresponding Stage 1 report evidence.

Reviewed Incident Identity:
- Duplicate
- Non-Duplicate
- Unsure

Review Decision:
- Accept
- Revise
- Reject
- Unsure

Accept means the synthetic pair is suitable for its
context-assisted incident identity.

It does not mean agreement with an unseen proposed label.

Reviewer Notes are required for Unsure, Revise, Reject,
or a change from the Stage 1 observed relationship.

## Reconciliation

After both reviewers finish both stages:

1. Compare the independent answers.
2. Calculate observed agreement and Cohen's kappa.
3. Record incomplete and uncertain responses.
4. Investigate disagreements and quality concerns.
5. Compare reviewed identities with the proposed labels.
6. Resolve the separate active-status overlap worksheet.
7. Record final decisions and reasons.

Do not overwrite independent reviewer answers during
reconciliation.

## Cross-dataset overlap

The separate worksheet is:

../active-status-overlap-review.csv

Review AS-OV-001 only after independent within-pair review.

Allowed Reviewed Relationship values:

- Same Incident
- Different Incident
- Uncertain

Allowed Recommended Action values:

- Retain
- Revise
- Exclude
- Needs Clarification

Reviewer Notes are mandatory.

The provisional technical disposition is not a human
review decision.

## File preservation

Do not edit report IDs, report text, locations, categories,
statuses, synthetic contexts, headers, or proposed labels.

Only the designated reviewer answer fields may be edited.

Preserve CSV encoding and all 30 pair IDs.

The initial worksheet hashes identify blank templates.
They will naturally change after legitimate reviewer edits.

The dataset fingerprint and immutable fields must remain
unchanged unless a documented dataset revision is made.

## Limitations

The reviewers are also project developers.

The reports are synthetic and are not representative
evidence of actual campus maintenance incidents.

The fixed target-candidate language orientation is not
independently balanced by status.

Dataset identifiers and filenames reveal dataset membership.

Separate worksheets reduce label exposure but cannot
guarantee reviewer blinding.

## Authorization

Human review completed: False.
Threshold evaluation performed: False.
Evaluation authorized: False.
`.trim() + "\n";

files.set(
    "active-status-reviewer-instructions.md",
    instructions
);

assert.equal(files.size, 7);

if (fs.existsSync(output)) {
    throw new Error(
        "Review directory already exists; refusing overwrite."
    );
}

let createdDirectory = false;

try {

    fs.mkdirSync(output);
    createdDirectory = true;

    for (const [filename, content] of files) {

        const destination = path.join(
            output,
            filename
        );

        fs.writeFileSync(
            destination,
            content,
            {
                encoding: "utf8",
                flag: "wx"
            }
        );

        assert.equal(
            fs.readFileSync(destination, "utf8"),
            content
        );

        console.log(`PASS: ${filename}`);
    }

    assert.equal(
        fs.readdirSync(output).length,
        7
    );

    console.log("\nREVIEW GENERATION SUMMARY");

    console.table({
        DatasetVersion: version,
        DatasetFingerprintVerified: true,
        DatasetPairs: pairs.length,
        ReviewWorksheets: worksheets.length,
        TotalCSVRows: totalRows,
        TotalCSVFields: totalFields,
        BlankHumanAnswerFields: blankAnswerFields,
        ReviewerOrdersDifferent: true,
        OriginalLabelsSeparated: true,
        GeneratedReviewFiles: files.size,
        HumanReviewCompleted: false,
        EvaluationAuthorized: false
    });

    console.log(
        "\nDATASET SHA256:",
        fingerprint
    );

} catch (error) {

    if (createdDirectory) {
        fs.rmSync(output, {
            recursive: true,
            force: true
        });
    }

    throw error;
}
