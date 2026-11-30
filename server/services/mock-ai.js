// ===================================
// FIXIT AI - MOCK CLASSIFICATION
// ===================================

const categoryRules = {

    Electrical: [
        "electrical",
        "electric",
        "wiring",
        "wire",
        "outlet",
        "socket",
        "switch",
        "light",
        "bulb",
        "fan",
        "power",
        "circuit",
        "breaker"
    ],

    Plumbing: [
        "plumbing",
        "faucet",
        "water",
        "pipe",
        "leak",
        "toilet",
        "sink",
        "drain",
        "restroom",
        "clogged",
        "overflow"
    ],

    Furniture: [
        "chair",
        "desk",
        "table",
        "cabinet",
        "furniture",
        "bench",
        "shelf",
        "locker",
        "seat"
    ],

    Structural: [
        "wall",
        "ceiling",
        "roof",
        "window",
        "door",
        "floor",
        "crack",
        "stairs",
        "railing",
        "foundation",
        "structural"
    ]

};

// ===================================
// PRIORITY RULES
// ===================================

const highPriorityKeywords = [
    "exposed wiring",
    "exposed wire",
    "electrical shock",
    "sparking",
    "smoke",
    "burning smell",
    "fire hazard",
    "flooding",
    "major leak",
    "burst pipe",
    "large crack",
    "collapse",
    "falling ceiling",
    "unstable railing",
    "safety hazard",
    "dangerous"
];

const mediumPriorityKeywords = [
    "not working",
    "not functioning",
    "leaking",
    "continuous leak",
    "clogged",
    "overflow",
    "damaged window",
    "broken door",
    "power outage",
    "unusable",
    "disruption"
];

// ===================================
// KEYWORD MATCHING
// ===================================

function normalizeText(value) {

    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

}

function containsKeyword(text, keyword) {

    return ` ${text} `.includes(
        ` ${normalizeText(keyword)} `
    );

}

// ===================================
// CLASSIFY CATEGORY
// ===================================

function classifyCategory(title, description) {

    let bestCategory = "Others";

    let highestScore = 0;

    for (const [category, keywords]
        of Object.entries(categoryRules)) {

        let score = 0;

        for (const keyword of keywords) {

            if (containsKeyword(title, keyword)) {

                score += 3;

            }

            if (containsKeyword(description, keyword)) {

                score += 1;

            }

        }

        if (score > highestScore) {

            highestScore = score;

            bestCategory = category;

        }

    }

    return bestCategory;

}

// ===================================
// CLASSIFY PRIORITY
// ===================================

function classifyPriority(text) {

    const highMatch = highPriorityKeywords.find(
        keyword => containsKeyword(text, keyword)
    );

    if (highMatch) {

        return {
            priority: "High",
            matchedKeyword: highMatch
        };

    }

    const mediumMatch = mediumPriorityKeywords.find(
        keyword => containsKeyword(text, keyword)
    );

    if (mediumMatch) {

        return {
            priority: "Medium",
            matchedKeyword: mediumMatch
        };

    }

    return {
        priority: "Low",
        matchedKeyword: null
    };

}

// ===================================
// GENERATE EXPLANATION
// ===================================

function generateReason(category, priority) {

    const categoryReasons = {

        Electrical:
            "The report contains terms associated with electrical equipment or systems.",

        Plumbing:
            "The report contains terms associated with water supply, drainage, or plumbing fixtures.",

        Furniture:
            "The reported concern appears to involve campus furniture.",

        Structural:
            "The report contains terms associated with building components or facilities.",

        Others:
            "The report does not clearly match the available maintenance categories."

    };

    const priorityReasons = {

        High:
            "Potential safety-related keywords were detected. Prompt assessment by qualified maintenance personnel is recommended.",

        Medium:
            "The reported issue may affect normal facility operations and requires timely maintenance review.",

        Low:
            "No configured urgent keywords were detected. Maintenance staff must still assess the actual severity."

    };

    return (
        "[MOCK AI - Rule-based simulation] " +
        categoryReasons[category] +
        " " +
        priorityReasons[priority]
    );

}

// ===================================
// MAIN CLASSIFICATION FUNCTION
// ===================================

export function analyzeMaintenanceReport(report) {

    const title = normalizeText(report.title);

    const description =
        normalizeText(report.description);

    if (!title || !description) {

        throw new Error(
            "Report title and description are required."
        );

    }

    const combinedText =
        `${title} ${description}`;

    const category = classifyCategory(
        title,
        description
    );

    const priorityResult =
        classifyPriority(combinedText);

    const priority = priorityResult.priority;

    return {

        category,

        priority,

        reason: generateReason(
            category,
            priority
        ),

        provider: "mock"

    };

}