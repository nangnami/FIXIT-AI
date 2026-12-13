import {
    STAGE1_ANSWER_FIELDS,
    STAGE2_ANSWER_FIELDS
} from "./worksheet-registry.js";

export const MAX_REVIEWER_NOTES_LENGTH = 5000;

const RELATIONSHIPS = Object.freeze([
    "Duplicate",
    "Non-Duplicate",
    "Unsure"
]);

const NATURAL_LANGUAGE = Object.freeze([
    "Yes",
    "No",
    "Unsure"
]);

export const STAGE1_OPTIONS = Object.freeze({
    "Observed Relationship": RELATIONSHIPS,

    "Evidence Sufficiency": Object.freeze([
        "Sufficient",
        "Insufficient",
        "Unsure"
    ]),

    "Location Consistency": Object.freeze([
        "Consistent",
        "Conflict",
        "Incomplete",
        "Unsure"
    ]),

    "Natural Language A": NATURAL_LANGUAGE,

    "Natural Language B": NATURAL_LANGUAGE
});

export const STAGE2_OPTIONS = Object.freeze({
    "Reviewed Incident Identity": RELATIONSHIPS,

    "Review Decision": Object.freeze([
        "Accept",
        "Revise",
        "Reject",
        "Unsure"
    ])
});

const NOTE_TRIGGER_VALUES = new Set([
    "Unsure",
    "Insufficient",
    "Conflict",
    "Incomplete",
    "No"
]);

function result(
    status,
    errors = [],
    missingFields = [],
    notesRequired = false
) {
    return Object.freeze({
        status,
        valid: status !== "Invalid",
        complete: status === "Complete",
        notesRequired,
        errors: Object.freeze(
            errors.map(error => Object.freeze(error))
        ),
        missingFields: Object.freeze(
            [...missingFields]
        )
    });
}

function issue(field, code) {
    return { field, code };
}

function isPlainObject(value) {
    if (
        value === null ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) return false;

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype ||
        prototype === null;
}

function validUnicode(value) {
    if (value.includes("\uFFFD")) {
        return false;
    }

    for (const character of value) {
        const code = character.codePointAt(0);

        if (code >= 0xD800 && code <= 0xDFFF) {
            return false;
        }
    }

    return true;
}

function validateNotes(value) {
    if (!validUnicode(value)) {
        return "INVALID_UNICODE";
    }

    if (value.length > MAX_REVIEWER_NOTES_LENGTH) {
        return "NOTES_TOO_LONG";
    }

    // Permit ordinary multiline text and tabs.
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value)) {
        return "INVALID_CONTROL_CHARACTER";
    }

    // CSV quoting alone does not prevent
    // spreadsheet formula interpretation.
    if (/^[\s\uFEFF]*[=+\-@]/u.test(value)) {
        return "UNSAFE_SPREADSHEET_PREFIX";
    }

    if (/^[\t\r\n]/u.test(value)) {
        return "UNSAFE_SPREADSHEET_PREFIX";
    }

    return null;
}

function validateShape(answers, fields, options) {
    const errors = [];

    if (!isPlainObject(answers)) {
        return [
            issue("answers", "INVALID_ANSWER_OBJECT")
        ];
    }

    for (const key of Reflect.ownKeys(answers)) {
        if (
            typeof key !== "string" ||
            !fields.includes(key)
        ) {
            errors.push(
                issue("answers", "UNEXPECTED_FIELD")
            );
        }
    }

    for (const field of fields) {
        if (!Object.hasOwn(answers, field)) {
            errors.push(
                issue(field, "MISSING_FIELD")
            );

            continue;
        }

        const descriptor =
            Object.getOwnPropertyDescriptor(
                answers,
                field
            );

        if (
            !descriptor ||
            !Object.hasOwn(descriptor, "value") ||
            typeof descriptor.value !== "string"
        ) {
            errors.push(
                issue(field, "INVALID_FIELD_TYPE")
            );

            continue;
        }

        const value = descriptor.value;

        if (field === "Reviewer Notes") {
            const error = validateNotes(value);

            if (error) {
                errors.push(issue(field, error));
            }

        } else if (
            value !== "" &&
            !options[field].includes(value)
        ) {
            errors.push(
                issue(field, "INVALID_OPTION")
            );
        }
    }

    return errors;
}

function assess(
    answers,
    fields,
    options,
    notesRequired
) {
    const missingFields = Object.keys(options)
        .filter(field => answers[field] === "");

    if (
        notesRequired &&
        answers["Reviewer Notes"].trim() === ""
    ) {
        missingFields.push("Reviewer Notes");
    }

    const blank = fields.every(
        field => answers[field].trim() === ""
    );

    return result(
        blank
            ? "Blank"
            : missingFields.length > 0
                ? "Incomplete"
                : "Complete",
        [],
        missingFields,
        notesRequired
    );
}

export function validateStage1Answers(answers) {
    const errors = validateShape(
        answers,
        STAGE1_ANSWER_FIELDS,
        STAGE1_OPTIONS
    );

    if (errors.length > 0) {
        return result("Invalid", errors);
    }

    const notesRequired = Object.keys(
        STAGE1_OPTIONS
    ).some(field =>
        NOTE_TRIGGER_VALUES.has(answers[field])
    );

    return assess(
        answers,
        STAGE1_ANSWER_FIELDS,
        STAGE1_OPTIONS,
        notesRequired
    );
}

export function validateStage2Answers(
    answers,
    stage1Answers
) {
    const errors = validateShape(
        answers,
        STAGE2_ANSWER_FIELDS,
        STAGE2_OPTIONS
    );

    if (errors.length > 0) {
        return result("Invalid", errors);
    }

    const stage1 = validateStage1Answers(
        stage1Answers
    );

    if (!stage1.complete) {
        return result("Invalid", [
            issue(
                "stage1",
                "STAGE1_NOT_COMPLETE"
            )
        ]);
    }

    const identity =
        answers["Reviewed Incident Identity"];

    const decision =
        answers["Review Decision"];

    const notesRequired =
        identity === "Unsure" ||
        (
            decision !== "" &&
            decision !== "Accept"
        ) ||
        (
            identity !== "" &&
            identity !==
                stage1Answers["Observed Relationship"]
        );

    return assess(
        answers,
        STAGE2_ANSWER_FIELDS,
        STAGE2_OPTIONS,
        notesRequired
    );
}