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
    const id = `DUP-OT-${String(number).padStart(3, "0")}`;

    const defaults = {
        title: "",
        building: "Administration Building",
        floor: "1st Floor",
        room: "Room 103",
        category_name: "Others",
        ai_category_name: null,
        status: "Pending"
    };

    return {
        id,
        category: "Others",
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

export const othersDuplicatePairs = [

    // English - English: 3 duplicate, 2 non-duplicate

    pair(1, "en", "en",
        "The waste bin beside the entrance is overflowing.",
        "The waste bin beside the entrance is overflowing.",
        true, "identical-description"
    ),

    pair(2, "en", "en",
        "There are ants gathering around the window.",
        "A large group of ants has appeared near the window.",
        true, "paraphrase",
        {}, {},
        "Both reports describe the same ant infestation."
    ),

    pair(3, "en", "en",
        "The room identification sign beside the door is missing.",
        "The room number sign next to the entrance is missing.",
        true, "alternative-location-format",
        {},
        {
            building: "Administration Bldg.",
            floor: "Floor 1",
            room: "103"
        }
    ),

    pair(4, "en", "en",
        "The classroom waste bin is overflowing.",
        "The classroom waste bin is overflowing.",
        false, "different-room",
        {},
        { room: "Room 104" }
    ),

    pair(5, "en", "en",
        "The recycling bin beside the door is damaged.",
        "The general waste bin beside the door is damaged.",
        false, "different-asset-same-room"
    ),

    // Cebuano - Cebuano: 2 duplicate, 3 non-duplicate

    pair(6, "ceb", "ceb",
        "Puno na ang basurahan duol sa pultahan.",
        "Ang basurahan dapit sa pultahan napuno na.",
        true, "paraphrase"
    ),

    pair(7, "ceb", "ceb",
        "Daghan kaayong hulmigas duol sa bintana.",
        "Gipundokan og mga hulmigas ang dapit sa bintana.",
        true, "missing-room",
        {},
        { room: null },
        "Both reports describe the same ant infestation."
    ),

    pair(8, "ceb", "ceb",
        "Hugaw kaayo ang salog sa classroom.",
        "Hugaw kaayo ang salog sa classroom.",
        false, "different-floor",
        {},
        { floor: "2nd Floor" }
    ),

    pair(9, "ceb", "ceb",
        "Guba ang basurahan sa wala.",
        "Guba ang basurahan sa tuo.",
        false, "different-asset-same-room"
    ),

    pair(10, "ceb", "ceb",
        "Puno na ang basurahan duol sa pultahan.",
        "Walay sulod ang basurahan pero hugaw ang salog.",
        false, "negation-and-different-problem"
    ),

    // Mixed - Mixed: 3 duplicate, 2 non-duplicate

    pair(11, "mixed", "mixed",
        "Ang trash bin near the entrance kay overflowing.",
        "Overflowing ang trash bin near the entrance.",
        true, "word-order"
    ),

    pair(12, "mixed", "mixed",
        "Daghan og permanent marker stains sa whiteboard.",
        "Dili matangtang ang permanent marker stains sa whiteboard.",
        true, "paraphrase",
        {}, {},
        "Both reports refer to the same set of marker stains."
    ),

    pair(13, "mixed", "mixed",
        "Guba ang wall-mounted room identification sign.",
        "Damaged ang room identification sign nga naa sa wall.",
        true, "category-disagreement",
        {},
        { category_name: "Structural" }
    ),

    pair(14, "mixed", "mixed",
        "Missing ang label sa recycling bin.",
        "Missing ang label sa general waste bin.",
        false, "different-asset-same-room"
    ),

    pair(15, "mixed", "mixed",
        "Naay ant infestation near the window.",
        "Naay ant infestation near the window.",
        false, "recurrence-after-resolution",
        {},
        { status: "Resolved" },
        "The earlier infestation in B was cleared before a new infestation appeared in A."
    ),

    // English - Cebuano: 2 duplicate, 3 non-duplicate

    pair(16, "en", "ceb",
        "The waste bin beside the window is full.",
        "Puno na ang basurahan duol sa bintana.",
        true, "cross-language"
    ),

    pair(17, "en", "ceb",
        "The classroom has a persistent unpleasant smell.",
        "Dili mawala ang baho sulod sa classroom.",
        true, "cross-language-paraphrase",
        {}, {},
        "Both reports refer to the same ongoing odor incident."
    ),

    pair(18, "en", "ceb",
        "The classroom whiteboard has permanent stains.",
        "Naay mga mantsa sa pisara nga dili matangtang.",
        false, "different-building",
        {},
        { building: "Science Building" }
    ),

    pair(19, "en", "ceb",
        "The waste bin at the front has a damaged lid.",
        "Guba ang taklob sa basurahan sa likod.",
        false, "different-asset-same-room"
    ),

    pair(20, "en", "ceb",
        "There are insects gathering near the entrance.",
        "Hugaw kaayo ang pisara.",
        false, "different-miscellaneous-problem"
    ),

    // English - Mixed: 3 duplicate, 2 non-duplicate

    pair(21, "en", "mixed",
        "The room identification sign beside the door is unreadable.",
        "Dili na mabasa ang room identification sign beside the door.",
        true, "cross-language"
    ),

    pair(22, "en", "mixed",
        "The whiteboard has permanent ink stains on its left side.",
        "Naay permanent ink stains sa left side sa whiteboard.",
        true, "missing-floor",
        {},
        { floor: null },
        "Both reports refer to the same whiteboard stains."
    ),

    pair(23, "en", "mixed",
        "The recycling bin beside the entrance has a broken lid.",
        "Broken ang lid sa recycling bin beside the entrance.",
        true, "ai-category-fallback",
        {},
        {
            category_name: null,
            ai_category_name: "Others"
        }
    ),

    pair(24, "en", "mixed",
        "The classroom has an unpleasant smell.",
        "Naay unpleasant smell sa classroom.",
        false, "different-room",
        {},
        { room: "Room 106" },
        "The odors arise from separate incidents in separate rooms."
    ),

    pair(25, "en", "mixed",
        "The whiteboard at the front has permanent stains.",
        "Naay permanent stains sa whiteboard at the back.",
        false, "different-asset-same-room"
    ),

    // Cebuano - Mixed: 2 duplicate, 3 non-duplicate

    pair(26, "ceb", "mixed",
        "Daghan og hulmigas duol sa pultahan.",
        "Naay ant infestation near the door.",
        true, "cross-language"
    ),

    pair(27, "ceb", "mixed",
        "Nawala ang taklob sa basurahan duol sa bintana.",
        "Missing ang lid sa trash bin near the window.",
        true, "missing-building",
        {},
        { building: null },
        "Both reports describe the same waste bin."
    ),

    pair(28, "ceb", "mixed",
        "Puno na ang basurahan sa classroom.",
        "Overflowing ang trash bin sa classroom.",
        false, "different-floor",
        {},
        { floor: "3rd Floor" }
    ),

    pair(29, "ceb", "mixed",
        "Guba ang karatula sa atubangan.",
        "Damaged ang notice sign at the back.",
        false, "different-asset-same-room"
    ),

    pair(30, "ceb", "mixed",
        "Hugaw kaayo ang salog duol sa pultahan.",
        "Missing ang room identification sign near the door.",
        false, "different-miscellaneous-problem"
    )
];