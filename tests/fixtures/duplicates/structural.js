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
    const id = `DUP-ST-${String(number).padStart(3, "0")}`;

    const defaults = {
        title: "",
        building: "Technology Building",
        floor: "2nd Floor",
        room: "Room 208",
        category_name: "Structural",
        ai_category_name: null,
        status: "Pending"
    };

    return {
        id,
        category: "Structural",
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

export const structuralDuplicatePairs = [

    // English - English: 2 duplicate, 3 non-duplicate

    pair(1, "en", "en",
        "There is a long crack in the wall beside the entrance.",
        "There is a long crack in the wall beside the entrance.",
        true, "identical-description"
    ),

    pair(2, "en", "en",
        "The classroom door scrapes against the floor when opened.",
        "The entrance door gets stuck because its bottom edge touches the floor.",
        true, "paraphrase",
        {}, {},
        "Both reports describe the same misaligned classroom door."
    ),

    pair(3, "en", "en",
        "The ceiling panel above the whiteboard is damaged.",
        "The ceiling panel above the whiteboard is damaged.",
        false, "different-room",
        {},
        { room: "Room 209" }
    ),

    pair(4, "en", "en",
        "The window on the left side has cracked glass.",
        "The window on the right side has cracked glass.",
        false, "different-asset-same-room"
    ),

    pair(5, "en", "en",
        "The floor tile beside the entrance is loose.",
        "The floor tile beside the entrance is loose.",
        false, "recurrence-after-resolution",
        {},
        { status: "Resolved" },
        "Report B was repaired before the tile became loose again in report A."
    ),

    // Cebuano - Cebuano: 3 duplicate, 2 non-duplicate

    pair(6, "ceb", "ceb",
        "Naay liki sa dingding duol sa bintana.",
        "Ang dingding dapit sa bintana adunay liki.",
        true, "paraphrase"
    ),

    pair(7, "ceb", "ceb",
        "Dili masirado og tarong ang pultahan sa classroom.",
        "Ang pultahan sa classroom dili na mosira og tarong.",
        true, "word-order"
    ),

    pair(8, "ceb", "ceb",
        "Natangtang ang usa ka tile sa salog duol sa pultahan.",
        "Ang tile sa salog dapit sa pultahan natangtang.",
        true, "missing-room",
        {},
        { room: null },
        "Both reports describe the same detached floor tile."
    ),

    pair(9, "ceb", "ceb",
        "Naay liki sa kisame sa classroom.",
        "Naay liki sa kisame sa classroom.",
        false, "different-floor",
        {},
        { floor: "3rd Floor" }
    ),

    pair(10, "ceb", "ceb",
        "Nabuak ang bildo sa bintana sa atubangan.",
        "Nabuak ang bildo sa bintana sa likod.",
        false, "different-asset-same-room"
    ),

    // Mixed - Mixed: 2 duplicate, 3 non-duplicate

    pair(11, "mixed", "mixed",
        "Ang ceiling panel near the entrance kay damaged.",
        "Damaged ang ceiling panel near the entrance.",
        true, "word-order"
    ),

    pair(12, "mixed", "mixed",
        "Naay crack sa wall beside the whiteboard.",
        "Liki ang wall near the whiteboard.",
        true, "alternative-location-format",
        {},
        {
            building: "Technology Bldg.",
            floor: "Floor 2",
            room: "208"
        }
    ),

    pair(13, "mixed", "mixed",
        "Loose ang floor tile near the door.",
        "Loose ang floor tile near the window.",
        false, "different-asset-same-room"
    ),

    pair(14, "mixed", "mixed",
        "Dili ma-close ang classroom door.",
        "Ma-close ra ang classroom door pero cracked ang window glass.",
        false, "negation-and-different-problem"
    ),

    pair(15, "mixed", "mixed",
        "Naay damaged ceiling panel sa classroom.",
        "Naay damaged ceiling panel sa classroom.",
        false, "different-building",
        {},
        { building: "Engineering Building" }
    ),

    // English - Cebuano: 3 duplicate, 2 non-duplicate

    pair(16, "en", "ceb",
        "The glass of the window beside the door is cracked.",
        "Naay liki ang bildo sa bintana duol sa pultahan.",
        true, "cross-language"
    ),

    pair(17, "en", "ceb",
        "The plaster on the wall behind the whiteboard is peeling off.",
        "Nangatangtang ang palitada sa dingding sa likod sa pisara.",
        true, "cross-language-paraphrase"
    ),

    pair(18, "en", "ceb",
        "The entrance door has a damaged hinge.",
        "Guba ang bisagra sa pultahan sa entrada.",
        true, "category-disagreement",
        {},
        { category_name: "Furniture" }
    ),

    pair(19, "en", "ceb",
        "The classroom floor has a cracked tile.",
        "Naay nabuak nga tile sa salog sa classroom.",
        false, "different-room",
        {},
        { room: "Room 210" }
    ),

    pair(20, "en", "ceb",
        "The wall on the left side has a crack.",
        "Naay liki sa dingding sa tuo.",
        false, "different-asset-same-room"
    ),

    // English - Mixed: 2 duplicate, 3 non-duplicate

    pair(21, "en", "mixed",
        "The door frame beside the entrance is damaged.",
        "Guba ang door frame sa entrance.",
        true, "cross-language"
    ),

    pair(22, "en", "mixed",
        "The ceiling panel above the teacher's desk is loose.",
        "Loose ang ceiling panel above the teacher's desk.",
        true, "ai-category-fallback",
        {},
        {
            category_name: null,
            ai_category_name: "Structural"
        }
    ),

    pair(23, "en", "mixed",
        "The classroom window has a damaged frame.",
        "Damaged ang classroom window frame.",
        false, "different-floor",
        {},
        { floor: "4th Floor" }
    ),

    pair(24, "en", "mixed",
        "The floor tile beside the entrance is cracked.",
        "Cracked ang wall beside the entrance.",
        false, "different-asset-same-room"
    ),

    pair(25, "en", "mixed",
        "The classroom door cannot be opened properly.",
        "Nag-peel off ang paint sa classroom wall.",
        false, "different-structural-problem"
    ),

    // Cebuano - Mixed: 3 duplicate, 2 non-duplicate

    pair(26, "ceb", "mixed",
        "Naay liki sa salog duol sa pultahan.",
        "Naay crack sa floor near the door.",
        true, "cross-language"
    ),

    pair(27, "ceb", "mixed",
        "Natangtang ang palitada sa dingding duol sa bintana.",
        "Nag-peel off ang wall plaster near the window.",
        true, "missing-building",
        {},
        { building: null },
        "Both reports describe the same damaged wall surface."
    ),

    pair(28, "ceb", "mixed",
        "Dili maablihan ang bintana duol sa pisara.",
        "Dili ma-open ang window beside the whiteboard.",
        true, "missing-floor",
        {},
        { floor: null },
        "Both reports describe the same jammed window."
    ),

    pair(29, "ceb", "mixed",
        "Guba ang bisagra sa pultahan sa atubangan.",
        "Damaged ang door hinge sa back entrance.",
        false, "different-asset-same-room"
    ),

    pair(30, "ceb", "mixed",
        "Naay liki sa kisame sa classroom.",
        "Loose ang floor tiles sa classroom.",
        false, "different-structural-problem"
    )
];