const RULES = [
    {
        label: "Potential electrical hazard",
        keywords: [
            "electric shock", "electrical sparks",
            "exposed live wire", "nakuryente",
            "nag spark", "nag sparks"
        ],
        weight: 3
    },
    {
        label: "Potential fire or smoke hazard",
        keywords: [
            "fire", "smoke", "burning smell",
            "aso", "sunog"
        ],
        weight: 3
    },
    {
        label: "Potential flooding",
        keywords: [
            "flooding", "burst pipe",
            "baha", "nagbaha"
        ],
        weight: 3
    },
    {
        label: "Potential structural hazard",
        keywords: [
            "collapsing ceiling", "falling ceiling",
            "falling debris", "nahugno"
        ],
        weight: 3
    },
    {
        label: "Urgent maintenance request",
        keywords: [
            "urgent", "emergency", "asap",
            "delikado", "peligro"
        ],
        weight: 2
    },
    {
        label: "Facility disruption",
        keywords: [
            "no water", "power outage", "unusable",
            "walay tubig", "walay kuryente"
        ],
        weight: 2
    }
];

function normalize(text) {
    return String(text || "")
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

export function assessPriority(report, predictedPriority) {
    const levels = {
        Low: 0,
        Medium: 1,
        High: 2
    };

    if (!Object.hasOwn(levels, predictedPriority)) {
        throw new Error("Invalid predicted priority.");
    }

    const text = " " + normalize(
        String(report.title || "") + " " +
        String(report.description || "")
    ) + " ";

    const matches = RULES.filter(rule =>
        rule.keywords.some(keyword =>
            text.includes(" " + normalize(keyword) + " ")
        )
    );

    const urgencyScore = matches.reduce(
        (sum, rule) => sum + rule.weight,
        0
    );

    const ruleLevel =
        urgencyScore >= 3 ? 2 :
        urgencyScore >= 2 ? 1 : 0;

    const finalLevel = Math.max(
        levels[predictedPriority],
        ruleLevel
    );

    const priority = ["Low", "Medium", "High"][finalLevel];

    return {
        priority,
        basePriority: predictedPriority,
        urgencyScore,
        indicators: matches.map(rule => rule.label),
        escalated: priority !== predictedPriority,
        requiresHumanVerification: true
    };
}
