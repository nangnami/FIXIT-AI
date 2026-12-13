import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { TextDecoder } from "node:util";

import {
    duplicateDataset,
    duplicateDatasetVersion
} from "../tests/fixtures/duplicates/index.js";

import {
    insufficientTextChallengePairs,
    challengeDatasetVersion
} from "../tests/fixtures/duplicates/insufficient-text.js";

import {
    activeStatusChallengePairs,
    activeStatusDatasetVersion
} from "../tests/fixtures/duplicates/active-status.js";

import {
    normalizeLocation,
    locationSimilarity
} from "../server/ml/similarity/location-similarity.js";

import {
    preprocessText
} from "../server/ml/preprocessing/text-preprocessor.js";

const datasets = [
    {
        version: duplicateDatasetVersion,
        pairs: duplicateDataset,
        count: 150,
        hash: "8270af4f3b0df4aa5f9d3b75c37d1bc2d0a771b39b568c88d16cfeb7c9d63fb5"
    },
    {
        version: challengeDatasetVersion,
        pairs: insufficientTextChallengePairs,
        count: 30,
        hash: "68babd310f1f20873d6946357832f4f1b4274cf5c77bd1a4c8b175d9adb4572b"
    },
    {
        version: activeStatusDatasetVersion,
        pairs: activeStatusChallengePairs,
        count: 30,
        hash: "fd17f381307134b5eef1ad291b5d43e8a4428a5f339bd8f0fc74660cdf574776"
    }
];

const categories = [
    "Electrical", "Plumbing", "Furniture",
    "Structural", "Others"
];

const combinations = [
    "en-en", "ceb-ceb", "mixed-mixed",
    "en-ceb", "en-mixed", "ceb-mixed"
];

const scenarios = [
    "same-ongoing-incident",
    "paraphrased-ongoing-incident",
    "ongoing-incident-incomplete-location",
    "different-asset-same-room",
    "similar-issue-different-location",
    "different-problem-same-location"
];

const languages = ["en", "ceb", "mixed"];

const active = activeStatusChallengePairs;
function fingerprint(value) {
    return createHash("sha256")
        .update(JSON.stringify(value), "utf8")
        .digest("hex");
}

export function normalizeAuditText(value) {
    return value.normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

export function jaccard(a, b) {
    const union = new Set([...a, ...b]);

    if (union.size === 0) return 0;

    let intersection = 0;

    for (const token of a) {
        if (b.has(token)) intersection++;
    }

    return intersection / union.size;
}

function basicTokens(text) {
    return new Set(
        normalizeAuditText(text)
            .split(/\s+/)
            .filter(Boolean)
    );
}

export function screenIndependentFields(
    reportA,
    reportB,
    threshold = 0.80
) {
    assert.ok(
        Number.isFinite(threshold) &&
        threshold > 0 &&
        threshold <= 1,
        "Invalid screening threshold."
    );

    const results = [];

    for (const field of ["title", "description"]) {
        const rawA = reportA[field] ?? "";
        const rawB = reportB[field] ?? "";

        assert.equal(typeof rawA, "string");
        assert.equal(typeof rawB, "string");

        const normalizedA = normalizeAuditText(rawA);
        const normalizedB = normalizeAuditText(rawB);

        if (!normalizedA || !normalizedB) {
            results.push({
                Field: field,
                Comparable: false,
                MatchType: "NotComparable",
                Jaccard: null
            });

            continue;
        }

        const exact = normalizedA === normalizedB;

        const similarity = jaccard(
            basicTokens(rawA),
            basicTokens(rawB)
        );

        results.push({
            Field: field,
            Comparable: true,
            MatchType: exact
                ? "Exact"
                : similarity >= threshold
                    ? "HighOverlap"
                    : "NoMatch",
            Jaccard: similarity
        });
    }

    return results;
}

export function auditUnicodeIntegrity(value) {
    const findings = [];

    function visit(current, path) {
        if (typeof current === "string") {
            if (current.includes("\uFFFD")) {
                findings.push({
                    Path: path,
                    Issue: "Unicode replacement character"
                });
            }

            if (!current.isWellFormed()) {
                findings.push({
                    Path: path,
                    Issue: "Unpaired UTF-16 surrogate"
                });
            }

            return;
        }

        if (Array.isArray(current)) {
            current.forEach((item, index) => {
                visit(item, `${path}[${index}]`);
            });

            return;
        }

        if (current && typeof current === "object") {
            for (const [key, item] of Object.entries(current)) {
                visit(key, `${path}.[key:${key}]`);
                visit(item, `${path}.${key}`);
            }
        }
    }

    visit(value, "$");

    return findings;
}

export function createAuditReportSignature(report) {
    return JSON.stringify({
        title: normalizeAuditText(report.title ?? ""),
        description: normalizeAuditText(report.description ?? ""),
        location: normalizeLocation(report),
        category: normalizeAuditText(
            report.category_name ?? ""
        )
    });
}

export function createAuditPairSignature(
    pair,
    unordered = false
) {
    const signatures = [
        createAuditReportSignature(pair.reportA),
        createAuditReportSignature(pair.reportB)
    ];

    if (unordered) {
        signatures.sort();
    }

    return JSON.stringify(signatures);
}

function collectSignatureGroups(items, signature) {
    const groups = new Map();

    for (const item of items) {
        const key = signature(item);

        if (!groups.has(key)) {
            groups.set(key, []);
        }

        groups.get(key).push(item);
    }

    return [...groups.values()].filter(
        group => group.length > 1
    );
}

function increment(object, key) {
    object[key] = (object[key] ?? 0) + 1;
}

function distribution(items, key) {
    const result = {};

    for (const item of items) {
        increment(result, item[key]);
    }

    return result;
}


export function decodeAuditUTF8(bytes) {
    assert.ok(bytes instanceof Uint8Array);

    const decoder = new TextDecoder("utf-8", {
        fatal: true
    });

    const text = decoder.decode(bytes);

    assert.ok(
        !text.includes("\uFFFD"),
        "Unexpected Unicode replacement character."
    );

    assert.ok(
        text.isWellFormed(),
        "Malformed Unicode string."
    );

    return text;
}

export function inspectAuditTextField(value) {
    if (value === null || value === undefined) {
        return {
            classification: "Missing",
            uniqueTokens: 0
        };
    }

    assert.equal(typeof value, "string");

    if (
        !value.isWellFormed() ||
        value.includes("\uFFFD")
    ) {
        return {
            classification: "InvalidUnicode",
            uniqueTokens: 0
        };
    }

    if (!value.trim()) {
        return {
            classification: "Empty",
            uniqueTokens: 0
        };
    }

    const normalized = normalizeAuditText(value);

    const tokens = new Set(
        normalized.split(/\s+/).filter(Boolean)
    );

    return {
        classification:
            tokens.size < 2
                ? "LowInformation"
                : "Informative",
        uniqueTokens: tokens.size
    };
}

export function auditFixtureSourceEncoding() {
    const directory = new URL(
        "../tests/fixtures/duplicates/",
        import.meta.url
    );

    const files = readdirSync(directory, {
        recursive: true
    }).filter(name => /\.(js|mjs|cjs|json)$/i.test(name))
        .sort();

    assert.ok(files.length >= 3);

    const results = [];

    for (const filename of files) {
        const url = new URL(
            filename.replace(/\\/g, "/"),
            directory
        );

        const bytes = readFileSync(url);

        decodeAuditUTF8(bytes);

        results.push({
            File: filename,
            Bytes: bytes.length,
            StrictUTF8: true
        });
    }

    return results;
}

export function auditReportTextFields(datasets) {
    const findings = [];
    const counts = {};

    for (const dataset of datasets) {
        counts[dataset.version] = {
            Reports: 0,
            Fields: 0,
            Missing: 0,
            Empty: 0,
            LowInformation: 0,
            Informative: 0,
            InvalidUnicode: 0,
            ExpectedInsufficientReports: 0,
            UnexpectedChallengeMismatches: 0
        };

        const summary = counts[dataset.version];

        for (const pair of dataset.pairs) {
            for (const side of ["A", "B"]) {
                const report = pair["report" + side];

                summary.Reports++;

                const challenge =
                    dataset.version ===
                    "duplicate-challenge-v0.1";

                const expectedInsufficient = challenge &&
                    (side === "A"
                        ? pair.expectedInsufficientTarget
                        : pair.expectedInsufficientCandidate);

                if (expectedInsufficient) {
                    summary.ExpectedInsufficientReports++;
                }

                for (const field of ["title", "description"]) {
                    const result = inspectAuditTextField(
                        report[field]
                    );

                    summary.Fields++;
                    summary[result.classification]++;

                    if (result.classification !== "Informative") {
                        findings.push({
                            Dataset: dataset.version,
                            PairID: pair.id,
                            ReportID: report.id,
                            Field: field,
                            Classification: result.classification,
                            UniqueTokens: result.uniqueTokens,
                            ExpectedInsufficientReport:
                                Boolean(expectedInsufficient)
                        });
                    }
                }

                if (challenge) {
                    const combined = inspectAuditTextField(
                        (report.title ?? "") + " " +
                        (report.description ?? "")
                    );

                    const actualInsufficient = [
                        "Empty",
                        "Missing",
                        "LowInformation"
                    ].includes(combined.classification);

                    if (
                        actualInsufficient !==
                        Boolean(expectedInsufficient)
                    ) {
                        summary.UnexpectedChallengeMismatches++;
                    }
                }
            }
        }

        assert.equal(summary.Fields, summary.Reports * 2);

        assert.equal(
            summary.Missing +
            summary.Empty +
            summary.LowInformation +
            summary.Informative +
            summary.InvalidUnicode,
            summary.Fields
        );
    }

    return { counts, findings };
}

export function runActiveStatusAudit() {
    const sourceEncodingResults =
        auditFixtureSourceEncoding();

    const textFieldAudit =
        auditReportTextFields(datasets);

    console.log("\nSTRICT FIXTURE SOURCE UTF-8 AUDIT");
    console.table(sourceEncodingResults);

    console.log("\nREPORT TEXT FIELD CLASSIFICATIONS");
    console.table(textFieldAudit.counts);

    console.log("\nTEXT FIELD REVIEW FINDINGS");
    console.log(JSON.stringify(
        textFieldAudit.findings,
        null,
        2
    ));

    const fieldSummaries =
        Object.values(textFieldAudit.counts);

    assert.equal(
        fieldSummaries.reduce((n, s) => n + s.Reports, 0),
        420
    );

    assert.equal(
        fieldSummaries.reduce((n, s) => n + s.Fields, 0),
        840
    );

    assert.equal(
        fieldSummaries.reduce((n, s) => n + s.InvalidUnicode, 0),
        0
    );

    assert.equal(
        textFieldAudit.counts["duplicate-challenge-v0.1"]
            .ExpectedInsufficientReports,
        40
    );

    assert.equal(
        textFieldAudit.counts["duplicate-challenge-v0.1"]
            .UnexpectedChallengeMismatches,
        0
    );

    console.log("PASS: All 840 report text fields classified");
    console.log("PASS: Intentional challenge cases verified");

    const unicodeFindings = datasets.flatMap(
        dataset => auditUnicodeIntegrity(dataset.pairs)
            .map(finding => ({
                Dataset: dataset.version,
                ...finding
            }))
    );

    const pairIDs = new Set();
    const reportIDs = new Set();
    const reports = [];

    assert.deepEqual(
        datasets.map(dataset => dataset.version),
        [
            "duplicate-development-v0.2",
            "duplicate-challenge-v0.1",
            "duplicate-active-status-v0.1"
        ]
    );

    for (const dataset of datasets) {
        assert.equal(dataset.pairs.length, dataset.count);

        assert.equal(
            fingerprint(dataset.pairs),
            dataset.hash,
            `Dataset fingerprint mismatch: ${dataset.version}`
        );

        for (const pair of dataset.pairs) {
            assert.ok(!pairIDs.has(pair.id));
            pairIDs.add(pair.id);

            for (const [side, report] of [
                ["A", pair.reportA],
                ["B", pair.reportB]
            ]) {
                assert.ok(!reportIDs.has(report.id));
                reportIDs.add(report.id);

                const text =
                    `${report.title ?? ""} ${report.description ?? ""}`;

                reports.push({
                    dataset: dataset.version,
                    pairID: pair.id,
                    side,
                    report,
                    normalized: normalizeAuditText(text),
                    tokens: basicTokens(text)
                });
            }
        }
    }

    assert.equal(pairIDs.size, 210);
    assert.equal(reportIDs.size, 420);

    const flags = [];
    const locationCounts = {};
    const roleLanguages = { A: {}, B: {} };
    const individualLanguages = {};
    const pairDetails = [];

    let idempotenceChecks = 0;

    for (const [index, pair] of active.entries()) {
        assert.equal(
            pair.id,
            `DUP-AS-${String(index + 1).padStart(3, "0")}`
        );

        assert.ok(categories.includes(pair.category));
        assert.ok(combinations.includes(pair.languageCombination));
        assert.ok(scenarios.includes(pair.scenario));

        assert.equal(typeof pair.expectedDuplicate, "boolean");

        assert.equal(
            pair.expectedDuplicate,
            scenarios.indexOf(pair.scenario) < 3
        );

        assert.equal(pair.source, "synthetic-ai-generated");
        assert.equal(pair.labelReviewStatus, "Pending");

        assert.equal(typeof pair.incidentContext, "string");
        assert.ok(pair.incidentContext.trim());

        assert.equal(
            pair.languageCombination,
            `${pair.reportA.language}-${pair.reportB.language}`
        );

        for (const [side, report] of [
            ["A", pair.reportA],
            ["B", pair.reportB]
        ]) {
            assert.equal(report.id, `${pair.id}-${side}`);
            assert.equal(report.report_number, report.id);

            assert.equal(
                report.status,
                side === "A" ? "Pending" : "In Progress"
            );

            assert.equal(report.category_name, pair.category);
            assert.equal(report.ai_category_name, null);
            assert.ok(languages.includes(report.language));

            assert.equal(typeof report.title, "string");
            assert.equal(typeof report.description, "string");

            assert.ok(
                report.title.trim().length >= 3 &&
                report.title.length <= 150
            );

            assert.ok(
                report.description.trim().length >= 10 &&
                report.description.length <= 5000
            );

            for (const field of ["building", "floor", "room"]) {
                assert.equal(typeof report[field], "string");
            }

            const tokens = new Set(preprocessText(
                `${report.title} ${report.description}`,
                {
                    normalizeVocabulary: true,
                    removeStopWords: true,
                    includeBigrams: false
                }
            ));

            if (tokens.size < 2) {
                flags.push({
                    PairID: pair.id,
                    ReportID: report.id,
                    Reason: "Insufficient unique tokens"
                });
            }

            const normalized = normalizeLocation(report);

            assert.deepEqual(
                normalizeLocation(normalized),
                normalized
            );

            idempotenceChecks++;

            increment(roleLanguages[side], report.language);
            increment(individualLanguages, report.language);
        }

        const location = locationSimilarity(
            pair.reportA,
            pair.reportB
        );

        const locationType = location.hasConflict
            ? "Conflict"
            : location.exactMatch
                ? "Exact"
                : "Incomplete";

        increment(locationCounts, locationType);

        const expectedLocation =
            pair.scenario === scenarios[2]
                ? "Incomplete"
                : pair.scenario === scenarios[4]
                    ? "Conflict"
                    : "Exact";

        assert.equal(
            locationType,
            expectedLocation,
            `Location scenario mismatch: ${pair.id}`
        );

        pairDetails.push({
            PairID: pair.id,
            Category: pair.category,
            Scenario: pair.scenario,
            ProposedDuplicate: pair.expectedDuplicate,
            Location: locationType,
            LocationScore: location.score
        });
    }

    assert.equal(idempotenceChecks, 60);

    assert.equal(
        active.filter(pair => pair.expectedDuplicate).length,
        15
    );

    for (const category of categories) {
        const group = active.filter(
            pair => pair.category === category
        );

        assert.equal(group.length, 6);
        assert.equal(
            group.filter(pair => pair.expectedDuplicate).length,
            3
        );
    }

    for (const combination of combinations) {
        const group = active.filter(
            pair => pair.languageCombination === combination
        );

        assert.equal(group.length, 5);

        const positives = group.filter(
            pair => pair.expectedDuplicate
        ).length;

        assert.ok(positives === 2 || positives === 3);
    }

    for (const scenario of scenarios) {
        assert.equal(
            active.filter(pair => pair.scenario === scenario).length,
            5
        );
    }

    for (const language of languages) {
        assert.equal(individualLanguages[language], 20);
    }

    assert.deepEqual(locationCounts, {
        Exact: 20,
        Incomplete: 5,
        Conflict: 5
    });

    const comparisons = {
        WithinPair: 0,
        ActiveCrossPair: 0,
        ActiveVsMain: 0,
        ActiveVsInsufficient: 0
    };

    const overlaps = [];

    const independentOverlaps = [];

    const independentCounts = {
        title: {
            Attempted: 0,
            Comparable: 0,
            NotComparable: 0,
            Exact: 0,
            HighOverlap: 0,
            NoMatch: 0
        },
        description: {
            Attempted: 0,
            Comparable: 0,
            NotComparable: 0,
            Exact: 0,
            HighOverlap: 0,
            NoMatch: 0
        }
    };

    const independentGroups = {};


    for (let i = 0; i < reports.length; i++) {
        for (let j = i + 1; j < reports.length; j++) {
            const a = reports[i];
            const b = reports[j];

            const activeA =
                a.dataset === activeStatusDatasetVersion;

            const activeB =
                b.dataset === activeStatusDatasetVersion;

            if (!activeA && !activeB) continue;

            let group;

            if (activeA && activeB) {
                group = a.pairID === b.pairID
                    ? "WithinPair"
                    : "ActiveCrossPair";
            } else {
                const other = activeA ? b : a;

                group = other.dataset === duplicateDatasetVersion
                    ? "ActiveVsMain"
                    : "ActiveVsInsufficient";
            }

            comparisons[group]++;

            for (const result of screenIndependentFields(
                a.report,
                b.report
            )) {
                const counts = independentCounts[result.Field];

                counts.Attempted++;

                const groupKey = `${group}:${result.Field}`;

                if (!independentGroups[groupKey]) {
                    independentGroups[groupKey] = {
                        Attempted: 0,
                        Comparable: 0,
                        NotComparable: 0,
                        Exact: 0,
                        HighOverlap: 0,
                        NoMatch: 0
                    };
                }

                const groupCounts = independentGroups[groupKey];

                groupCounts.Attempted++;

                if (!result.Comparable) {
                    counts.NotComparable++;
                    groupCounts.NotComparable++;
                    continue;
                }

                counts.Comparable++;
                groupCounts.Comparable++;

                counts[result.MatchType]++;
                groupCounts[result.MatchType]++;

                if (result.MatchType === "NoMatch") {
                    continue;
                }

                const fieldLocation = locationSimilarity(
                    a.report,
                    b.report
                );

                independentOverlaps.push({
                    Group: group,
                    Field: result.Field,
                    MatchType: result.MatchType,
                    DatasetA: a.dataset,
                    DatasetB: b.dataset,
                    PairA: a.pairID,
                    PairB: b.pairID,
                    ReportA: a.report.id,
                    ReportB: b.report.id,
                    CategoryA: a.report.category_name,
                    CategoryB: b.report.category_name,
                    LanguageA: a.report.language,
                    LanguageB: b.report.language,
                    StatusA: a.report.status,
                    StatusB: b.report.status,
                    Jaccard: Number(
                        result.Jaccard.toFixed(4)
                    ),
                    Location: fieldLocation.hasConflict
                        ? "Conflict"
                        : fieldLocation.exactMatch
                            ? "Exact"
                            : "Incomplete",
                    LocationScore: fieldLocation.score,
                    ConflictingFields:
                        fieldLocation.conflictingFields,
                    TextA: a.report[result.Field],
                    TextB: b.report[result.Field]
                });
            }


            const exact = a.normalized.length > 0 &&
                a.normalized === b.normalized;

            const similarity = jaccard(a.tokens, b.tokens);

            if (!exact && similarity < 0.80) continue;

            const location = locationSimilarity(
                a.report,
                b.report
            );

            overlaps.push({
                Group: group,
                MatchType: exact ? "Exact" : "HighOverlap",
                DatasetA: a.dataset,
                DatasetB: b.dataset,
                PairA: a.pairID,
                PairB: b.pairID,
                ReportA: a.report.id,
                ReportB: b.report.id,
                CategoryA: a.report.category_name,
                CategoryB: b.report.category_name,
                LanguageA: a.report.language,
                LanguageB: b.report.language,
                Jaccard: Number(similarity.toFixed(4)),
                Location: location.hasConflict
                    ? "Conflict"
                    : location.exactMatch
                        ? "Exact"
                        : "Incomplete"
            });
        }
    }

    assert.deepEqual(comparisons, {
        WithinPair: 30,
        ActiveCrossPair: 1740,
        ActiveVsMain: 18000,
        ActiveVsInsufficient: 3600
    });

    const totalComparisons = Object.values(comparisons)
        .reduce((sum, count) => sum + count, 0);

    assert.equal(totalComparisons, 23370);

    for (const field of ["title", "description"]) {
        const counts = independentCounts[field];

        assert.equal(counts.Attempted, totalComparisons);

        assert.equal(
            counts.Attempted,
            counts.Comparable + counts.NotComparable
        );

        assert.equal(
            counts.Comparable,
            counts.Exact +
            counts.HighOverlap +
            counts.NoMatch
        );

        for (const [group, expected] of
            Object.entries(comparisons)) {

            const groupCounts =
                independentGroups[`${group}:${field}`];

            assert.equal(groupCounts.Attempted, expected);

            assert.equal(
                groupCounts.Attempted,
                groupCounts.Comparable +
                groupCounts.NotComparable
            );

            assert.equal(
                groupCounts.Comparable,
                groupCounts.Exact +
                groupCounts.HighOverlap +
                groupCounts.NoMatch
            );
        }
    }

    assert.equal(
        independentOverlaps.length,
        independentCounts.title.Exact +
        independentCounts.title.HighOverlap +
        independentCounts.description.Exact +
        independentCounts.description.HighOverlap
    );

    function comparisonKey(item) {
        return JSON.stringify([
            item.ReportA,
            item.ReportB
        ].sort());
    }

    const combinedOverlapKeys = new Set(
        overlaps.map(comparisonKey)
    );

    const independentOnlyOverlaps =
        independentOverlaps.filter(
            item => !combinedOverlapKeys.has(
                comparisonKey(item)
            )
        );

    const independentOnlyReportPairs = new Set(
        independentOnlyOverlaps.map(comparisonKey)
    );

    const independentLocationCounts = {};

    for (const item of independentOverlaps) {
        increment(
            independentLocationCounts,
            item.Location
        );
    }


    for (const dataset of datasets) {
        assert.equal(fingerprint(dataset.pairs), dataset.hash);
    }

    console.log("\nDATASET FINGERPRINTS");
    console.table(datasets.map(dataset => ({
        Version: dataset.version,
        Pairs: dataset.count,
        SHA256: dataset.hash
    })));

    console.log("\nCATEGORY DISTRIBUTION");
    console.table(distribution(active, "category"));

    console.log("\nLANGUAGE COMBINATION DISTRIBUTION");
    console.table(distribution(active, "languageCombination"));

    console.log("\nLANGUAGE DISTRIBUTION BY REPORT ROLE");
    console.table(roleLanguages);

    console.log("\nSCENARIO DISTRIBUTION");
    console.table(distribution(active, "scenario"));

    console.log("\nLOCATION DISTRIBUTION");
    console.table(locationCounts);

    console.log("\nPAIR DETAILS");
    console.table(pairDetails);

    console.log("\nCOMPARISON COUNTS");
    console.table(comparisons);

    console.log("\nCOMBINED-TEXT OVERLAP FINDINGS");
    console.log(JSON.stringify(overlaps, null, 2));

    console.log("\nSTRUCTURAL REVIEW FLAGS");
    console.log(JSON.stringify(flags, null, 2));

    console.log("\nINDEPENDENT FIELD COMPARISON COUNTS");
    console.table(independentCounts);

    console.log("\nINDEPENDENT COMPARISONS BY GROUP");
    console.table(independentGroups);

    console.log("\nINDEPENDENT FIELD OVERLAP FINDINGS");
    console.log(JSON.stringify(independentOverlaps, null, 2));

    console.log("\nINDEPENDENT-ONLY OVERLAP FINDINGS");
    console.log(JSON.stringify(independentOnlyOverlaps, null, 2));

    console.log("\nINDEPENDENT OVERLAP LOCATION DISTRIBUTION");
    console.table(independentLocationCounts);

    const allPairEntries = datasets.flatMap(
        dataset => dataset.pairs.map(pair => ({
            dataset: dataset.version,
            pair
        }))
    );

    const repeatedReportGroups = collectSignatureGroups(
        reports,
        item => createAuditReportSignature(item.report)
    );

    const activeRepeatedReportGroups =
        repeatedReportGroups.filter(group =>
            group.some(item =>
                item.dataset === activeStatusDatasetVersion
            )
        );

    const orderedPairGroups = collectSignatureGroups(
        allPairEntries,
        item => createAuditPairSignature(item.pair)
    );

    const unorderedPairGroups = collectSignatureGroups(
        allPairEntries,
        item => createAuditPairSignature(item.pair, true)
    );

    const activeOrderedPairGroups =
        orderedPairGroups.filter(group =>
            group.some(item =>
                item.dataset === activeStatusDatasetVersion
            )
        );

    const activeUnorderedPairGroups =
        unorderedPairGroups.filter(group =>
            group.some(item =>
                item.dataset === activeStatusDatasetVersion
            )
        );

    const reversedPairMatches = [];

    for (const group of activeUnorderedPairGroups) {
        for (let i = 0; i < group.length; i++) {
            for (let j = i + 1; j < group.length; j++) {
                const a = group[i];
                const b = group[j];

                if (
                    a.dataset !== activeStatusDatasetVersion &&
                    b.dataset !== activeStatusDatasetVersion
                ) {
                    continue;
                }

                if (
                    createAuditPairSignature(a.pair) !==
                    createAuditPairSignature(b.pair)
                ) {
                    reversedPairMatches.push({
                        DatasetA: a.dataset,
                        DatasetB: b.dataset,
                        PairA: a.pair.id,
                        PairB: b.pair.id,
                        ProposedDuplicateA:
                            a.pair.expectedDuplicate,
                        ProposedDuplicateB:
                            b.pair.expectedDuplicate
                    });
                }
            }
        }
    }

    const conflictingLabelGroups =
        activeUnorderedPairGroups.filter(group =>
            new Set(group.map(item =>
                item.pair.expectedDuplicate
            )).size > 1
        );

    function describePairGroups(groups) {
        return groups.map(group =>
            group.map(item => ({
                Dataset: item.dataset,
                PairID: item.pair.id,
                ProposedDuplicate:
                    item.pair.expectedDuplicate
            }))
        );
    }

    console.log("\nRAW UNICODE FINDINGS");
    console.log(JSON.stringify(unicodeFindings, null, 2));

    console.log("\nACTIVE-STATUS REPEATED REPORT GROUPS");
    console.log(JSON.stringify(
        activeRepeatedReportGroups.map(group =>
            group.map(item => ({
                Dataset: item.dataset,
                PairID: item.pairID,
                ReportID: item.report.id,
                Status: item.report.status
            }))
        ),
        null,
        2
    ));

    console.log("\nACTIVE-STATUS ORDERED PAIR GROUPS");
    console.log(JSON.stringify(
        describePairGroups(activeOrderedPairGroups),
        null,
        2
    ));

    console.log("\nACTIVE-STATUS UNORDERED PAIR GROUPS");
    console.log(JSON.stringify(
        describePairGroups(activeUnorderedPairGroups),
        null,
        2
    ));

    console.log("\nREVERSED PAIR MATCHES");
    console.log(JSON.stringify(
        reversedPairMatches,
        null,
        2
    ));

    console.log("\nCONFLICTING PROPOSED LABEL GROUPS");
    console.log(JSON.stringify(
        describePairGroups(conflictingLabelGroups),
        null,
        2
    ));


    // EXACT OVERLAP BASELINE ASSERTIONS
    // Version-specific lexical screening baseline.
    // These assertions do not establish incident identity.

    const expectedCombinedBaseline = [
        [
            "DUP-AS-012-A",
            "DUP-PL-008-A",
            0.9
        ]
    ];

    const expectedDescriptionBaseline = [
        [
            "DUP-AS-004-B",
            "DUP-EL-006-A",
            0.875,
            ["room"]
        ],
        [
            "DUP-AS-012-A",
            "DUP-PL-008-A",
            0.9,
            ["building", "floor", "room"]
        ],
        [
            "DUP-AS-030-A",
            "DUP-OT-016-B",
            0.875,
            ["floor", "room"]
        ]
    ];

    function baselineSort(records) {
        return records.map(record => JSON.stringify(record)).sort();
    }

    function combinedBaselineRecord(item) {
        assert.equal(item.Group, "ActiveVsMain");
        assert.equal(item.MatchType, "HighOverlap");
        assert.equal(item.Location, "Conflict");

        return [
            ...[item.ReportA, item.ReportB].sort(),
            item.Jaccard
        ];
    }

    function independentBaselineRecord(item) {
        assert.equal(item.Field, "description");
        assert.equal(item.Group, "ActiveVsMain");
        assert.equal(item.MatchType, "HighOverlap");
        assert.equal(item.Location, "Conflict");
        assert.equal(item.LocationScore, 0);

        return [
            ...[item.ReportA, item.ReportB].sort(),
            item.Jaccard,
            [...item.ConflictingFields].sort()
        ];
    }

    assert.deepEqual(
        baselineSort(overlaps.map(combinedBaselineRecord)),
        baselineSort(expectedCombinedBaseline),
        "Combined overlap baseline changed"
    );

    assert.deepEqual(
        baselineSort(
            independentOverlaps.map(independentBaselineRecord)
        ),
        baselineSort(expectedDescriptionBaseline),
        "Independent overlap baseline changed"
    );

    assert.deepEqual(
        baselineSort(
            independentOnlyOverlaps.map(independentBaselineRecord)
        ),
        baselineSort([
            expectedDescriptionBaseline[0],
            expectedDescriptionBaseline[2]
        ]),
        "Independent-only overlap baseline changed"
    );

    assert.equal(independentOnlyReportPairs.size, 2);

    console.log("\nEXACT OVERLAP BASELINE ASSERTIONS");
    console.log("PASS: Exact combined overlap set");
    console.log("PASS: Exact description overlap set");
    console.log("PASS: Zero title overlap findings");
    console.log("PASS: Exact independent-only overlap set");
    console.log("PASS: Expected similarity and location conflicts");

    console.log("\nACTIVE-STATUS EXTENDED AUDIT SUMMARY");

    console.table({
        DatasetVersion: activeStatusDatasetVersion,
        DatasetFingerprintsVerified: 3,
        ActiveStatusPairs: active.length,
        ActiveStatusReports: active.length * 2,
        CombinedUniquePairIDs: pairIDs.size,
        CombinedUniqueReportIDs: reportIDs.size,
        ProposedDuplicates: 15,
        ProposedNonDuplicates: 15,
        LocationIdempotenceChecks: idempotenceChecks,
        TotalComparisons: totalComparisons,
        ExactCombinedTextMatches: overlaps.filter(
            item => item.MatchType === "Exact"
        ).length,
        HighCombinedTextOverlaps: overlaps.filter(
            item => item.MatchType === "HighOverlap"
        ).length,
        StructuralReviewFlags: flags.length,
        IndependentTitleScreeningPerformed: true,
        IndependentDescriptionScreeningPerformed: true,
        IndependentFieldComparisonAttempts:
            independentCounts.title.Attempted +
            independentCounts.description.Attempted,
        ComparableTitleComparisons:
            independentCounts.title.Comparable,
        NonComparableTitleComparisons:
            independentCounts.title.NotComparable,
        ExactTitleMatches:
            independentCounts.title.Exact,
        HighTitleOverlaps:
            independentCounts.title.HighOverlap,
        ComparableDescriptionComparisons:
            independentCounts.description.Comparable,
        NonComparableDescriptionComparisons:
            independentCounts.description.NotComparable,
        ExactDescriptionMatches:
            independentCounts.description.Exact,
        HighDescriptionOverlaps:
            independentCounts.description.HighOverlap,
        IndependentFieldOverlapRecords:
            independentOverlaps.length,
        IndependentOnlyOverlapRecords:
            independentOnlyOverlaps.length,
        IndependentOnlyUniqueReportPairs:
            independentOnlyReportPairs.size,
        ExtendedUnicodeAuditPerformed: true,
        UnicodeDatasetsScreened: datasets.length,
        UnicodeIntegrityFindings: unicodeFindings.length,
        ExtendedSignatureAuditPerformed: true,
        StatusIndependentReportSignatures: reports.length,
        OrderedPairSignatures: allPairEntries.length,
        UnorderedPairSignatures: allPairEntries.length,
        CombinedRepeatedReportGroups:
            repeatedReportGroups.length,
        ActiveRepeatedReportGroups:
            activeRepeatedReportGroups.length,
        CombinedOrderedPairGroups:
            orderedPairGroups.length,
        CombinedUnorderedPairGroups:
            unorderedPairGroups.length,
        ActiveOrderedPairGroups:
            activeOrderedPairGroups.length,
        ActiveUnorderedPairGroups:
            activeUnorderedPairGroups.length,
        ActiveReversedPairMatches:
            reversedPairMatches.length,
        ActiveConflictingLabelGroups:
            conflictingLabelGroups.length,
        DatasetModified: false,
        HumanReviewCompleted: false,
        EvaluationAuthorized: false
    });

    console.log("\nACTIVE-STATUS EXTENDED INTEGRITY AUDIT COMPLETED");
}

if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    runActiveStatusAudit();
}
