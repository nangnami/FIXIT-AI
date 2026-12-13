import test from "node:test";
import assert from "node:assert/strict";

import {
    decodeCSVUTF8,
    validateCSVHeaders,
    parseCSV,
    parseCSVBytes,
    serializeCSV,
    serializeCSVBytes
} from "../../tools/dataset-reviewer/lib/csv.js";

const headers = ["ID", "Description", "Notes"];

// GROUP 1: MODULE EXPORTS

test("01 - Required CSV exports are available", () => {
    for (const fn of [
        decodeCSVUTF8,
        validateCSVHeaders,
        parseCSV,
        parseCSVBytes,
        serializeCSV,
        serializeCSVBytes
    ]) {
        assert.equal(typeof fn, "function");
    }
});

// GROUP 2: UTF-8 AND UNICODE

test("02 - Valid ASCII bytes decode correctly", () => {
    assert.equal(
        decodeCSVUTF8(Buffer.from("ID,Notes")),
        "ID,Notes"
    );
});

test("03 - Multilingual UTF-8 bytes are preserved", () => {
    const text = "Dili moandar \u2014 caf\u00E9 \u6C34";

    assert.equal(
        decodeCSVUTF8(Buffer.from(text, "utf8")),
        text
    );
});

test("04 - UTF-8 BOM is handled during parsing", () => {
    const bytes = Buffer.from(
        "\uFEFFID,Notes\r\n001,Example\r\n",
        "utf8"
    );

    assert.deepEqual(
        parseCSVBytes(bytes).rows,
        [{ ID: "001", Notes: "Example" }]
    );
});

test("05 - Invalid UTF-8 sequence is rejected", () => {
    assert.throws(() =>
        decodeCSVUTF8(
            Uint8Array.from([0xC3, 0x28])
        )
    );
});

test("06 - Truncated UTF-8 sequence is rejected", () => {
    assert.throws(() =>
        decodeCSVUTF8(
            Uint8Array.from([0xE2, 0x82])
        )
    );
});

test("07 - Replacement characters are rejected", () => {
    assert.throws(
        () => parseCSV("ID,Notes\n1,\uFFFD"),
        /replacement character/
    );
});

test("08 - Unpaired Unicode surrogates are rejected", () => {
    assert.throws(
        () => parseCSV("ID,Notes\n1,\uD800"),
        /invalid Unicode/
    );
});

test("09 - Null characters are rejected", () => {
    assert.throws(
        () => parseCSV("ID,Notes\n1,\u0000"),
        /null character/
    );
});

// GROUP 3: HEADER VALIDATION

test("10 - Exact expected headers are accepted", () => {
    assert.equal(
        validateCSVHeaders(headers, headers),
        true
    );
});

test("11 - Blank headers are rejected", () => {
    assert.throws(
        () => validateCSVHeaders(["ID", ""]),
        /Blank CSV header/
    );
});

test("12 - Whitespace-only headers are rejected", () => {
    assert.throws(
        () => validateCSVHeaders(["ID", "   "]),
        /Blank CSV header/
    );
});

test("13 - Case-insensitive duplicate headers are rejected", () => {
    assert.throws(
        () => validateCSVHeaders(["ID", "id"]),
        /Duplicate CSV header/
    );
});

test("14 - Whitespace-equivalent duplicates are rejected", () => {
    assert.throws(
        () => validateCSVHeaders(["ID", " ID "]),
        /Duplicate CSV header/
    );
});

test("15 - Incorrect header order is rejected", () => {
    assert.throws(
        () => validateCSVHeaders(
            ["Notes", "ID", "Description"],
            headers
        ),
        /Exact CSV header mismatch/
    );
});

// GROUP 4: CSV PARSING

test("16 - Standard CRLF records are parsed", () => {
    assert.deepEqual(
        parseCSV("ID,Notes\r\n001,Example\r\n"),
        {
            headers: ["ID", "Notes"],
            rows: [{ ID: "001", Notes: "Example" }]
        }
    );
});

test("17 - LF record separators are supported", () => {
    assert.deepEqual(
        parseCSV("ID,Notes\n001,Example\n").rows,
        [{ ID: "001", Notes: "Example" }]
    );
});

test("18 - CR record separators are supported", () => {
    assert.deepEqual(
        parseCSV("ID,Notes\r001,Example\r").rows,
        [{ ID: "001", Notes: "Example" }]
    );
});

test("19 - Quoted commas are preserved", () => {
    assert.deepEqual(
        parseCSV('ID,Notes\n001,"Fan, near door"').rows,
        [{ ID: "001", Notes: "Fan, near door" }]
    );
});

test("20 - Escaped double quotes are preserved", () => {
    assert.deepEqual(
        parseCSV('ID,Notes\n001,"The ""left"" fan"').rows,
        [{ ID: "001", Notes: 'The "left" fan' }]
    );
});

test("21 - Multiline quoted fields are preserved", () => {
    assert.deepEqual(
        parseCSV('ID,Notes\n001,"Line 1\r\nLine 2"').rows,
        [{ ID: "001", Notes: "Line 1\r\nLine 2" }]
    );
});

test("22 - Empty trailing fields are preserved", () => {
    assert.deepEqual(
        parseCSV("ID,Notes\n001,\n").rows,
        [{ ID: "001", Notes: "" }]
    );
});

test("23 - Terminal newline is optional", () => {
    assert.deepEqual(
        parseCSV("ID,Notes\n001,Example").rows,
        [{ ID: "001", Notes: "Example" }]
    );
});

test("24 - Missing columns are rejected", () => {
    assert.throws(
        () => parseCSV("ID,Notes\n001\n"),
        /Incorrect field count/
    );
});

test("25 - Extra columns are rejected", () => {
    assert.throws(
        () => parseCSV("ID,Notes\n001,A,B\n"),
        /Incorrect field count/
    );
});

test("26 - Unclosed quoted fields are rejected", () => {
    assert.throws(
        () => parseCSV('ID,Notes\n001,"unfinished'),
        /Unclosed quoted CSV field/
    );
});

test("27 - Illegal quote placement is rejected", () => {
    assert.throws(
        () => parseCSV('ID,Notes\n001,ab"cd'),
        /Unexpected quote/
    );

    assert.throws(
        () => parseCSV('ID,Notes\n001,"ab"x'),
        /Unexpected character after closing quote/
    );
});

// GROUP 5: CSV SERIALIZATION

test("28 - Serialized output contains a UTF-8 BOM", () => {
    const bytes = serializeCSVBytes(["ID"], [
        { ID: "001" }
    ]);

    assert.deepEqual(
        [...bytes.subarray(0, 3)],
        [0xEF, 0xBB, 0xBF]
    );
});

test("29 - Serialized records use CRLF", () => {
    assert.equal(
        serializeCSV(["ID"], [{ ID: "001" }]),
        '\uFEFF"ID"\r\n"001"\r\n'
    );
});

test("30 - Serialized quotes are escaped", () => {
    assert.equal(
        serializeCSV(["Notes"], [{ Notes: 'A "fan"' }]),
        '\uFEFF"Notes"\r\n"A ""fan"""\r\n'
    );
});

test("31 - Missing row fields are rejected", () => {
    assert.throws(
        () => serializeCSV(headers, [
            { ID: "001", Description: "Fan" }
        ]),
        /CSV row schema mismatch/
    );
});

test("32 - Extra row fields are rejected", () => {
    assert.throws(
        () => serializeCSV(["ID"], [
            { ID: "001", Extra: "Unexpected" }
        ]),
        /CSV row schema mismatch/
    );
});

test("33 - Non-string field values are rejected", () => {
    for (const value of [null, undefined, 123, true, {}]) {
        assert.throws(
            () => serializeCSV(["ID"], [{ ID: value }]),
            /must be a string/
        );
    }
});

test("34 - Invalid row types are rejected", () => {
    for (const row of [null, [], "text", 123]) {
        assert.throws(
            () => serializeCSV(["ID"], [row]),
            /Invalid CSV row/
        );
    }
});

// GROUP 6: ROUND-TRIP INTEGRITY

test("35 - Empty strings and leading zeros survive", () => {
    const rows = [
        { ID: "001", Description: "", Notes: "" }
    ];

    assert.deepEqual(
        parseCSV(
            serializeCSV(headers, rows),
            headers
        ),
        { headers, rows }
    );
});

test("36 - Multilingual text survives byte round-trip", () => {
    const rows = [
        {
            ID: "001",
            Description: "The fan is not working.",
            Notes: ""
        },
        {
            ID: "002",
            Description: "Dili moandar ang bentilador.",
            Notes: "Cebuano"
        },
        {
            ID: "003",
            Description: "Guba ang fan \u2014 Room 203.",
            Notes: "Mixed language"
        }
    ];

    assert.deepEqual(
        parseCSVBytes(
            serializeCSVBytes(headers, rows),
            headers
        ),
        { headers, rows }
    );
});

test("37 - Whitespace and multiline values survive", () => {
    const rows = [
        {
            ID: "001",
            Description: "  Broken fan  ",
            Notes: "First\r\nSecond\nThird\rFourth"
        }
    ];

    assert.deepEqual(
        parseCSV(
            serializeCSV(headers, rows),
            headers
        ),
        { headers, rows }
    );
});

test("38 - Serialization does not mutate inputs", () => {
    const frozenHeaders = Object.freeze([...headers]);

    const rows = Object.freeze([
        Object.freeze({
            ID: "001",
            Description: 'Fan, near "door"',
            Notes: ""
        })
    ]);

    const before = JSON.stringify(rows);

    serializeCSV(frozenHeaders, rows);

    assert.equal(JSON.stringify(rows), before);
    assert.deepEqual(frozenHeaders, headers);
});

test("39 - Header-only CSV survives round-trip", () => {
    assert.deepEqual(
        parseCSV(
            serializeCSV(headers, []),
            headers
        ),
        { headers, rows: [] }
    );
});

test("40 - Deterministic edge-case matrix survives", () => {
    const values = [
        "",
        " ",
        "001",
        "a,b",
        '"quoted"',
        '""',
        "\r",
        "\n",
        "\r\n",
        "line 1\nline 2",
        "\u00E9",
        "e\u0301",
        "\u2014",
        "\u6C34",
        "\u{1F527}",
        "Dili moandar"
    ];

    const rows = [];

    for (const first of values) {
        for (const second of values) {
            rows.push({
                ID: String(rows.length + 1).padStart(4, "0"),
                Description: first,
                Notes: second
            });
        }
    }

    assert.equal(rows.length, 256);

    const bytes = serializeCSVBytes(headers, rows);

    const parsed = parseCSVBytes(bytes, headers);

    assert.deepEqual(parsed, { headers, rows });

    assert.deepEqual(
        serializeCSVBytes(parsed.headers, parsed.rows),
        bytes
    );
});