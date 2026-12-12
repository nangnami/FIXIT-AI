export const challengeDatasetVersion =
    "duplicate-challenge-v0.1";

const categories = [
    {
        name: "Electrical",
        building: "Engineering Building",
        floor: "1st Floor",
        room: "Room 108",
        asset: "wall-mounted electric fan",
        alternativeAsset: "ceiling light",
        descriptions: {
            en: "The wall-mounted electric fan beside the door has stopped rotating.",
            ceb: "Dili na motuyok ang bentilador nga naa sa kilid sa pultahan.",
            mixed: "Dili na mo-rotate ang wall-mounted electric fan beside the door."
        }
    },
    {
        name: "Plumbing",
        building: "Science Building",
        floor: "2nd Floor",
        room: "Room 214",
        asset: "washbasin faucet",
        alternativeAsset: "drainage pipe",
        descriptions: {
            en: "The washbasin faucet continues leaking even when completely closed.",
            ceb: "Nagtagas gihapon ang gripo bisan sirado na kini pag-ayo.",
            mixed: "Nag-leak gihapon ang washbasin faucet bisan fully closed na."
        }
    },
    {
        name: "Furniture",
        building: "Main Academic Building",
        floor: "1st Floor",
        room: "Room 112",
        asset: "wooden classroom chair",
        alternativeAsset: "teacher's table",
        descriptions: {
            en: "The wooden classroom chair has a loose backrest.",
            ceb: "Luag na ang sandigan sa kahoy nga lingkuranan.",
            mixed: "Luag na ang backrest sa wooden classroom chair."
        }
    },
    {
        name: "Structural",
        building: "Technology Building",
        floor: "3rd Floor",
        room: "Room 315",
        asset: "interior wall",
        alternativeAsset: "window frame",
        descriptions: {
            en: "A visible crack has appeared on the interior wall beside the cabinet.",
            ceb: "Naay liki sa bungbong nga naa sa kilid sa kabinet.",
            mixed: "Naay visible crack sa interior wall beside the cabinet."
        }
    },
    {
        name: "Others",
        building: "Administration Building",
        floor: "2nd Floor",
        room: "Room 219",
        asset: "waste bin",
        alternativeAsset: "notice board",
        descriptions: {
            en: "The waste bin near the entrance needs cleaning.",
            ceb: "Kinahanglan limpyohan ang basurahan duol sa pultahan.",
            mixed: "Kinahanglan i-clean ang waste bin near the entrance."
        }
    }
];

const languageCombinations = [
    ["en", "en"],
    ["ceb", "ceb"],
    ["mixed", "mixed"],
    ["en", "ceb"],
    ["en", "mixed"],
    ["ceb", "mixed"]
];

const conditions = [
    "insufficient-target-text",
    "insufficient-candidate-text",
    "insufficient-both-text"
];

const shortDescriptions = {
    en: "Problem.",
    ceb: "Problema.",
    mixed: "Problem."
};

function createPair(category, categoryIndex, combination, index) {
    const [languageA, languageB] = combination;

    const number = categoryIndex * 6 + index + 1;

    const id =
        `DUP-CH-${String(number).padStart(3, "0")}`;

    const expectedDuplicate =
        (categoryIndex + index) % 2 === 0;

    const scenario =
        conditions[(categoryIndex + index) % 3];

    const insufficientA =
        scenario !== "insufficient-candidate-text";

    const insufficientB =
        scenario !== "insufficient-target-text";

    const defaults = {
        title: "",
        building: category.building,
        floor: category.floor,
        room: category.room,
        category_name: category.name,
        ai_category_name: null,
        status: "Pending"
    };

    const incidentContext = expectedDuplicate
        ? `Synthetic scenario: Both reports concern the same incident involving the ${category.asset}.`
        : `Synthetic scenario: The reports concern distinct incidents involving different assets in the same room. The detailed report, if present, concerns the ${category.asset}; the other concerns the ${category.alternativeAsset}.`;

    return {
        id,
        category: category.name,
        languageCombination: `${languageA}-${languageB}`,
        expectedDuplicate,
        scenario,
        incidentContext,

        expectedHandling: insufficientA
            ? "Target Manual Review"
            : "Candidate Exclusion",

        expectedInsufficientTarget: insufficientA,
        expectedInsufficientCandidate: insufficientB,

        source: "synthetic-ai-generated",
        labelReviewStatus: "Pending",

        reportA: {
            ...defaults,
            id: `${id}-A`,
            report_number: `${id}-A`,
            language: languageA,
            description: insufficientA
                ? shortDescriptions[languageA]
                : category.descriptions[languageA]
        },

        reportB: {
            ...defaults,
            id: `${id}-B`,
            report_number: `${id}-B`,
            language: languageB,
            description: insufficientB
                ? shortDescriptions[languageB]
                : category.descriptions[languageB]
        }
    };
}

export const insufficientTextChallengePairs =
    categories.flatMap((category, categoryIndex) =>
        languageCombinations.map((combination, index) =>
            createPair(
                category,
                categoryIndex,
                combination,
                index
            )
        )
    );