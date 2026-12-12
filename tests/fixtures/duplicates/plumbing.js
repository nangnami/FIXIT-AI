function pair(
    number,
    languageA,
    languageB,
    descriptionA,
    descriptionB,
    expectedDuplicate,
    scenario,
    changesA = {},
    changesB = {},
    incidentContext = ""
) {
    const id = `DUP-PL-${String(number).padStart(3, "0")}`;

    const defaults = {
        title: "",
        building: "Science Building",
        floor: "1st Floor",
        room: "Room 105",
        category_name: "Plumbing",
        ai_category_name: null,
        status: "Pending"
    };

    return {
        id,
        category: "Plumbing",
        languageCombination: `${languageA}-${languageB}`,
        expectedDuplicate,
        scenario,
        incidentContext,
        source: "synthetic-ai-generated",
        labelReviewStatus: "Pending",

        reportA: {
            ...defaults,
            id: `${id}-A`,
            report_number: `${id}-A`,
            language: languageA,
            description: descriptionA,
            ...changesA
        },

        reportB: {
            ...defaults,
            id: `${id}-B`,
            report_number: `${id}-B`,
            language: languageB,
            description: descriptionB,
            ...changesB
        }
    };
}

export const plumbingDuplicatePairs = [

    // English - English

    pair(
        1, "en", "en",
        "The faucet beside the laboratory entrance keeps dripping.",
        "The faucet beside the laboratory entrance keeps dripping.",
        true, "identical-description"
    ),

    pair(
        2, "en", "en",
        "Water collects underneath the laboratory sink.",
        "The pipe below the laboratory basin is leaking onto the floor.",
        true, "paraphrase",
        {}, {},
        "Both reports describe the same leaking sink pipe."
    ),

    pair(
        3, "en", "en",
        "The toilet does not flush properly.",
        "The toilet does not flush properly.",
        false, "different-room",
        {},
        { room: "Room 106" }
    ),

    pair(
        4, "en", "en",
        "The left sink has a blocked drain.",
        "The right sink has a blocked drain.",
        false, "different-asset-same-room"
    ),

    pair(
        5, "en", "en",
        "The laboratory faucet has no water supply.",
        "The laboratory faucet has no water supply.",
        false, "recurrence-after-resolution",
        {},
        { status: "Resolved" },
        "Report B was repaired successfully before a new failure reported in A."
    ),

    // Cebuano - Cebuano

    pair(
        6, "ceb", "ceb",
        "Nagtulo ang gripo duol sa pultahan.",
        "Ang gripo dapit sa pultahan sige og tulo.",
        true, "paraphrase"
    ),

    pair(
        7, "ceb", "ceb",
        "Dili mohubas ang tubig sa lababo.",
        "Nagpundo ang tubig sa lababo kay dili moagas paubos.",
        true, "paraphrase"
    ),

    pair(
        8, "ceb", "ceb",
        "Naay tubig nga nagtulo gikan sa tubo ilalom sa lababo.",
        "Ang tubo sa ilalom sa lababo naay tagas.",
        true, "missing-room",
        {},
        { room: null },
        "Both reporters observed the same leaking pipe."
    ),

    pair(
        9, "ceb", "ceb",
        "Walay agas ang tubig sa gripo.",
        "Walay agas ang tubig sa gripo.",
        false, "different-floor",
        {},
        { floor: "2nd Floor" }
    ),

    pair(
        10, "ceb", "ceb",
        "Barado ang lababo sa wala.",
        "Barado ang lababo sa tuo.",
        false, "different-asset-same-room"
    ),

    // Mixed - Mixed

    pair(
        11, "mixed", "mixed",
        "Ang faucet near the entrance kay leaking.",
        "Leaking ang faucet near the entrance.",
        true, "word-order"
    ),

    pair(
        12, "mixed", "mixed",
        "Ang drain sa laboratory sink kay clogged.",
        "Barado ang laboratory sink drain.",
        true, "alternative-location-format",
        {},
        {
            building: "Science Bldg.",
            floor: "Floor 1",
            room: "105"
        }
    ),

    pair(
        13, "mixed", "mixed",
        "Ang toilet sa first cubicle kay dili mo-flush.",
        "Ang toilet sa second cubicle kay dili mo-flush.",
        false, "different-asset-same-room"
    ),

    pair(
        14, "mixed", "mixed",
        "Walay water supply ang faucet near the door.",
        "Naay water supply ang faucet near the door pero clogged ang sink drain.",
        false, "negation-and-different-problem"
    ),

    pair(
        15, "mixed", "mixed",
        "Leaking ang water pipe under the sink.",
        "Leaking ang water pipe under the sink.",
        false, "different-building",
        {},
        { building: "Engineering Building" }
    ),

    // English - Cebuano

    pair(
        16, "en", "ceb",
        "The faucet beside the window cannot be closed completely.",
        "Dili masirado og tarong ang gripo duol sa bintana.",
        true, "cross-language"
    ),

    pair(
        17, "en", "ceb",
        "The toilet tank keeps filling without stopping.",
        "Sige lang og sulod ang tubig sa tangke sa kasilyas.",
        true, "cross-language-paraphrase"
    ),

    pair(
        18, "en", "ceb",
        "Water is leaking from the pipe behind the toilet.",
        "Naay tagas ang tubo sa likod sa kasilyas.",
        true, "category-disagreement",
        {},
        { category_name: "Others" }
    ),

    pair(
        19, "en", "ceb",
        "The sink drain is blocked.",
        "Barado ang agianan sa tubig sa lababo.",
        false, "different-room",
        {},
        { room: "Room 108" }
    ),

    pair(
        20, "en", "ceb",
        "The faucet on the left side is leaking.",
        "Nagtulo ang gripo sa tuo.",
        false, "different-asset-same-room"
    ),

    // English - Mixed

    pair(
        21, "en", "mixed",
        "The water pressure at the laboratory faucet is unusually low.",
        "Hinay kaayo ang water pressure sa laboratory faucet.",
        true, "cross-language"
    ),

    pair(
        22, "en", "mixed",
        "The floor drain beside the sink is blocked.",
        "Clogged ang floor drain beside the sink.",
        true, "ai-category-fallback",
        {},
        {
            category_name: null,
            ai_category_name: "Plumbing"
        }
    ),

    pair(
        23, "en", "mixed",
        "The faucet near the entrance is leaking.",
        "Leaking ang faucet near the entrance.",
        false, "different-floor",
        {},
        { floor: "3rd Floor" }
    ),

    pair(
        24, "en", "mixed",
        "The toilet tank has a leaking pipe.",
        "Leaking ang water pipe under the laboratory sink.",
        false, "different-asset-same-room"
    ),

    pair(
        25, "en", "mixed",
        "The sink drain is blocked.",
        "Loose ang faucet handle sa sink.",
        false, "different-plumbing-problem"
    ),

    // Cebuano - Mixed

    pair(
        26, "ceb", "mixed",
        "Dili moagas ang tubig sa gripo duol sa bintana.",
        "Walay water supply ang faucet near the window.",
        true, "cross-language"
    ),

    pair(
        27, "ceb", "mixed",
        "Nag-awas ang tubig gikan sa kasilyas.",
        "Nag-overflow ang tubig sa toilet.",
        true, "missing-building",
        {},
        { building: null },
        "Both reports refer to the same toilet overflow."
    ),

    pair(
        28, "ceb", "mixed",
        "Nagtulo ang tubo sa ilalom sa lababo.",
        "Leaking ang pipe under the sink.",
        true, "missing-floor",
        {},
        { floor: null },
        "Both reports describe the same leaking pipe."
    ),

    pair(
        29, "ceb", "mixed",
        "Guba ang gripo sa atubangan.",
        "Guba ang faucet at the back.",
        false, "different-asset-same-room"
    ),

    pair(
        30, "ceb", "mixed",
        "Dili mohubas ang tubig sa lababo.",
        "Dili mo-flush ang toilet.",
        false, "different-plumbing-problem"
    )
];