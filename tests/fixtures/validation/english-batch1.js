const samples = [
    // ELECTRICAL
    [
        "VAL-EN001",
        "The indicator lamp on the lecture room switch panel no longer lights up, but the room lights still work.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-EN002",
        "Several ceiling lights in the drafting laboratory keep flickering during afternoon classes.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-EN003",
        "A burning smell is coming from the electrical distribution cabinet beside the faculty office.",
        "Electrical",
        "High"
    ],
    [
        "VAL-EN004",
        "The wall-mounted ventilator makes an unusual humming sound and barely rotates.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-EN005",
        "The damaged outlet near the laboratory entrance has exposed electrical components accessible to students.",
        "Electrical",
        "High"
    ],

    // PLUMBING
    [
        "VAL-EN006",
        "The washbasin tap continues dripping slowly after being closed completely.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-EN007",
        "Water drains very slowly from the handwashing station outside the cafeteria.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-EN008",
        "A ruptured water supply line is flooding the ground-floor hallway.",
        "Plumbing",
        "High"
    ],
    [
        "VAL-EN009",
        "The restroom cistern takes several minutes to refill after every flush.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-EN010",
        "Wastewater is backing up from the restroom drainage opening into the occupied corridor.",
        "Plumbing",
        "High"
    ],

    // FURNITURE
    [
        "VAL-EN011",
        "The laminate covering on a study table has started peeling at one corner without affecting its use.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-EN012",
        "Several computer laboratory stools have loose adjustment mechanisms and cannot maintain their height.",
        "Furniture",
        "Medium"
    ],
    [
        "VAL-EN013",
        "A tall storage cabinet is leaning dangerously toward the student seating area.",
        "Furniture",
        "High"
    ],
    [
        "VAL-EN014",
        "The drawer handle on the instructor's desk is missing, although the drawer remains usable.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-EN015",
        "Multiple classroom writing desks have detached writing surfaces and cannot be used during examinations.",
        "Furniture",
        "Medium"
    ],

    // STRUCTURAL
    [
        "VAL-EN016",
        "Paint is peeling from a small section of the interior partition wall, with no visible moisture or damage underneath.",
        "Structural",
        "Low"
    ],
    [
        "VAL-EN017",
        "The classroom door frame has shifted slightly, making the door difficult to close.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-EN018",
        "A section of the ceiling is visibly sagging above an occupied lecture area.",
        "Structural",
        "High"
    ],
    [
        "VAL-EN019",
        "The decorative wall molding near the administration office has minor cosmetic damage.",
        "Structural",
        "Low"
    ],
    [
        "VAL-EN020",
        "The railing along the second-floor walkway is unstable and moves when touched.",
        "Structural",
        "High"
    ],

    // OTHERS
    [
        "VAL-EN021",
        "Dry leaves have accumulated around the outdoor benches without blocking the walkway.",
        "Others",
        "Low"
    ],
    [
        "VAL-EN022",
        "Ants are repeatedly appearing around the cafeteria food preparation area.",
        "Others",
        "Medium"
    ],
    [
        "VAL-EN023",
        "Broken glass is scattered across the busy pedestrian entrance.",
        "Others",
        "High"
    ],
    [
        "VAL-EN024",
        "Old adhesive residue remains on the bulletin board after the posters were removed.",
        "Others",
        "Low"
    ],
    [
        "VAL-EN025",
        "Uncollected food waste is producing a persistent unpleasant odor near the student dining area.",
        "Others",
        "Medium"
    ]
];

export const englishBatch1 = samples.map(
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