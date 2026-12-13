import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

import * as audit from "../../scripts/audit-active-status-dataset.js";

const report = Object.freeze({
    title: "Broken ceiling fan",
    description: "The ceiling fan is not working.",
    building: "Engineering Building",
    floor: "2",
    room: "201",
    category_name: "Electrical",
    status: "Pending"
});

function runNode(args) {
    const result = spawnSync(process.execPath, args, {
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024
    });

    assert.equal(
        result.status,
        0,
        result.stderr || result.stdout
    );

    return result.stdout;
}

// GROUP 1: PUBLIC API AND UNICODE

test("01 - Required audit exports", () => {
    for (const name of [
        "normalizeAuditText",
        "createAuditReportSignature",
        "decodeAuditUTF8",
        "inspectAuditTextField",
        "screenIndependentFields",
        "jaccard",
        "runActiveStatusAudit"
    ]) {
        assert.equal(
            typeof audit[name],
            "function",
            name
        );
    }
});

test("02 - Valid ASCII UTF-8", () => {
    assert.equal(
        audit.decodeAuditUTF8(
            Buffer.from("Maintenance")
        ),
        "Maintenance"
    );
});

test("03 - Valid multilingual UTF-8", () => {
    const value = "Caf\u00E9 \u00F1 \u4E2D\u6587";

    assert.equal(
        audit.decodeAuditUTF8(Buffer.from(value)),
        value
    );
});

test("04 - Invalid UTF-8 sequence", () => {
    assert.throws(() =>
        audit.decodeAuditUTF8(
            Buffer.from([0xC3, 0x28])
        )
    );
});

test("05 - Truncated UTF-8 sequence", () => {
    assert.throws(() =>
        audit.decodeAuditUTF8(
            Buffer.from([0xE2, 0x82])
        )
    );
});

test("06 - Replacement character rejected", () => {
    assert.throws(() =>
        audit.decodeAuditUTF8(
            Buffer.from("\uFFFD")
        )
    );
});

// GROUP 2: TEXT FIELD CLASSIFICATION

const fieldCases = [
    ["07 - Null field", null, "Missing", 0],
    ["08 - Undefined field", undefined, "Missing", 0],
    ["09 - Empty field", "", "Empty", 0],
    ["10 - Whitespace field", "   ", "Empty", 0],
    ["11 - Punctuation only", "...!", "LowInformation", 0],
    ["12 - Single token", "Problem.", "LowInformation", 1],
    ["13 - Repeated token", "Fan fan FAN", "LowInformation", 1],
    ["14 - Two distinct tokens", "Broken fan", "Informative", 2],
    ["15 - Invalid surrogate", "\uD800", "InvalidUnicode", 0],
    ["16 - Replacement character", "\uFFFD", "InvalidUnicode", 0]
];

for (const [
    name,
    value,
    classification,
    uniqueTokens
] of fieldCases) {
    test(name, () => {
        assert.deepEqual(
            audit.inspectAuditTextField(value),
            { classification, uniqueTokens }
        );
    });
}

test("17 - Invalid field type rejected", () => {
    assert.throws(() =>
        audit.inspectAuditTextField(123)
    );
});

// GROUP 3: NORMALIZATION AND REPORT SIGNATURES

test("18 - Normalization is idempotent", () => {
    const text = audit.normalizeAuditText(
        "  BROKEN Fan!!! "
    );

    assert.equal(
        audit.normalizeAuditText(text),
        text
    );
});

test("19 - Normalized text equivalence", () => {
    assert.equal(
        audit.normalizeAuditText("BROKEN FAN!!!"),
        audit.normalizeAuditText("broken fan")
    );
});

test("20 - Field boundaries preserved", () => {
    const a = {
        ...report,
        title: "Broken",
        description: "Ceiling fan"
    };

    const b = {
        ...report,
        title: "Broken ceiling",
        description: "Fan"
    };

    assert.notEqual(
        audit.createAuditReportSignature(a),
        audit.createAuditReportSignature(b)
    );
});

test("21 - Status-independent report signature", () => {
    assert.equal(
        audit.createAuditReportSignature(report),
        audit.createAuditReportSignature({
            ...report,
            status: "In Progress"
        })
    );
});

test("22 - Different room changes signature", () => {
    assert.notEqual(
        audit.createAuditReportSignature(report),
        audit.createAuditReportSignature({
            ...report,
            room: "202"
        })
    );
});

test("23 - Different category changes signature", () => {
    assert.notEqual(
        audit.createAuditReportSignature(report),
        audit.createAuditReportSignature({
            ...report,
            category_name: "Plumbing"
        })
    );
});

// GROUP 4: INDEPENDENT FIELD SCREENING

test("24 - Independent exact field matches", () => {
    const results = audit.screenIndependentFields(
        report,
        report
    );

    assert.equal(results.length, 2);

    for (const result of results) {
        assert.equal(result.Comparable, true);
        assert.equal(result.MatchType, "Exact");
        assert.equal(result.Jaccard, 1);
    }
});

test("25 - Empty titles are not comparable", () => {
    const results = audit.screenIndependentFields(
        { ...report, title: "" },
        { ...report, title: "" }
    );

    const title = results.find(
        result => result.Field === "title"
    );

    assert.equal(title.Comparable, false);
    assert.equal(title.MatchType, "NotComparable");
    assert.equal(title.Jaccard, null);
});

test("26 - One missing title is not comparable", () => {
    const results = audit.screenIndependentFields(
        { ...report, title: "" },
        report
    );

    const title = results.find(
        result => result.Field === "title"
    );

    assert.equal(title.Comparable, false);
    assert.equal(title.Jaccard, null);
});

test("27 - High description overlap", () => {
    const results = audit.screenIndependentFields(
        {
            title: "",
            description: "one two three four five"
        },
        {
            title: "",
            description: "one two three four five six"
        }
    );

    const description = results.find(
        result => result.Field === "description"
    );

    assert.equal(description.Comparable, true);
    assert.equal(description.MatchType, "HighOverlap");

    assert.ok(
        Math.abs(description.Jaccard - 5 / 6) < 1e-10
    );
});

test("28 - Unrelated descriptions", () => {
    const results = audit.screenIndependentFields(
        { title: "", description: "broken fan" },
        { title: "", description: "leaking pipe" }
    );

    const description = results.find(
        result => result.Field === "description"
    );

    assert.equal(description.Comparable, true);
    assert.equal(description.MatchType, "NoMatch");
    assert.equal(description.Jaccard, 0);
});

test("29 - Invalid threshold rejected", () => {
    assert.throws(() =>
        audit.screenIndependentFields(
            report,
            report,
            1.5
        )
    );
});

// GROUP 5: AUDIT INTEGRATION

test("30 - Import does not execute audit", () => {
    const output = runNode([
        "--input-type=module",
        "-e",
        'await import("./scripts/audit-active-status-dataset.js");'
    ]);

    assert.equal(output.trim(), "");
});

test("31 - Complete audit baseline", () => {
    const output = runNode([
        "scripts/audit-active-status-dataset.js"
    ]);

    for (const marker of [
        "STRICT FIXTURE SOURCE UTF-8 AUDIT",
        "PASS: All 840 report text fields classified",
        "PASS: Intentional challenge cases verified",
        "PASS: Exact combined overlap set",
        "PASS: Exact description overlap set",
        "PASS: Zero title overlap findings",
        "PASS: Exact independent-only overlap set",
        "ACTIVE-STATUS EXTENDED INTEGRITY AUDIT COMPLETED"
    ]) {
        assert.ok(output.includes(marker), marker);
    }
});

test("32 - Permanent overlap verifier integration", () => {
    const output = runNode([
        "scripts/verify-duplicate-overlap-content.js"
    ]);

    assert.ok(output.includes(
        "PASS: Complete active overlap set recalculated"
    ));

    assert.ok(output.includes(
        "OVERLAP CONTENT VERIFIED"
    ));
});