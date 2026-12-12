const samples = [
    // ELECTRICAL
    [
        "VAL-EN026",
        "One bulb in the covered waiting shed is not working, but the remaining lights provide enough illumination.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-EN027",
        "The projector power socket keeps losing power during lectures, interrupting presentations.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-EN028",
        "There is a crackling sound and visible sparking from the switch beside the classroom entrance.",
        "Electrical",
        "High"
    ],
    [
        "VAL-EN029",
        "The exhaust fan in the comfort room stopped working yesterday. The room is becoming uncomfortable.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-EN030",
        "The electrical panel near the stairwell is unusually hot and has visible smoke coming from it.",
        "Electrical",
        "High"
    ],

    // PLUMBING
    [
        "VAL-EN031",
        "The faucet handle is stiff when turning, although water still flows normally.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-EN032",
        "There is no water coming from any of the sinks in the science laboratory.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-EN033",
        "Contaminated wastewater has overflowed into the cafeteria preparation area.",
        "Plumbing",
        "High"
    ],
    [
        "VAL-EN034",
        "The toilet keeps running after flushing and is wasting water throughout the day.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-EN035",
        "A damaged overhead water pipe is releasing large amounts of water into an occupied room.",
        "Plumbing",
        "High"
    ],

    // FURNITURE
    [
        "VAL-EN036",
        "The armrest of a library chair has several scratches, but the chair remains stable.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-EN037",
        "Some of the folding tables in the activity room cannot be opened properly.",
        "Furniture",
        "Medium"
    ],
    [
        "VAL-EN038",
        "A heavy bookshelf has partially collapsed and appears unstable beside the reading area.",
        "Furniture",
        "High"
    ],
    [
        "VAL-EN039",
        "The protective rubber cap underneath one desk leg is missing, leaving marks on the floor.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-EN040",
        "The seat supports on several occupied classroom benches are separating from their frames.",
        "Furniture",
        "High"
    ],

    // STRUCTURAL
    [
        "VAL-EN041",
        "The exterior wall has faded paint near the entrance, but there are no visible cracks.",
        "Structural",
        "Low"
    ],
    [
        "VAL-EN042",
        "Rainwater enters through the damaged window frame whenever it rains heavily.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-EN043",
        "Pieces of concrete have started falling from the underside of the building balcony.",
        "Structural",
        "High"
    ],
    [
        "VAL-EN044",
        "The floor tiles near the faculty room are discolored but remain firmly attached.",
        "Structural",
        "Low"
    ],
    [
        "VAL-EN045",
        "The sliding window in room 304 is stuck and cannot be opened for ventilation.",
        "Structural",
        "Medium"
    ],

    // OTHERS
    [
        "VAL-EN046",
        "The campus directory sign is dusty and needs cleaning, but the information is still readable.",
        "Others",
        "Low"
    ],
    [
        "VAL-EN047",
        "There are cockroches appearing inside the student lockers almost every morning.",
        "Others",
        "Medium"
    ],
    [
        "VAL-EN048",
        "A large swarm of aggressive insects is gathering beside the main student entrance.",
        "Others",
        "High"
    ],
    [
        "VAL-EN049",
        "Some empty plastic bottles were left beside the garden benches.",
        "Others",
        "Low"
    ],
    [
        "VAL-EN050",
        "A large fallen tree branch is obstructing the only accessible entrance to the building.",
        "Others",
        "High"
    ]
];

export const englishBatch2 = samples.map(
    ([id, text, category, priority]) => ({
        id,
        language: "en",
        text,
        category,
        priority,
        source: "synthetic-ai-generated",
        labelReviewStatus: "Pending"
    })
);