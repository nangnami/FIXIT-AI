import { detectDuplicates } from "../ml/duplicates/duplicate-detector.js";
import { preprocessText } from "../ml/preprocessing/text-preprocessor.js";
import { TfidfVectorizer } from "../ml/features/tfidf.js";
import { cosineSimilarity } from "../ml/similarity/cosine-similarity.js";

const preprocessing = {
    normalizeVocabulary: true,
    removeStopWords: true,
    includeBigrams: false
};

function features(report) {
    return preprocessText(
        String(report.title || "") + " " +
        String(report.description || ""),
        preprocessing
    );
}

function normalizeReport(report, categoryMap) {
    const validCategories = [
        "Electrical", "Plumbing", "Furniture",
        "Structural", "Others"
    ];

    function category(id) {
        const name = categoryMap.get(id);
        return validCategories.includes(name) ? name : null;
    }

    return {
        ...report,
        id: report.report_id,
        category_name: category(report.category_id),
        ai_category_name: category(report.ai_category_id)
    };
}

export function findSimilarCases(target, reports) {
    const targetFeatures = features(target);

    if (new Set(targetFeatures).size < 2) {
        return [];
    }

    const eligible = reports
        .filter(report =>
            report.report_id !== target.report_id &&
            report.status === "Resolved" &&
            typeof report.resolution_notes === "string" &&
            report.resolution_notes.trim()
        )
        .map(report => ({
            report,
            tokens: features(report)
        }))
        .filter(item => new Set(item.tokens).size >= 2);

    if (!eligible.length) return [];

    const vectorizer = new TfidfVectorizer();

    const vectors = vectorizer.fitTransform([
        targetFeatures,
        ...eligible.map(item => item.tokens)
    ], { normalize: true });

    return eligible.map((item, index) => ({
        report_id: item.report.report_id,
        report_number: item.report.report_number,
        title: item.report.title,
        similarity: cosineSimilarity(
            vectors[0],
            vectors[index + 1]
        ),
        suggested_solution:
            item.report.resolution_notes
    }))
    .filter(item => item.similarity >= 0.40)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 3);
}

export async function getMaintenanceIntelligence(db, target) {
    const fields = [
        "report_id", "report_number", "title",
        "description", "building", "floor", "room",
        "status", "category_id", "ai_category_id"
    ].join(",");

    const [active, resolved, categories] =
        await Promise.all([
            db.from("maintenance_reports")
                .select(fields, { count: "exact" })
                .in("status", ["Pending", "In Progress"])
                .neq("report_id", target.report_id)
                .order("created_at", { ascending: false })
                .limit(300),

            db.from("maintenance_reports")
                .select(fields + ",resolution_notes", {
                    count: "exact"
                })
                .eq("status", "Resolved")
                .neq("report_id", target.report_id)
                .not("resolution_notes", "is", null)
                .order("created_at", { ascending: false })
                .limit(300),

            db.from("categories")
                .select("category_id,category_name")
        ]);

    for (const result of [active, resolved, categories]) {
        if (result.error) throw result.error;
    }

    const categoryMap = new Map(
        (categories.data || []).map(item => [
            item.category_id,
            item.category_name
        ])
    );

    const normalized = normalizeReport(
        target, categoryMap
    );

    const duplicates = detectDuplicates(
        normalized,
        (active.data || []).map(report =>
            normalizeReport(report, categoryMap)
        )
    );

    return {
        status: "Available",
        experimental: true,
        requires_human_verification: true,
        duplicate_status: duplicates.status,
        duplicate_reason: duplicates.reason,

        duplicate_candidates:
            duplicates.candidates.map(item => ({
                report_id: item.reportId,
                report_number: item.reportNumber,
                score: item.score,
                decision: item.decision,
                text_similarity: item.textSimilarity,
                location_similarity: item.locationSimilarity
            })),

        similar_cases: findSimilarCases(
            target, resolved.data || []
        ),

        search_scope: {
            active_reports: (active.data || []).length,
            resolved_reports: (resolved.data || []).length,
            active_truncated:
                active.count > (active.data || []).length,
            resolved_truncated:
                resolved.count > (resolved.data || []).length
        }
    };
}
