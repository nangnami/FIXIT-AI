const samples = [
    // ELECTRICAL
    [
        "VAL-MX001",
        "Ang display sa aircon kay dili na readable pero normal pa ang cooling sa office.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-MX002",
        "Dili na mo-on ang electric hand dryer sa CR, duha na ka adlaw nga unavailable.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-MX003",
        "Naay electrical buzzing ug bahong sunog gikan sa power supply sa computer lab.",
        "Electrical",
        "High"
    ],
    [
        "VAL-MX004",
        "Missing ang label sa light switch pero functional ra tanan nga suga.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-MX005",
        "Dili mo-function ang emergency lighting sa basement during power interruption.",
        "Electrical",
        "High"
    ],

    // PLUMBING
    [
        "VAL-MX006",
        "Naay mineral deposits sa shower head pero okay ra gihapon ang water flow.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-MX007",
        "Ang automatic flush sa urinal kay dili na morespond, kinahanglan na og maintenance.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-MX008",
        "Naay sewage leak gikan sa inspection chamber duol sa student canteen.",
        "Plumbing",
        "High"
    ],
    [
        "VAL-MX009",
        "Sige og overflow ang drinking fountain basin kada gamiton sa students.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-MX010",
        "Walay water supply sa emergency eyewash station sa chemistry laboratory.",
        "Plumbing",
        "High"
    ],

    // FURNITURE
    [
        "VAL-MX011",
        "Na-fade na ang upholstery sa sofa sa guidance office pero comfortable pa gamiton.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-MX012",
        "Ang wheels sa movable instructor table kay stuck na, lisod ibalhin.",
        "Furniture",
        "Medium"
    ],
    [
        "VAL-MX013",
        "Ang metal filing cabinet kay hapit matumba kung ablihan ang drawer.",
        "Furniture",
        "High"
    ],
    [
        "VAL-MX014",
        "Missing ang decorative trim sa reception counter pero stable ra ang whole unit.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-MX015",
        "Na-jam ang adjustable backrest sa office chair, dili na magamit comfortably.",
        "Furniture",
        "Medium"
    ],

    // STRUCTURAL
    [
        "VAL-MX016",
        "Naay gamay nga discoloration sa exterior cladding pero intact ra ang surface.",
        "Structural",
        "Low"
    ],
    [
        "VAL-MX017",
        "Ang door closer sa lecture hall kay dili na mo-function, sige ra og abli ang door.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-MX018",
        "Naay visible movement sa concrete staircase kung daghan ang moagi.",
        "Structural",
        "High"
    ],
    [
        "VAL-MX019",
        "Nangatangtang ang decorative sealant sa wall joint pero wala may water intrusion.",
        "Structural",
        "Low"
    ],
    [
        "VAL-MX020",
        "Ang metal canopy sa entrance kay partially detached human sa kusog nga hangin.",
        "Structural",
        "High"
    ],

    // OTHERS
    [
        "VAL-MX021",
        "Naay old stickers sa campus information board nga kinahanglan tangtangon.",
        "Others",
        "Low"
    ],
    [
        "VAL-MX022",
        "Pirme puno ang recycling station before lunch, nagkatag na ang recyclable waste.",
        "Others",
        "Medium"
    ],
    [
        "VAL-MX023",
        "Naay unknown chemical spill sa common hallway ug kusog kaayo ang baho.",
        "Others",
        "High"
    ],
    [
        "VAL-MX024",
        "Ang ornamental plants sa lobby kay daghan na og dead leaves.",
        "Others",
        "Low"
    ],
    [
        "VAL-MX025",
        "Naay bird droppings sa outdoor dining tables, kinahanglan og proper cleaning before use.",
        "Others",
        "Medium"
    ]
];

export const mixedBatch1 = samples.map(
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