const incidentContexts = Object.freeze({
    7: "Synthetic scenario: Both reports describe the same noisy electric fan beside the window in Room 205 on the second floor. Report B omits the room number.",

    15: "Synthetic scenario: The ceiling light reported in B was successfully repaired before a new failure occurred. Report A describes the new incident after that repair.",

    22: "Synthetic scenario: Both reports describe the same flickering light above the teacher's desk in Room 205 on the second floor. Report B omits the floor number."
});
function pair(
    number,
    languageA,
    languageB,
    descriptionA,
    descriptionB,
    expectedDuplicate,
    scenario,
    changesA = {},
    changesB = {}
) {
    const id = `DUP-EL-${String(number).padStart(3, "0")}`;

    const defaults = {
        title: "",
        building: "Engineering Building",
        floor: "2nd Floor",
        room: "Room 205",
        category_name: "Electrical",
        ai_category_name: null,
        status: "Pending"
    };

    return {
        id,
        category: "Electrical",
        languageCombination: `${languageA}-${languageB}`,
        expectedDuplicate,
        scenario,
        incidentContext: incidentContexts[number] ?? "",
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

export const electricalDuplicatePairs = [

    // English - English

    pair(
        1, "en", "en",
        "The ceiling light above the entrance keeps flickering.",
        "The ceiling light above the entrance keeps flickering.",
        true, "identical-description"
    ),

    pair(
        2, "en", "en",
        "The projector power outlet has stopped working.",
        "There is no power coming from the socket used by the projector.",
        true, "paraphrase"
    ),

    pair(
        3, "en", "en",
        "The exhaust fan beside the window makes a rattling noise.",
        "A rattling sound comes from the window-side exhaust fan.",
        true, "alternative-location-format",
        {},
        {
            building: "Engineering Bldg.",
            floor: "Floor 2",
            room: "205"
        }
    ),

    pair(
        4, "en", "en",
        "The ceiling light near the door is not working.",
        "The ceiling light near the door is not working.",
        false, "different-room",
        {},
        { room: "Room 206" }
    ),

    pair(
        5, "en", "en",
        "The left wall fan does not rotate.",
        "The right wall fan does not rotate.",
        false, "different-asset-same-room"
    ),

    // Cebuano - Cebuano

    pair(
        6, "ceb", "ceb",
        "Dili mosiga ang suga ibabaw sa pultahan.",
        "Ang suga sa ibabaw sa pultahan dili na mosiga.",
        true, "paraphrase"
    ),

    pair(
        7, "ceb", "ceb",
        "Saba kaayo ang bentilador duol sa bintana.",
        "Ang bentilador dapit sa bintana kusog kaayo og tingog.",
        true, "missing-room",
        {},
        { room: null }
    ),

    pair(
        8, "ceb", "ceb",
        "Guba ang suga sa tunga sa classroom.",
        "Guba ang suga sa tunga sa classroom.",
        false, "different-floor",
        {},
        { floor: "3rd Floor" }
    ),

    pair(
        9, "ceb", "ceb",
        "Dili motuyok ang bentilador sa atubangan.",
        "Dili motuyok ang bentilador sa likod.",
        false, "different-asset-same-room"
    ),

    pair(
        10, "ceb", "ceb",
        "Dili moandar ang bentilador duol sa pultahan.",
        "Moandar ang bentilador duol sa pultahan pero saba ang laing bentilador.",
        false, "negation-and-different-asset"
    ),

    // Mixed - Mixed

    pair(
        11, "mixed", "mixed",
        "Ang wall outlet beside the whiteboard kay dili working.",
        "Dili working ang wall outlet beside the whiteboard.",
        true, "word-order"
    ),

    pair(
        12, "mixed", "mixed",
        "Ang ceiling light sa entrance kay sige og flicker.",
        "Sige og blink ang entrance ceiling light.",
        true, "paraphrase"
    ),

    pair(
        13, "mixed", "mixed",
        "Ang exhaust fan sa window kay dili moandar.",
        "Dili working ang exhaust fan near the window.",
        true, "category-disagreement",
        {},
        { category_name: "Others" }
    ),

    pair(
        14, "mixed", "mixed",
        "Ang electrical outlet sa teacher table kay guba.",
        "Ang electrical outlet sa student table kay guba.",
        false, "different-asset-same-room"
    ),

    pair(
        15, "mixed", "mixed",
        "Dili working ang ceiling light sa entrance.",
        "Dili working ang ceiling light sa entrance.",
        false, "recurrence-after-resolution",
        { status: "Pending" },
        { status: "Resolved" }
    ),

    // English - Cebuano

    pair(
        16, "en", "ceb",
        "The light above the staircase no longer turns on.",
        "Dili na mosiga ang suga ibabaw sa hagdanan.",
        true, "cross-language"
    ),

    pair(
        17, "en", "ceb",
        "The wall fan beside the door is making a loud noise.",
        "Saba kaayo ang bentilador sa dingding duol sa pultahan.",
        true, "cross-language-paraphrase"
    ),

    pair(
        18, "en", "ceb",
        "The classroom ceiling light is broken.",
        "Guba ang suga sa classroom.",
        false, "different-building",
        {},
        { building: "Science Building" }
    ),

    pair(
        19, "en", "ceb",
        "The fan at the front of the room is broken.",
        "Guba ang bentilador sa likod sa classroom.",
        false, "different-asset-same-room"
    ),

    pair(
        20, "en", "ceb",
        "The wall fan near the window does not rotate.",
        "Dili mosiga ang suga duol sa bintana.",
        false, "different-electrical-problem"
    ),

    // English - Mixed

    pair(
        21, "en", "mixed",
        "The power socket near the laboratory sink is not working.",
        "Dili working ang power socket near the laboratory sink.",
        true, "cross-language"
    ),

    pair(
        22, "en", "mixed",
        "The light above the teacher's desk keeps flickering.",
        "Sige og flicker ang light above the teacher's desk.",
        true, "missing-floor",
        {},
        { floor: null }
    ),

    pair(
        23, "en", "mixed",
        "The wall fan near the exit has stopped rotating.",
        "Dili na motuyok ang wall fan near the exit.",
        true, "ai-category-fallback",
        {},
        {
            category_name: null,
            ai_category_name: "Electrical"
        }
    ),

    pair(
        24, "en", "mixed",
        "The power outlet beside the door is broken.",
        "Guba ang power outlet beside the door.",
        false, "different-room",
        {},
        { room: "Room 207" }
    ),

    pair(
        25, "en", "mixed",
        "The projector power cable is damaged.",
        "Guba ang computer power cable.",
        false, "different-asset-same-room"
    ),

    // Cebuano - Mixed

    pair(
        26, "ceb", "mixed",
        "Dili mosiga ang suga ibabaw sa pisara.",
        "Dili working ang light above the whiteboard.",
        true, "cross-language"
    ),

    pair(
        27, "ceb", "mixed",
        "Ang bentilador duol sa pultahan dili motuyok.",
        "Dili mo-rotate ang fan beside the door.",
        true, "cross-language-paraphrase"
    ),

    pair(
        28, "ceb", "mixed",
        "Guba ang suga sa classroom.",
        "Guba ang classroom light.",
        false, "different-floor",
        {},
        { floor: "4th Floor" }
    ),

    pair(
        29, "ceb", "mixed",
        "Dili moandar ang bentilador sa tuo.",
        "Dili working ang fan on the left side.",
        false, "different-asset-same-room"
    ),

    pair(
        30, "ceb", "mixed",
        "Dili mosiga ang suga duol sa bintana.",
        "Dili working ang electrical outlet near the window.",
        false, "different-electrical-problem"
    )
];