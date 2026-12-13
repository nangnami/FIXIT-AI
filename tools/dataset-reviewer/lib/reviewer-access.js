import {
    lstat,
    realpath
} from "node:fs/promises";

import {
    resolve,
    relative,
    isAbsolute,
    sep,
    join
} from "node:path";

import {
    REVIEW_ROOT,
    REVIEWERS
} from "./config.js";

import {
    getWorksheetDefinition,
    listReviewerWorksheets
} from "./worksheet-registry.js";

export class ReviewerAccessError extends Error {
    constructor(message = "Worksheet access denied.") {
        super(message);
        this.name = "ReviewerAccessError";
        this.code = "REVIEWER_ACCESS_DENIED";
    }
}

function validateReviewerId(reviewerId) {
    if (
        !Number.isInteger(reviewerId) ||
        ![1, 2].includes(reviewerId) ||
        !Object.hasOwn(REVIEWERS, reviewerId)
    ) {
        throw new ReviewerAccessError(
            "Invalid reviewer identity."
        );
    }

    return reviewerId;
}

export function parseReviewerArguments(args) {
    if (!Array.isArray(args)) {
        throw new ReviewerAccessError(
            "Invalid startup arguments."
        );
    }

    if (
        args.length !== 1 ||
        typeof args[0] !== "string" ||
        !/^--reviewer=[12]$/.test(args[0])
    ) {
        throw new ReviewerAccessError(
            "Specify exactly one reviewer: " +
            "--reviewer=1 or --reviewer=2."
        );
    }

    return validateReviewerId(
        Number(args[0].split("=")[1])
    );
}

function containedPath(root, candidate) {
    const path = relative(root, candidate);

    return (
        path !== "" &&
        path !== ".." &&
        !path.startsWith(`..${sep}`) &&
        !isAbsolute(path)
    );
}

function samePath(first, second) {
    return relative(first, second) === "";
}

// Internal filesystem validation helper.
// This does not independently authorize a worksheet.

export async function verifyContainedRegularFile(
    rootPath,
    filePath
) {
    if (
        typeof rootPath !== "string" ||
        rootPath.trim() === "" ||
        typeof filePath !== "string" ||
        filePath.trim() === ""
    ) {
        throw new ReviewerAccessError(
            "Invalid filesystem path."
        );
    }

    const root = resolve(rootPath);
    const candidate = resolve(filePath);

    if (!containedPath(root, candidate)) {
        throw new ReviewerAccessError(
            "Path is outside the permitted root."
        );
    }

    const rootInfo = await lstat(root);

    if (
        !rootInfo.isDirectory() ||
        rootInfo.isSymbolicLink()
    ) {
        throw new ReviewerAccessError(
            "Invalid worksheet root directory."
        );
    }

    const canonicalRoot = await realpath(root);

    if (!samePath(root, canonicalRoot)) {
        throw new ReviewerAccessError(
            "Redirected worksheet root is not permitted."
        );
    }

    const components = relative(
        root,
        candidate
    ).split(sep);

    let current = root;

    for (let i = 0; i < components.length; i++) {
        current = join(current, components[i]);

        const info = await lstat(current);

        if (info.isSymbolicLink()) {
            throw new ReviewerAccessError(
                "Symbolic links are not permitted."
            );
        }

        const last = i === components.length - 1;

        if (last) {
            if (!info.isFile()) {
                throw new ReviewerAccessError(
                    "Expected a regular worksheet file."
                );
            }

            if (info.nlink !== 1) {
                throw new ReviewerAccessError(
                    "Hard-linked worksheets are not permitted."
                );
            }

        } else if (!info.isDirectory()) {
            throw new ReviewerAccessError(
                "Invalid worksheet directory."
            );
        }
    }

    const canonicalFile = await realpath(candidate);

    if (
        !containedPath(canonicalRoot, canonicalFile) ||
        !samePath(candidate, canonicalFile)
    ) {
        throw new ReviewerAccessError(
            "Redirected worksheet path is not permitted."
        );
    }

    return canonicalFile;
}

export function createReviewerAccess(reviewerId) {
    const identity = validateReviewerId(reviewerId);

    const reviewer = Object.freeze({
        id: identity,
        name: REVIEWERS[identity]
    });

    function listAssignments() {
        return Object.freeze(
            listReviewerWorksheets(identity).map(
                definition => Object.freeze({
                    dataset: definition.dataset,
                    stage: definition.stage,
                    expectedRows:
                        definition.expectedRows
                })
            )
        );
    }

    function resolveWorksheet(dataset, stage) {
        if (arguments.length !== 2) {
            throw new ReviewerAccessError(
                "Unexpected worksheet arguments."
            );
        }

        let definition;

        try {
            definition = getWorksheetDefinition(
                identity,
                dataset,
                stage
            );

        } catch {
            throw new ReviewerAccessError(
                "Invalid worksheet assignment."
            );
        }

        if (definition.reviewerId !== identity) {
            throw new ReviewerAccessError();
        }

        return definition;
    }

    async function resolveVerifiedWorksheet(
        dataset,
        stage
    ) {
        if (arguments.length !== 2) {
            throw new ReviewerAccessError(
                "Unexpected worksheet arguments."
            );
        }

        const definition = resolveWorksheet(
            dataset,
            stage
        );

        const verifiedPath =
            await verifyContainedRegularFile(
                REVIEW_ROOT,
                definition.filePath
            );

        return Object.freeze({
            ...definition,
            filePath: verifiedPath
        });
    }

    return Object.freeze({
        reviewer,
        listAssignments,
        resolveWorksheet,
        resolveVerifiedWorksheet
    });
}