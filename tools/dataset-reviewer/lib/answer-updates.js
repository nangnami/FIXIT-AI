import {
    getWorksheetDefinition,
    STAGE1_ANSWER_FIELDS
} from "./worksheet-registry.js";

import {
    validateStage1Answers,
    validateStage2Answers
} from "./answer-validation.js";

import {
    fingerprintImmutableRows
} from "./worksheet-integrity.js";

export class AnswerUpdateError extends Error {
    constructor(
        code = "ANSWER_UPDATE_FAILED"
    ) {
        super("Worksheet answer update rejected.");
        this.name = "AnswerUpdateError";
        this.code = code;
    }
}

function requireCondition(condition, code) {
    if (!condition) {
        throw new AnswerUpdateError(code);
    }
}

function copyExactObject(value, fields, code) {
    requireCondition(
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value),
        code
    );

    const prototype = Object.getPrototypeOf(value);

    requireCondition(
        prototype === Object.prototype ||
        prototype === null,
        code
    );

    const keys = Reflect.ownKeys(value);

    requireCondition(
        keys.length === fields.length &&
        keys.every(key =>
            typeof key === "string" &&
            fields.includes(key)
        ),
        code
    );

    const entries = fields.map(field => {
        const descriptor =
            Object.getOwnPropertyDescriptor(
                value,
                field
            );

        requireCondition(
            descriptor &&
            Object.hasOwn(descriptor, "value") &&
            typeof descriptor.value === "string",
            code
        );

        return [field, descriptor.value];
    });

    return Object.fromEntries(entries);
}

function copyWorksheetRows(definition, rows) {
    requireCondition(
        Array.isArray(rows) &&
        rows.length === definition.expectedRows,
        "INVALID_WORKSHEET_ROWS"
    );

    const copied = [];

    for (let i = 0; i < rows.length; i++) {
        const descriptor =
            Object.getOwnPropertyDescriptor(
                rows,
                String(i)
            );

        requireCondition(
            descriptor &&
            Object.hasOwn(descriptor, "value"),
            "INVALID_WORKSHEET_ROWS"
        );

        copied.push(
            copyExactObject(
                descriptor.value,
                definition.headers,
                "INVALID_WORKSHEET_ROWS"
            )
        );
    }

    return copied;
}

function extractAnswers(row, fields) {
    return Object.fromEntries(
        fields.map(field => [
            field,
            row[field]
        ])
    );
}

// Internal, in-memory preparation only.
// This function does not authorize or persist a save.

export function prepareAnswerUpdate(
    reviewerId,
    dataset,
    stage,
    rows,
    pairId,
    answers,
    stage1Rows
) {
    try {
        requireCondition(
            arguments.length === 6 ||
            arguments.length === 7,
            "INVALID_UPDATE_REQUEST"
        );

        requireCondition(
            (stage === 1 && arguments.length === 6) ||
            (stage === 2 && arguments.length === 7),
            "INVALID_UPDATE_REQUEST"
        );

        requireCondition(
            typeof pairId === "string" &&
            pairId.trim() !== "" &&
            pairId.trim() === pairId,
            "INVALID_PAIR_ID"
        );

        const definition = getWorksheetDefinition(
            reviewerId,
            dataset,
            stage
        );

        const original = copyWorksheetRows(
            definition,
            rows
        );

        const immutableBefore =
            fingerprintImmutableRows(
                definition,
                original
            );

        const index = original.findIndex(
            row => row["Pair ID"] === pairId
        );

        requireCondition(
            index >= 0,
            "PAIR_NOT_FOUND"
        );

        const replacement = copyExactObject(
            answers,
            definition.answerFields,
            "INVALID_ANSWER_FIELDS"
        );

        let stage1ById = null;

        if (stage === 2) {
            const stage1Definition =
                getWorksheetDefinition(
                    reviewerId,
                    dataset,
                    1
                );

            const prior = copyWorksheetRows(
                stage1Definition,
                stage1Rows
            );

            fingerprintImmutableRows(
                stage1Definition,
                prior
            );

            stage1ById = new Map();

            for (const row of prior) {
                const priorAnswers =
                    extractAnswers(
                        row,
                        STAGE1_ANSWER_FIELDS
                    );

                requireCondition(
                    validateStage1Answers(
                        priorAnswers
                    ).complete,
                    "STAGE1_NOT_COMPLETE"
                );

                stage1ById.set(
                    row["Pair ID"],
                    priorAnswers
                );
            }

            requireCondition(
                original.every(row =>
                    stage1ById.has(row["Pair ID"])
                ),
                "CONTEXT_ALIGNMENT_FAILED"
            );
        }

        function validate(answersToCheck, id) {
            return stage === 1
                ? validateStage1Answers(
                    answersToCheck
                )
                : validateStage2Answers(
                    answersToCheck,
                    stage1ById.get(id)
                );
        }

        const validation = validate(
            replacement,
            pairId
        );

        requireCondition(
            validation.valid,
            "INVALID_ANSWERS"
        );

        const changed = definition.answerFields.some(
            field =>
                original[index][field] !==
                replacement[field]
        );

        const updated = original.map(
            (row, position) => {
                if (position !== index) {
                    return row;
                }

                return {
                    ...row,
                    ...replacement
                };
            }
        );

        for (const row of updated) {
            requireCondition(
                validate(
                    extractAnswers(
                        row,
                        definition.answerFields
                    ),
                    row["Pair ID"]
                ).valid,
                "INVALID_WORKSHEET_ANSWERS"
            );
        }

        const immutableAfter =
            fingerprintImmutableRows(
                definition,
                updated
            );

        requireCondition(
            immutableBefore === immutableAfter,
            "IMMUTABLE_CONTENT_CHANGED"
        );

        return Object.freeze({
            reviewerId,
            dataset,
            stage,
            pairId,
            changed,
            validation,
            rows: Object.freeze(
                updated.map(row =>
                    Object.freeze(row)
                )
            )
        });

    } catch (error) {
        if (error instanceof AnswerUpdateError) {
            throw error;
        }

        throw new AnswerUpdateError();
    }
}
