const samples = [
    // ELECTRICAL
    [
        "VAL-CE026",
        "Nawala ang tabon sa suga sulod sa siradong kabinet, pero nagandar pa kini ug dili maabot sa mga estudyante.",
        "Electrical",
        "Low"
    ],
    [
        "VAL-CE027",
        "Dili na motingog ang kampana nga gigamit isip timailhan sa pagsugod sa klase.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-CE028",
        "Naay nakuryentihan sa metal nga lawas sa bentilador sa tigomanan.",
        "Electrical",
        "High"
    ],
    [
        "VAL-CE029",
        "Dili na mausab ang kakusog sa bentilador kay dili na molihok ang kontrol niini.",
        "Electrical",
        "Medium"
    ],
    [
        "VAL-CE030",
        "Walay mosiga nga suga sa hagdanan panahon sa gabii bisan daghan pang tawo nga moagi.",
        "Electrical",
        "High"
    ],

    // PLUMBING
    [
        "VAL-CE031",
        "Nawala ang gamay nga salaan sa tumoy sa gripo pero magamit pa gihapon ang hugasanan.",
        "Plumbing",
        "Low"
    ],
    [
        "VAL-CE032",
        "Hinay ra kaayo ang agas sa tubig sa tanan nga gripo sa ikatulong andana.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-CE033",
        "Ang tubig nga mogawas sa imnanan kay lubog ug adunay baho nga dili normal.",
        "Plumbing",
        "High"
    ],
    [
        "VAL-CE034",
        "Naay tubig nga nagtagas sa ilalom sa hugasanan ug kinahanglan sigehan ug trapo.",
        "Plumbing",
        "Medium"
    ],
    [
        "VAL-CE035",
        "Napuno ang tangke sa tubig sa atop ug kusog ang pag-awas niini ngadto sa agianan.",
        "Plumbing",
        "High"
    ],

    // FURNITURE
    [
        "VAL-CE036",
        "Nangluspad ang panapton sa bangko sa hulatanan pero wala kini magisi.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-CE037",
        "Dili na maalsa ang lingkoranan sa magtutudlo kay naguba ang pang-adjust sa kataas.",
        "Furniture",
        "Medium"
    ],
    [
        "VAL-CE038",
        "Nabuak ang bildo nga pultahan sa kabinet ug naa pay mga hait nga tipik nga nagbitay.",
        "Furniture",
        "High"
    ],
    [
        "VAL-CE039",
        "Naay mantsa sa ibabaw sa lamesa nga dili matangtang sa ordinaryong pagpahid.",
        "Furniture",
        "Low"
    ],
    [
        "VAL-CE040",
        "Dili na ma-lock ang kabinet nga gigamit sa paghipos sa mga gamit sa laboratoryo.",
        "Furniture",
        "Medium"
    ],

    // STRUCTURAL
    [
        "VAL-CE041",
        "Nangapapas ang mga numero nga gipintal sa ibabaw sa pultahan sa mga lawak.",
        "Structural",
        "Low"
    ],
    [
        "VAL-CE042",
        "Dili na mosira ug maayo ang pultahan sa gawas kay nadaot ang bisagra.",
        "Structural",
        "Medium"
    ],
    [
        "VAL-CE043",
        "Nihugno ang bahin sa atop sa silonganan nga kasagarang tambayanan sa mga estudyante.",
        "Structural",
        "High"
    ],
    [
        "VAL-CE044",
        "Naay karaang mantsa sa kisame pero uga na kini ug wala nay pagtulo.",
        "Structural",
        "Low"
    ],
    [
        "VAL-CE045",
        "Nikalit ug kalawom ang lungag sa sementadong agianan duol sa punoang entrada.",
        "Structural",
        "High"
    ],

    // OTHERS
    [
        "VAL-CE046",
        "Daghang lumot sa dekorasyon sa tanaman pero wala kini sa dapit nga agianan.",
        "Others",
        "Low"
    ],
    [
        "VAL-CE047",
        "Naay mga ilaga nga sige ug balik sa lawak nga sudlanan sa mga gamit.",
        "Others",
        "Medium"
    ],
    [
        "VAL-CE048",
        "Naay bitin sulod sa lawak nga gigamit pa sa mga estudyante.",
        "Others",
        "High"
    ],
    [
        "VAL-CE049",
        "Taas na ang sagbot sa daplin sa koral pero wala kini nakababag sa agianan.",
        "Others",
        "Low"
    ],
    [
        "VAL-CE050",
        "Naay mga lamok nga nanaghan tungod sa natigom nga tubig sa mga karaang sudlanan.",
        "Others",
        "Medium"
    ]
];

export const cebuanoBatch2 = samples.map(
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