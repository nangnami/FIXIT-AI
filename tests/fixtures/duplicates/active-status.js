export const activeStatusDatasetVersion =
    "duplicate-active-status-v0.1";

const categories = [
    "Electrical",
    "Plumbing",
    "Furniture",
    "Structural",
    "Others"
];

const languages = [
    ["en-en", "en", "en"],
    ["ceb-ceb", "ceb", "ceb"],
    ["mixed-mixed", "mixed", "mixed"],
    ["en-ceb", "en", "ceb"],
    ["en-mixed", "en", "mixed"],
    ["ceb-mixed", "ceb", "mixed"]
];

const scenarios = [
    "same-ongoing-incident",
    "paraphrased-ongoing-incident",
    "ongoing-incident-incomplete-location",
    "different-asset-same-room",
    "similar-issue-different-location",
    "different-problem-same-location"
];

const content = [
    // ELECTRICAL

    [
        "Buzzing wall switch",
        "A continuous buzzing sound comes from the wall switch beside the laboratory entrance.",
        "Noisy laboratory switch",
        "The entrance wall switch in the laboratory produces a continuous buzzing noise.",
        "Both reports concern the same unresolved entrance wall switch."
    ],
    [
        "Saba nga bentilador",
        "Kusog ang tingog sa bentilador ibabaw sa lamesa sa instructor.",
        "Nag-uyog nga bentilador",
        "Ang bentilador sa dapit sa instructor nag-uyog ug saba gihapon.",
        "Both descriptions refer to the same ceiling fan with an ongoing vibration problem."
    ],
    [
        "Projector outlet issue",
        "Walay power ang outlet nga gigamit para sa projector sa atubangan.",
        "Front outlet problem",
        "Dili moandar ang projector kay walay electricity ang front outlet.",
        "Both reports concern the same projector outlet; report A omits its room."
    ],
    [
        "Broken window light",
        "The light fixture beside the left window does not turn on.",
        "Guba nga suga",
        "Dili mosiga ang suga ibabaw sa pultahan sa classroom.",
        "The window light and entrance light are separate fixtures in the same room."
    ],
    [
        "Loose electrical outlet",
        "The outlet beside the whiteboard moves when a plug is inserted.",
        "Loose socket",
        "Luag ang wall socket beside the whiteboard sa among classroom.",
        "The reports describe similar outlet defects in different rooms."
    ],
    [
        "Dili moandar nga fan",
        "Dili na motuyok ang bentilador sa likod sa classroom.",
        "Lighting problem",
        "Ang ceiling light sa likod keeps flickering during class.",
        "One incident concerns a fan; the other concerns a light fixture."
    ],

    // PLUMBING

    [
        "Water beneath washbasin",
        "Water collects beneath the washbasin whenever its faucet is used.",
        "Leaking basin connection",
        "The connection under the washbasin releases water during use.",
        "Both reports describe the same unresolved washbasin connection leak."
    ],
    [
        "Barado nga lababo",
        "Dili mohubas ang tubig sa lababo duol sa pultahan.",
        "Natanggong nga tubig",
        "Nagpundo gihapon ang tubig sa lababo sa dapit sa entrada.",
        "Both reports describe the same blocked entrance sink; report A omits its floor."
    ],
    [
        "Leaking faucet handle",
        "Naay tubig mogawas sa handle sa left faucet bisan sirado.",
        "Right faucet leak",
        "Ang right faucet naay leak sa handle bisan naka-off.",
        "The left and right faucets are separate assets in the same washroom."
    ],
    [
        "Blocked floor drain",
        "Water remains around the floor drain after the washroom is cleaned.",
        "Barado nga drainage",
        "Dili mohubas ang tubig sa kanal sa salog human manglimpyo.",
        "The two blocked floor drains are in different rooms."
    ],
    [
        "Weak faucet flow",
        "Very little water comes from the washroom faucet.",
        "Drainage issue",
        "Nag-overflow ang floor drain bisan hinay ang tubig sa faucet.",
        "Low faucet flow and an overflowing drain are distinct maintenance incidents."
    ],
    [
        "Nagtulo nga tubo",
        "Naay tubig nga nagtulo gikan sa tubo ilalom sa lababo sa tuo.",
        "Pipe leak",
        "Ang pipe underneath the right sink nagtulo gihapon.",
        "Both reports concern the same ongoing leak under the right sink."
    ],

    // FURNITURE

    [
        "Loose cabinet hinge",
        "The upper hinge of the storage cabinet beside the board has become loose.",
        "Unstable cabinet door",
        "The cabinet next to the board has a door hanging from its loose upper hinge.",
        "Both reports concern the same cabinet hinge; report A omits its room."
    ],
    [
        "Luag nga lingkuranan",
        "Nag-uyog ang lingkuranan sa unang laray duol sa bintana.",
        "Guba nga lingkuranan",
        "Luag ang tiil sa lingkuranan sa kataposang laray.",
        "The front-row chair and back-row chair are different assets."
    ],
    [
        "Damaged desk drawer",
        "Dili ma-close ang drawer sa instructor desk kay na-stuck.",
        "Stuck teacher drawer",
        "Ang drawer sa teacher desk dili na ma-slide properly.",
        "The affected teacher desks are in different rooms."
    ],
    [
        "Broken chair backrest",
        "The backrest of a student chair near the entrance is detached.",
        "Guba nga lamesa",
        "Nabuak ang kilid sa lamesa sa instructor duol sa entrada.",
        "The damaged chair and instructor desk represent different problems."
    ],
    [
        "Unstable bookshelf",
        "The tall bookshelf beside the classroom door rocks when touched.",
        "Shaking bookshelf",
        "Mag-wobble ang tall bookshelf beside the classroom door.",
        "Both reports concern the same unstable bookshelf."
    ],
    [
        "Luag nga tiil sa lamesa",
        "Nag-uyog ang lamesa sa instructor kay luag ang atubangang tiil.",
        "Unstable teacher desk",
        "Ang teacher desk dili stable tungod sa loose front leg.",
        "Both reports describe the same unresolved teacher desk defect."
    ],

    // STRUCTURAL

    [
        "Cracked window frame",
        "A crack is visible along the upper corner of the left window frame.",
        "Cracked doorway",
        "A crack has appeared beside the classroom entrance door frame.",
        "The window frame and doorway are separate damaged structures."
    ],
    [
        "Nabuak nga tiles",
        "Nabuak ang tiles duol sa entrada sa classroom.",
        "Guba nga salog",
        "Naay nabuak nga tiles sa salog dapit sa pultahan.",
        "The damaged floor tiles are in different rooms."
    ],
    [
        "Peeling wall paint",
        "Nagpanit ang wall paint sa kilid sa whiteboard.",
        "Damaged ceiling panel",
        "Naay loose ceiling panel ibabaw sa whiteboard.",
        "Peeling wall paint and a loose ceiling panel are different incidents."
    ],
    [
        "Loose window latch",
        "The latch on the window nearest the entrance no longer closes properly.",
        "Luag nga trangka",
        "Dili masirado tarong ang trangka sa bintana nga duol sa entrada.",
        "Both reports concern the same unresolved window latch."
    ],
    [
        "Water stain on ceiling",
        "A brown water stain is spreading across the ceiling above the rear desks.",
        "Ceiling discoloration",
        "Nagkadako ang brown stain sa ceiling ibabaw sa back-row desks.",
        "Both reports describe the same ongoing ceiling moisture incident."
    ],
    [
        "Liki sa bungbong",
        "Naay liki nga patindog sa bungbong duol sa kabinet.",
        "Vertical wall crack",
        "Naay vertical crack sa wall beside the storage cabinet.",
        "Both reports describe the same wall crack; report A omits its floor."
    ],

    // OTHERS

    [
        "Overflowing waste container",
        "The waste container beside the corridor stairs is overflowing.",
        "Full corridor bin",
        "The garbage bin beside the staircase is filled beyond its capacity.",
        "The overflowing waste containers are in different designated room areas."
    ],
    [
        "Hugaw nga salog",
        "Naay lapok sa salog duol sa entrada sa classroom.",
        "Bahong basurahan",
        "Bahong kaayo ang basurahan sa kilid sa classroom.",
        "The muddy floor and unpleasant waste-bin odor are distinct incidents."
    ],
    [
        "Missing room sign",
        "Wala na ang room identification sign sa gawas sa classroom.",
        "Missing classroom label",
        "Ang room number sign outside the classroom wala na.",
        "Both reports concern the same missing room identification sign."
    ],
    [
        "Damaged notice board",
        "The notice board beside the entrance has a torn display surface.",
        "Guba nga pahibaloanan",
        "Gisi ang ibabaw sa pisara sa mga pahibalo duol sa entrada.",
        "Both reports describe the same damaged notice board."
    ],
    [
        "Dirty ventilation grille",
        "A thick layer of dust covers the ventilation grille above the doorway.",
        "Dusty air grille",
        "Daghan kaayong dust sa ventilation grille above the doorway.",
        "Both reports concern the same dirty grille; report A omits its room."
    ],
    [
        "Puno nga basurahan",
        "Puno na ang basurahan duol sa bintana sa classroom.",
        "Full entrance bin",
        "Ang garbage bin beside the entrance puno na kaayo.",
        "The window bin and entrance bin are separate waste containers."
    ]
];

const buildings = [
    "Engineering Building",
    "Main Academic Building",
    "Technology Building",
    "Science Building",
    "Administration Building"
];

export const activeStatusChallengePairs =
    content.map((entry, index) => {

        const categoryIndex = Math.floor(index / 6);
        const languageIndex = index % 6;

        const scenarioIndex =
            (categoryIndex + languageIndex) % 6;

        const category = categories[categoryIndex];

        const [
            languageCombination,
            languageA,
            languageB
        ] = languages[languageIndex];

        const id =
            `DUP-AS-${String(index + 1).padStart(3, "0")}`;

        const [
            titleA,
            descriptionA,
            titleB,
            descriptionB,
            incidentContext
        ] = entry;

        const locationB = {
            building: buildings[categoryIndex],
            floor: "2",
            room: String(214 + languageIndex)
        };

        const locationA = { ...locationB };

        if (scenarioIndex === 2) {
            if (categoryIndex % 2 === 0) {
                locationA.room = "";
            } else {
                locationA.floor = "";
            }
        }

        if (scenarioIndex === 4) {
            locationA.room =
                String(Number(locationB.room) + 10);
        }

        function createReport(
            suffix,
            title,
            description,
            language,
            status,
            location
        ) {
            return {
                id: `${id}-${suffix}`,
                report_number: `${id}-${suffix}`,
                title,
                description,
                language,
                ...location,
                category_name: category,
                ai_category_name: null,
                status
            };
        }

        return {
            id,
            category,
            languageCombination,
            expectedDuplicate: scenarioIndex < 3,
            scenario: scenarios[scenarioIndex],
            incidentContext,
            source: "synthetic-ai-generated",
            labelReviewStatus: "Pending",

            reportA: createReport(
                "A",
                titleA,
                descriptionA,
                languageA,
                "Pending",
                locationA
            ),

            reportB: createReport(
                "B",
                titleB,
                descriptionB,
                languageB,
                "In Progress",
                locationB
            )
        };
    });
