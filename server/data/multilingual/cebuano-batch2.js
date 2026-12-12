export const cebuanoBatch2 = [
    // ELECTRICAL
    ["Naluag ang tabon sa switch pero nagamit pa", "Electrical", "Low"],
    ["Dili na mabasa ang marka sa mga switch sa suga", "Electrical", "Low"],
    ["Dili na mobugnaw ang aircon bisan nakaandar", "Electrical", "Medium"],
    ["Kalit lang mapalong ang mga suga sa laboratoryo", "Electrical", "Medium"],
    ["Naay baho nga nasunog gikan sa electrical panel", "Electrical", "High"],
    ["Naay estudyante nga nakuryentihan sa guba nga saksakanan", "Electrical", "High"],

    // PLUMBING
    ["Gamay ra ang pagtulo sa gripo sa gawas", "Plumbing", "Low"],
    ["Nawala ang taklob sa kanal pero maayo pa ang agas", "Plumbing", "Low"],
    ["Dili moandar ang pang flush sa kasilyas", "Plumbing", "Medium"],
    ["Hinay kaayo ang agas sa tubig sa tibuok kasilyas", "Plumbing", "Medium"],
    ["Kusog ang tagas sa tubo duol sa mga kable sa kuryente", "Plumbing", "High"],
    ["Nagawas ang hugaw nga tubig sa kanal ug mikatag sa agianan", "Plumbing", "High"],

    // FURNITURE
    ["Naluag gamay ang kuptanan sa kabinet", "Furniture", "Low"],
    ["Nalubad ang kolor sa bangko pero lig-on pa", "Furniture", "Low"],
    ["Nabali ang sandiganan sa lingkuranan", "Furniture", "Medium"],
    ["Dili na magamit ang lamesa kay natangtang ang usa ka tiil", "Furniture", "Medium"],
    ["Naay hait nga metal nga migawas sa guba nga bangko", "Furniture", "High"],
    ["Nihugno ang dakong estante sa lawak nga adunay mga tawo", "Furniture", "High"],

    // STRUCTURAL
    ["Nalubad ang kolor sa pultahan pero maayo pa kini", "Structural", "Low"],
    ["Naay gamay nga garas sa salog nga walay babag sa paglakaw", "Structural", "Low"],
    ["Naguba ang kandado sa pultahan sa lawak", "Structural", "Medium"],
    ["Naay natangtang nga baldosa sa bakanteng lawak", "Structural", "Medium"],
    ["Nadugangan ang dakong liki sa haligi sa bilding", "Structural", "High"],
    ["Naay nabuak nga bildo nga nagbitay sa ibabaw sa agianan", "Structural", "High"],

    // OTHERS
    ["Kinahanglan ilisan ang karaan nga marka sa basurahan", "Others", "Low"],
    ["Hugaw ang karatula sa direksyon sa bilding", "Others", "Low"],
    ["Daghang ilaga sa tipiganan sa mga gamit", "Others", "Medium"],
    ["Naay baho nga basura nga nakasamok sa mga klase", "Others", "Medium"],
    ["Nawala ang kinahanglan nga pamatay sa sunog sa laboratoryo", "Others", "High"],
    ["Naay wala mailhing delikadong substansiya nga naula sa agianan", "Others", "High"]

].map(([text, category, priority], index) => ({
    id: `TR-CEB-${String(index + 31).padStart(4, "0")}`,
    language: "ceb",
    source: "synthetic",
    text,
    category,
    priority
}));
