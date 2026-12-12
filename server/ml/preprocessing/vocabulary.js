export const vocabularyMap = Object.freeze({
    // General maintenance
    guba: "broken",
    naguba: "broken",
    damaged: "broken",
    defective: "broken",
    naluag: "loose",
    luag: "loose",
    nabali: "broken",
    nabuak: "broken",
    nawala: "missing",
    mawala: "missing",
    delikado: "dangerous",

    // Electrical
    bentilador: "fan",
    ventilador: "fan",
    electricfan: "fan",
    suga: "light",
    lights: "light",
    kuryente: "electricity",
    alambre: "wire",
    wires: "wire",
    kable: "cable",
    saksakanan: "socket",
    sockets: "socket",
    outlets: "socket",
    outlet: "socket",
    aso: "smoke",

    // Plumbing
    gripo: "faucet",
    faucets: "faucet",
    tubig: "water",
    tubo: "pipe",
    pipes: "pipe",
    kasilyas: "toilet",
    toilets: "toilet",
    hugasanan: "sink",
    kanal: "drain",
    tagas: "leak",
    nagtagas: "leak",
    leaking: "leak",
    pagtulo: "drip",
    nabahaan: "flood",

    // Furniture
    lingkuranan: "chair",
    chairs: "chair",
    bangko: "bench",
    lamesa: "table",
    tables: "table",
    desks: "desk",
    aparador: "cabinet",
    kabinet: "cabinet",
    cabinets: "cabinet",
    estante: "shelf",
    shelves: "shelf",

    // Structural
    bungbong: "wall",
    walls: "wall",
    kisame: "ceiling",
    atop: "roof",
    salog: "floor",
    pultahan: "door",
    doors: "door",
    bintana: "window",
    windows: "window",
    hagdanan: "stairs",
    barandilya: "railing",
    baldosa: "tile",
    liki: "crack",
    haligi: "column",
    bildo: "glass",

    // Other maintenance
    basura: "garbage",
    ilaga: "rat",
    rats: "rat",
    karatula: "signage",
    pahibalo: "announcement",
    basurahan: "bin",
    bins: "bin",
    kemikal: "chemical",

    // Location and negation
    lawak: "room",
    pasilyo: "hallway",
    bilding: "building",
    estudyante: "student",
    students: "student",
    dili: "not",
    wala: "absent"
});

export const stopWords = new Set([
    // English
    "a", "an", "the", "of", "to",
    "in", "on", "at", "for", "from",
    "is", "are", "was", "were",
    "be", "been", "being",
    "it", "its", "this", "that",
    "these", "those",
    "our", "my", "their", "your",
    "and", "with",

    // Cebuano
    "ang", "sa", "og", "ug", "nga",
    "mga", "kay", "si", "ni",
    "among", "amongang", "akong",
    "imong", "ilang", "atong",
    "kini", "kana", "kadto",
    "jud", "gyud", "pud", "sad"
]);
