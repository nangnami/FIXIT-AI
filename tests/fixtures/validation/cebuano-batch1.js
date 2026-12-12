const samples = [
    // ELECTRICAL
    [
        "VAL-CE001",
        "Napalong ang usa ka suga sa agianan pero hayag pa man tungod sa ubang suga.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-CE002",
        "Hinay kaayo ang tuyok sa bentilador bisan naa na sa pinakakusog nga pagpili.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-CE003",
        "Dili na mosiga ang mga suga nga gigamit sa paggawas sa bilding panahon sa pagkawala sa kuryente.",
        "Electrical",
        "High"
    ],
    [
        "VAL-CE004",
        "Sige rag palong ang mga suga sa among lawak samtang nagklase mi.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-CE005",
        "Naay nagbitay nga hubo nga alambre sa kuryente sa agianan sa mga estudyante.",
        "Electrical",
        "High"
    ],

    // PLUMBING
    [
        "VAL-CE006",
        "Gahi na tuyokon ang gripo pero makakuha pa gihapon mig tubig.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-CE007",
        "Dugay kaayo mahubas ang tubig sa hugasanan sa kamot.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-CE008",
        "Nibuto ang tubo sa tubig ug gibahaan na ang ubos nga andana.",
        "Plumbing",
        "High"
    ],
    [
        "VAL-CE009",
        "Dili na mapuno ug tarong ang sudlanan sa tubig sa kasilyas human gamita.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-CE010",
        "Walay agas sa tubig sa dapit nga gigamit sa paghugas sa mga mata panahon sa emerhensiya sa laboratoryo.",
        "Plumbing",
        "High"
    ],

    // FURNITURE
    [
        "VAL-CE011",
        "Nangatangtang ang pintal sa kilid sa lamesa pero lig-on pa man.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-CE012",
        "Dili na masirado ug tarong ang mga hunos sa kabinet nga sudlanan sa mga papeles.",
        "Furniture",
        "Medium"
    ],
    [
        "VAL-CE013",
        "Hapit na matumba ang taas nga estante sa libro nga duol sa mga naglingkod.",
        "Furniture",
        "High"
    ],
    [
        "VAL-CE014",
        "Nawala ang goma sa tiil sa lingkoranan pero magamit pa kini.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-CE015",
        "Daghang lingkoranan ang dili na mapilo ug dili na magamit sa tigomanan.",
        "Furniture",
        "Medium"
    ],

    // STRUCTURAL
    [
        "VAL-CE016",
        "Nausab ang kolor sa pintal sa bungbong pero wala may liki o basa.",
        "Structural",
        "Low"
    ],
    [
        "VAL-CE017",
        "Nasangit ang pultahan sa salog ug lisod na kaayo ablihan.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-CE018",
        "Naay mga tipik sa semento nga nangatagak gikan sa kisame sa agianan.",
        "Structural",
        "High"
    ],
    [
        "VAL-CE019",
        "Nangapapas ang pintal sa kilid sa bintana pero tarong pa ang pagkataod niini.",
        "Structural",
        "Low"
    ],
    [
        "VAL-CE020",
        "Nagkaluag ang barandilya sa taas nga andana nga agianan sa daghang tawo.",
        "Structural",
        "High"
    ],

    // OTHERS
    [
        "VAL-CE021",
        "Daghang uga nga dahon sa daplin sa tanaman pero wala nakababag sa agianan.",
        "Others",
        "Low"
    ],
    [
        "VAL-CE022",
        "Daghan kaayong uk-ok nga manggawas sa sudlanan sa pagkaon matag buntag.",
        "Others",
        "Medium"
    ],
    [
        "VAL-CE023",
        "Naay dagkong tipik sa nabuak nga bildo nga nagkatag sa entrada sa eskwelahan.",
        "Others",
        "High"
    ],
    [
        "VAL-CE024",
        "Abog na kaayo ang pahibaloanan sa gawas pero mabasa pa ang mga sinulat.",
        "Others",
        "Low"
    ],
    [
        "VAL-CE025",
        "Wala pa makuha ang mga salin sa pagkaon ug nanimaho na ang dapit kan-anan.",
        "Others",
        "Medium"
    ]
];

export const cebuanoBatch1 = samples.map(
    ([id, text, category, priority]) => ({
        id,
        language: "ceb",
        text,
        category,
        priority,
        source: "synthetic-ai-generated",
        labelReviewStatus: "Pending"
    })
);