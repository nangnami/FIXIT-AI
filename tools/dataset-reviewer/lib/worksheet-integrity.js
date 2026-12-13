import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import {
    getWorksheetDefinition
} from "./worksheet-registry.js";

export class WorksheetIntegrityError extends Error {
    constructor(message = "Worksheet integrity check failed.") {
        super(message);
        this.name = "WorksheetIntegrityError";
        this.code = "WORKSHEET_INTEGRITY_FAILED";
    }
}

function requireCondition(condition, message) {
    if (!condition) {
        throw new WorksheetIntegrityError(message);
    }
}

export function fingerprintImmutableRows(
    definition,
    rows
) {
    const registered = getWorksheetDefinition(
        definition.reviewerId,
        definition.dataset,
        definition.stage
    );

    requireCondition(
        Array.isArray(rows) &&
        rows.length === registered.expectedRows,
        "Incorrect worksheet row count."
    );

    const ids = new Set();
    const expectedFields = registered.headers;

    const immutable = rows.map(row => {
        requireCondition(
            row !== null &&
            typeof row === "object" &&
            !Array.isArray(row),
            "Invalid worksheet row."
        );

        requireCondition(
            Object.keys(row).length === expectedFields.length &&
            expectedFields.every(field =>
                Object.hasOwn(row, field) &&
                typeof row[field] === "string"
            ),
            "Invalid worksheet fields."
        );

        const id = row["Pair ID"];

        requireCondition(
            id.trim() !== "" && !ids.has(id),
            "Missing or repeated pair ID."
        );

        ids.add(id);

        return registered.immutableFields.map(
            field => row[field]
        );
    });

    const payload = JSON.stringify({
        key: registered.key,
        fields: registered.immutableFields,
        rows: immutable
    });

    return createHash("sha256")
        .update(payload, "utf8")
        .digest("hex");
}

function loadManifest() {
    const manifest = JSON.parse(
        readFileSync(
            new URL(
                "./worksheet-fingerprints.json",
                import.meta.url
            ),
            "utf8"
        )
    );

    requireCondition(
        manifest.version === 1 &&
        manifest.baseline ===
            "eb538c81dea1d209c7c9b7220760d0bd45298a5a",
        "Invalid fingerprint manifest version."
    );

    requireCondition(
        manifest.worksheets &&
        Object.keys(manifest.worksheets).length === 8,
        "Invalid fingerprint manifest."
    );

    for (const reviewerId of [1, 2]) {
        for (const dataset of ["original", "active"]) {
            for (const stage of [1, 2]) {
                const definition = getWorksheetDefinition(
                    reviewerId,
                    dataset,
                    stage
                );

                const entry =
                    manifest.worksheets[definition.key];

                requireCondition(
                    Object.hasOwn(
                        manifest.worksheets,
                        definition.key
                    ) &&
                    entry &&
                    entry.rows === definition.expectedRows &&
                    typeof entry.sha256 === "string" &&
                    /^[a-f0-9]{64}$/.test(entry.sha256),
                    "Invalid worksheet fingerprint entry."
                );

                Object.freeze(entry);
            }
        }
    }

    return Object.freeze(manifest.worksheets);
}

export function validateWorksheetIntegrity(
    definition,
    rows
) {
    const registered = getWorksheetDefinition(
        definition.reviewerId,
        definition.dataset,
        definition.stage
    );

    const manifest = loadManifest();

    const actual = fingerprintImmutableRows(
        registered,
        rows
    );

    requireCondition(
        actual === manifest[registered.key].sha256,
        "Immutable worksheet content has changed."
    );

    return Object.freeze({
        valid: true,
        rows: rows.length,
        immutableFields:
            rows.length * registered.immutableFields.length
    });
}