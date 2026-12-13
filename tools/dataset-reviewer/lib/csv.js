import { TextDecoder } from "node:util";

function requireValidText(value, label) {
    if (typeof value !== "string") {
        throw new TypeError(`${label} must be a string.`);
    }

    if (!value.isWellFormed()) {
        throw new Error(`${label} contains invalid Unicode.`);
    }

    if (value.includes("\uFFFD")) {
        throw new Error(
            `${label} contains a replacement character.`
        );
    }

    if (value.includes("\u0000")) {
        throw new Error(`${label} contains a null character.`);
    }

    return value;
}

export function decodeCSVUTF8(bytes) {
    if (!(bytes instanceof Uint8Array)) {
        throw new TypeError("CSV input must contain bytes.");
    }

    const text = new TextDecoder("utf-8", {
        fatal: true,
        ignoreBOM: true
    }).decode(bytes);

    return requireValidText(text, "CSV input");
}

export function validateCSVHeaders(
    headers,
    expectedHeaders
) {
    if (!Array.isArray(headers) || headers.length === 0) {
        throw new Error("CSV headers are required.");
    }

    const seen = new Set();

    for (const header of headers) {
        requireValidText(header, "CSV header");

        if (header.trim() === "") {
            throw new Error("Blank CSV header.");
        }

        const normalized = header.trim().toLowerCase();

        if (seen.has(normalized)) {
            throw new Error(
                `Duplicate CSV header: ${header}`
            );
        }

        seen.add(normalized);
    }

    if (expectedHeaders !== undefined) {
        if (!Array.isArray(expectedHeaders)) {
            throw new TypeError(
                "Expected headers must be an array."
            );
        }

        if (
            headers.length !== expectedHeaders.length ||
            headers.some(
                (header, index) =>
                    header !== expectedHeaders[index]
            )
        ) {
            throw new Error("Exact CSV header mismatch.");
        }
    }

    return true;
}

export function parseCSV(input, expectedHeaders) {
    let text = requireValidText(input, "CSV input");

    if (text.startsWith("\uFEFF")) {
        text = text.slice(1);
    }

    const records = [];

    let record = [];
    let field = "";
    let state = "start";

    function finishField() {
        record.push(field);
        field = "";
        state = "start";
    }

    function finishRecord() {
        finishField();
        records.push(record);
        record = [];
    }

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (state === "quoted") {
            if (char === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i++;
                } else {
                    state = "closed";
                }
            } else {
                field += char;
            }

            continue;
        }

        if (
            state === "closed" &&
            char !== "," &&
            char !== "\r" &&
            char !== "\n"
        ) {
            throw new Error(
                "Unexpected character after closing quote."
            );
        }

        if (char === '"') {
            if (state !== "start") {
                throw new Error(
                    "Unexpected quote in CSV field."
                );
            }

            state = "quoted";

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
            state = "unquoted";
        }
    }

    if (state === "quoted") {
        throw new Error("Unclosed quoted CSV field.");
    }

    if (
        record.length > 0 ||
        field !== "" ||
        state !== "start"
    ) {
        finishRecord();
    }

    if (records.length === 0) {
        throw new Error("CSV input is empty.");
    }

    const headers = records.shift();

    validateCSVHeaders(headers, expectedHeaders);

    const rows = records.map((values, index) => {
        if (values.length !== headers.length) {
            throw new Error(
                `Incorrect field count at CSV row ${index + 2}.`
            );
        }

        return Object.fromEntries(
            headers.map(
                (header, position) => [
                    header,
                    values[position]
                ]
            )
        );
    });

    return {
        headers,
        rows
    };
}

export function parseCSVBytes(bytes, expectedHeaders) {
    return parseCSV(
        decodeCSVUTF8(bytes),
        expectedHeaders
    );
}

function quoteCSVField(value) {
    requireValidText(value, "CSV field");

    return `"${value.replaceAll('"', '""')}"`;
}

export function serializeCSV(headers, rows) {
    validateCSVHeaders(headers);

    if (!Array.isArray(rows)) {
        throw new TypeError("CSV rows must be an array.");
    }

    const lines = [
        headers.map(quoteCSVField).join(",")
    ];

    for (const [index, row] of rows.entries()) {
        if (
            row === null ||
            typeof row !== "object" ||
            Array.isArray(row)
        ) {
            throw new TypeError(
                `Invalid CSV row ${index + 1}.`
            );
        }

        const keys = Object.keys(row);

        if (
            keys.length !== headers.length ||
            headers.some(
                header => !Object.hasOwn(row, header)
            )
        ) {
            throw new Error(
                `CSV row schema mismatch at row ${index + 1}.`
            );
        }

        lines.push(
            headers.map(
                header => quoteCSVField(row[header])
            ).join(",")
        );
    }

    return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export function serializeCSVBytes(headers, rows) {
    return Buffer.from(
        serializeCSV(headers, rows),
        "utf8"
    );
}