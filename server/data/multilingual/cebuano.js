export const cebuanoTrainingData = [
    // ELECTRICAL - LOW
    { text: "Hinay na ang kahayag sa suga sa pasilyo", category: "Electrical", priority: "Low" },
    { text: "Usahay mokidlap ang suga pero mosiga pa", category: "Electrical", priority: "Low" },

    // ELECTRICAL - MEDIUM
    { text: "Dili na motuyok ang bentilador sa lawak", category: "Electrical", priority: "Medium" },
    { text: "Walay kuryente ang mga saksakanan sa lawak", category: "Electrical", priority: "Medium" },

    // ELECTRICAL - HIGH
    { text: "Naay aso gikan sa kahon sa kuryente", category: "Electrical", priority: "High" },
    { text: "Naay nagkidlap nga alambre duol sa mga estudyante", category: "Electrical", priority: "High" },

    // PLUMBING - LOW
    { text: "Luag ang kuptanan sa gripo pero magamit pa", category: "Plumbing", priority: "Low" },
    { text: "Gamay ra ang pagtulo sa tubig sa hugasanan", category: "Plumbing", priority: "Low" },

    // PLUMBING - MEDIUM
    { text: "Dili moawas ang tubig gikan sa hugasanan", category: "Plumbing", priority: "Medium" },
    { text: "Walay tubig sa kasilyas sukad ganina", category: "Plumbing", priority: "Medium" },

    // PLUMBING - HIGH
    { text: "Nibuto ang tubo ug nabahaan ang lawak", category: "Plumbing", priority: "High" },
    { text: "Nagawas ang hugaw nga tubig gikan sa kasilyas ngadto sa pasilyo", category: "Plumbing", priority: "High" },

    // FURNITURE - LOW
    { text: "Nangatangtang ang pintal sa lamesa", category: "Furniture", priority: "Low" },
    { text: "Naay gagmay nga garas sa lingkuranan", category: "Furniture", priority: "Low" },

    // FURNITURE - MEDIUM
    { text: "Nabali ang tiil sa lingkuranan ug dili na magamit", category: "Furniture", priority: "Medium" },
    { text: "Dili na masirado ang pultahan sa aparador", category: "Furniture", priority: "Medium" },

    // FURNITURE - HIGH
    { text: "Hapit na matumba ang dako nga aparador duol sa mga estudyante", category: "Furniture", priority: "High" },
    { text: "Nagkabuak ang estante ug hapit na mahugno samtang gigamit", category: "Furniture", priority: "High" },

    // STRUCTURAL - LOW
    { text: "Nanglapas ang pintal sa bungbong", category: "Structural", priority: "Low" },
    { text: "Naay gamay nga mantsa sa kisame", category: "Structural", priority: "Low" },

    // STRUCTURAL - MEDIUM
    { text: "Dili na masirado ang bintana sa lawak", category: "Structural", priority: "Medium" },
    { text: "Motulo ang atop kung mag ulan ug mabasa ang lawak", category: "Structural", priority: "Medium" },

    // STRUCTURAL - HIGH
    { text: "Naay bahin sa kisame nga hapit mahulog sa pasilyo", category: "Structural", priority: "High" },
    { text: "Luag kaayo ang barandilya sa hagdanan ug delikado gamiton", category: "Structural", priority: "High" },

    // OTHERS - LOW
    { text: "Nawala ang karatula sa ngalan sa lawak", category: "Others", priority: "Low" },
    { text: "Kinahanglan limpyohan ang pisara sa pahibalo", category: "Others", priority: "Low" },

    // OTHERS - MEDIUM
    { text: "Daghan kaayong basura sulod sa lawak", category: "Others", priority: "Medium" },
    { text: "Daghang uk ok sa lawak nga nakasamok sa klase", category: "Others", priority: "Medium" },

    // OTHERS - HIGH
    { text: "Nababagan ang agianan para sa emerhensiya", category: "Others", priority: "High" },
    { text: "Naay delikadong kemikal nga naula sa laboratoryo", category: "Others", priority: "High" }
].map((sample, index) => ({
    id: `TR-CEB-${String(index + 1).padStart(4, "0")}`,
    language: "ceb",
    source: "synthetic",
    ...sample
}));
