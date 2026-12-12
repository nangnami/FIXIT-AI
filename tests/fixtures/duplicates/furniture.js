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
    const id = `DUP-FU-${String(number).padStart(3, "0")}`;

    const defaults = {
        title: "",
        building: "Main Academic Building",
        floor: "3rd Floor",
        room: "Room 302",
        category_name: "Furniture",
        ai_category_name: null,
        status: "Pending"
    };

    return {
        id,
        category: "Furniture",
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

export const furnitureDuplicatePairs = [

    // English - English: 3 duplicate, 2 non-duplicate

    pair(1, "en", "en",
        "The teacher's desk has a loose front leg.",
        "The teacher's desk has a loose front leg.",
        true, "identical-description"
    ),

    pair(2, "en", "en",
        "The backrest of the chair beside the entrance is detached.",
        "The entrance-side chair has a broken back support.",
        true, "paraphrase",
        {}, {},
        "Both descriptions refer to the same damaged chair."
    ),

    pair(3, "en", "en",
        "The bottom drawer of the filing cabinet is stuck.",
        "The lowest drawer of the filing cabinet cannot be opened.",
        true, "alternative-location-format",
        {},
        {
            building: "Main Academic Bldg.",
            floor: "Floor 3",
            room: "302"
        }
    ),

    pair(4, "en", "en",
        "The teacher's table is unstable.",
        "The teacher's table is unstable.",
        false, "different-room",
        {},
        { room: "Room 303" }
    ),

    pair(5, "en", "en",
        "The chair in the first row has a cracked seat.",
        "The chair in the last row has a cracked seat.",
        false, "different-asset-same-room"
    ),

    // Cebuano - Cebuano: 2 duplicate, 3 non-duplicate

    pair(6, "ceb", "ceb",
        "Nabali ang tiil sa lamesa sa maestra.",
        "Ang lamesa sa maestra adunay nabali nga tiil.",
        true, "paraphrase"
    ),

    pair(7, "ceb", "ceb",
        "Natangtang ang sandigan sa lingkuranan duol sa pultahan.",
        "Ang lingkuranan dapit sa pultahan natangtang ang sandigan.",
        true, "missing-room",
        {},
        { room: null },
        "Both reporters observed the same chair."
    ),

    pair(8, "ceb", "ceb",
        "Guba ang kabinet sa classroom.",
        "Guba ang kabinet sa classroom.",
        false, "different-floor",
        {},
        { floor: "2nd Floor" }
    ),

    pair(9, "ceb", "ceb",
        "Nabuak ang lingkoranan sa wala.",
        "Nabuak ang lingkoranan sa tuo.",
        false, "different-asset-same-room"
    ),

    pair(10, "ceb", "ceb",
        "Dili masirado ang pultahan sa kabinet.",
        "Masirado ra ang pultahan sa kabinet pero guba ang kuptanan sa drawer.",
        false, "negation-and-different-problem"
    ),

    // Mixed - Mixed: 3 duplicate, 2 non-duplicate

    pair(11, "mixed", "mixed",
        "Ang chair beside the window kay broken ang backrest.",
        "Broken ang backrest sa chair beside the window.",
        true, "word-order"
    ),

    pair(12, "mixed", "mixed",
        "Ang teacher's desk kay loose ang front leg.",
        "Nag-uyog ang teacher's desk tungod sa loose nga front leg.",
        true, "paraphrase"
    ),

    pair(13, "mixed", "mixed",
        "Ang bookshelf near the door kay damaged ang bottom shelf.",
        "Guba ang bottom shelf sa bookshelf near the door.",
        true, "category-disagreement",
        {},
        { category_name: "Others" }
    ),

    pair(14, "mixed", "mixed",
        "Guba ang armrest sa first-row chair.",
        "Guba ang armrest sa second-row chair.",
        false, "different-asset-same-room"
    ),

    pair(15, "mixed", "mixed",
        "Loose ang leg sa teacher's table.",
        "Loose ang leg sa teacher's table.",
        false, "recurrence-after-resolution",
        {},
        { status: "Resolved" },
        "Report B was repaired successfully before the new incident in A."
    ),

    // English - Cebuano: 2 duplicate, 3 non-duplicate

    pair(16, "en", "ceb",
        "The wooden table beside the window has a broken leg.",
        "Nabali ang tiil sa kahoy nga lamesa duol sa bintana.",
        true, "cross-language"
    ),

    pair(17, "en", "ceb",
        "The cabinet door cannot be closed because its hinge is loose.",
        "Dili masirado ang pultahan sa kabinet kay luag ang bisagra.",
        true, "cross-language-paraphrase"
    ),

    pair(18, "en", "ceb",
        "The classroom chair has a broken seat.",
        "Nabuak ang lingkoranan sa classroom.",
        false, "different-building",
        {},
        { building: "Engineering Building" }
    ),

    pair(19, "en", "ceb",
        "The table at the front of the classroom is unstable.",
        "Nag-uyog ang lamesa sa likod sa classroom.",
        false, "different-asset-same-room"
    ),

    pair(20, "en", "ceb",
        "The cabinet has a damaged handle.",
        "Nabali ang tiil sa lingkuranan.",
        false, "different-furniture-problem"
    ),

    // English - Mixed: 3 duplicate, 2 non-duplicate

    pair(21, "en", "mixed",
        "The writing surface of the chair near the door is cracked.",
        "Cracked ang writing surface sa chair near the door.",
        true, "cross-language"
    ),

    pair(22, "en", "mixed",
        "The storage cabinet beside the whiteboard has a loose hinge.",
        "Loose ang hinge sa storage cabinet beside the whiteboard.",
        true, "missing-floor",
        {},
        { floor: null },
        "Both reports describe the same cabinet hinge."
    ),

    pair(23, "en", "mixed",
        "The drawer of the teacher's desk cannot be opened.",
        "Dili ma-open ang drawer sa teacher's desk.",
        true, "ai-category-fallback",
        {},
        {
            category_name: null,
            ai_category_name: "Furniture"
        }
    ),

    pair(24, "en", "mixed",
        "The classroom bookshelf has a damaged shelf.",
        "Damaged ang shelf sa classroom bookshelf.",
        false, "different-room",
        {},
        { room: "Room 304" }
    ),

    pair(25, "en", "mixed",
        "The wooden chair beside the window has a loose leg.",
        "Loose ang leg sa wooden table beside the window.",
        false, "different-asset-same-room"
    ),

    // Cebuano - Mixed: 2 duplicate, 3 non-duplicate

    pair(26, "ceb", "mixed",
        "Luag ang bisagra sa pultahan sa kabinet.",
        "Loose ang hinge sa cabinet door.",
        true, "cross-language"
    ),

    pair(27, "ceb", "mixed",
        "Nabuak ang ibabaw sa lamesa duol sa pultahan.",
        "Cracked ang tabletop sa table near the door.",
        true, "missing-building",
        {},
        { building: null },
        "Both reporters observed the same damaged table."
    ),

    pair(28, "ceb", "mixed",
        "Guba ang lingkuranan sa classroom.",
        "Broken ang classroom chair.",
        false, "different-floor",
        {},
        { floor: "4th Floor" }
    ),

    pair(29, "ceb", "mixed",
        "Natangtang ang sandigan sa lingkuranan sa atubangan.",
        "Detached ang backrest sa chair at the back.",
        false, "different-asset-same-room"
    ),

    pair(30, "ceb", "mixed",
        "Guba ang kuptanan sa kabinet.",
        "Broken ang leg sa teacher's desk.",
        false, "different-furniture-problem"
    )
];