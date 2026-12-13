import {
    createReviewerAccess
} from "./reviewer-access.js";

import {
    readFileSnapshot
} from "./persistence.js";

import {
    parseCSVBytes
} from "./csv.js";

import {
    validateWorksheetIntegrity
} from "./worksheet-integrity.js";

export class WorksheetReadError extends Error {
    constructor(
        message = "Worksheet could not be read.",
        code = "WORKSHEET_READ_FAILED"
    ) {
        super(message);
        this.name = "WorksheetReadError";
        this.code = code;
    }
}

const REPORT_FIELDS = Object.freeze({
    id: "ID",
    title: "Title",
    description: "Description",
    building: "Building",
    floor: "Floor",
    room: "Room",
    category: "Category",
    aiCategory: "AI Category",
    status: "Status"
});

function projectReport(row, side) {
    const report = {};

    for (const [key, column] of
        Object.entries(REPORT_FIELDS)) {

        report[key] =
            row[`Report ${side} ${column}`];
    }

    return Object.freeze(report);
}

function projectStage1Row(row) {
    return Object.freeze({
        pairId: row["Pair ID"],

        reportA: projectReport(row, "A"),

        reportB: projectReport(row, "B"),

        answers: Object.freeze({
            observedRelationship:
                row["Observed Relationship"],

            evidenceSufficiency:
                row["Evidence Sufficiency"],

            locationConsistency:
                row["Location Consistency"],

            naturalLanguageA:
                row["Natural Language A"],

            naturalLanguageB:
                row["Natural Language B"],

            reviewerNotes:
                row["Reviewer Notes"]
        })
    });
}

export function createWorksheetReader(reviewerId) {
    const access = createReviewerAccess(reviewerId);

    function listAssignments() {
        return Object.freeze(
            access.listAssignments().map(
                assignment => Object.freeze({
                    dataset: assignment.dataset,
                    stage: assignment.stage,
                    expectedRows:
                        assignment.expectedRows,
                    readable: assignment.stage === 1
                })
            )
        );
    }

    async function readWorksheet(dataset, stage) {
        if (arguments.length !== 2) {
            throw new WorksheetReadError(
                "Invalid worksheet request.",
                "INVALID_WORKSHEET_REQUEST"
            );
        }

        if (
            dataset !== "original" &&
            dataset !== "active"
        ) {
            throw new WorksheetReadError(
                "Invalid worksheet dataset.",
                "INVALID_WORKSHEET_REQUEST"
            );
        }

        if (stage !== 1 && stage !== 2) {
            throw new WorksheetReadError(
                "Invalid worksheet stage.",
                "INVALID_WORKSHEET_REQUEST"
            );
        }

        // Fail closed until the permanent Stage 1
        // completion and locking mechanism exists.
        if (stage === 2) {
            throw new WorksheetReadError(
                "Stage 2 is currently locked.",
                "STAGE_LOCKED"
            );
        }

        try {
            const definition =
                await access.resolveVerifiedWorksheet(
                    dataset,
                    stage
                );

            const snapshot =
                await readFileSnapshot(
                    definition.filePath
                );

            const parsed = parseCSVBytes(
                snapshot.bytes,
                definition.headers
            );

            validateWorksheetIntegrity(
                definition,
                parsed.rows
            );

            const records = Object.freeze(
                parsed.rows.map(projectStage1Row)
            );

            return Object.freeze({
                reviewer: access.reviewer,
                dataset,
                stage,
                rowCount: records.length,
                fingerprint: snapshot.fingerprint,
                records
            });

        } catch {
            // Do not expose filesystem paths,
            // CSV values or internal exceptions.
            throw new WorksheetReadError();
        }
    }

    return Object.freeze({
        reviewer: access.reviewer,
        listAssignments,
        readWorksheet
    });
}