const samples = [
    // ELECTRICAL
    [
        "VAL-MX026",
        "Dili na mo-work ang timer display sa outdoor lighting controller pero sakto pa ang switching schedule.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-MX027",
        "Ang wall clock nga connected sa electrical supply kay sige og reset during office hours.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-MX028",
        "Ang circuit breaker sa faculty room kay sige og trip, ma-interrupt ang paggamit sa computers.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-MX029",
        "Naay tubig nga nagtulo directly ibabaw sa energized electrical panel.",
        "Electrical",
        "High"
    ],
    [
        "VAL-MX030",
        "Ang power cable sa laboratory equipment kay damaged ug exposed ang internal wiring.",
        "Electrical",
        "High"
    ],

    // PLUMBING
    [
        "VAL-MX031",
        "Naay gamay nga rust stain sa exterior sa water pipe pero wala may leak.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-MX032",
        "Loose ang decorative cover sa shower control pero functional pa ang valve.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-MX033",
        "Ang water pump kay intermittent ang operation, usahay mawala ang supply sa upper floors.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-MX034",
        "Walay tubig sa tanan nga functioning restrooms sa building nga puno og students.",
        "Plumbing",
        "High"
    ],
    [
        "VAL-MX035",
        "Na-disconnect ang drainage connection sa clinic ug nagkatag ang wastewater sa treatment area.",
        "Plumbing",
        "High"
    ],

    // FURNITURE
    [
        "VAL-MX036",
        "Naay small dent sa metal locker pero smooth ra gihapon ang opening ug closing.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-MX037",
        "Ang nameplate holder sa office desk kay natangtang pero usable pa ang desk.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-MX038",
        "Dili na ma-adjust ang height sa drafting table, lisod gamiton sa students during activities.",
        "Furniture",
        "Medium"
    ],
    [
        "VAL-MX039",
        "Ang glass tabletop kay naay dakong fracture ug murag hapit na mabungkag.",
        "Furniture",
        "High"
    ],
    [
        "VAL-MX040",
        "Nag-separate ang mounting bracket sa overhead storage cabinet ibabaw sa workstations.",
        "Furniture",
        "High"
    ],

    // STRUCTURAL
    [
        "VAL-MX041",
        "Naay superficial scratch sa wall finish sa conference room pero intact ra ang material.",
        "Structural",
        "Low"
    ],
    [
        "VAL-MX042",
        "Ang weather stripping sa classroom window kay worn out, makasulod ang hangin ug abog.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-MX043",
        "Naay damaged floor tiles sa storage room nga dili na magamit properly ang trolley.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-MX044",
        "Ang concrete support column sa ground floor kay naay bag-ong diagonal crack nga nagkadako.",
        "Structural",
        "High"
    ],
    [
        "VAL-MX045",
        "Naay large section sa exterior wall nga visibly bulging toward the pedestrian walkway.",
        "Structural",
        "High"
    ],

    // OTHERS
    [
        "VAL-MX046",
        "Ang campus map board kay naay graffiti pero readable pa ang directions.",
        "Others",
        "Low"
    ],
    [
        "VAL-MX047",
        "Naay cobwebs sa upper corner sa unused storage area, kinahanglan lang og cleaning.",
        "Others",
        "Low"
    ],
    [
        "VAL-MX048",
        "Naay persistent mold growth sa stored cleaning materials ug baho na ang room.",
        "Others",
        "Medium"
    ],
    [
        "VAL-MX049",
        "Daghang stray animals ang sige og sulod sa cafeteria during meal preparation.",
        "Others",
        "Medium"
    ],
    [
        "VAL-MX050",
        "Naay aggressive stray dog sa crowded campus entrance ug dili safe ang pag-agi sa students.",
        "Others",
        "High"
    ]
];

export const mixedBatch2 = samples.map(
    ([id, text, category, priority]) => ({
        id,
        language: "mixed",
        text,
        category,
        priority,
        source: "synthetic-ai-generated",
        labelReviewStatus: "Pending"
    })
);