export const evaluationData = [
    // ENGLISH
    ["EN01", "en", "The lamp shade has a small cosmetic defect but the light works normally.", "Electrical", "Low"],
    ["EN02", "en", "The ventilation fan in the lecture room no longer rotates.", "Electrical", "Medium"],
    ["EN03", "en", "Smoke is coming from a classroom power socket.", "Electrical", "High"],

    ["EN04", "en", "The sink has a small cosmetic stain and works normally.", "Plumbing", "Low"],
    ["EN05", "en", "The washroom basin cannot drain and is unusable.", "Plumbing", "Medium"],
    ["EN06", "en", "Water is rapidly flooding the hallway from a ruptured pipe.", "Plumbing", "High"],

    ["EN07", "en", "The student desk has superficial marks but remains usable.", "Furniture", "Low"],
    ["EN08", "en", "The drawer of the classroom cabinet is jammed shut.", "Furniture", "Medium"],
    ["EN09", "en", "A tall storage cabinet is unstable and may fall on occupants.", "Furniture", "High"],

    ["EN10", "en", "The corridor wall has faded paint without visible damage.", "Structural", "Low"],
    ["EN11", "en", "The lecture room door is jammed and cannot close.", "Structural", "Medium"],
    ["EN12", "en", "Part of the ceiling appears unstable above an occupied classroom.", "Structural", "High"],

    ["EN13", "en", "The room identification sign has faded lettering.", "Others", "Low"],
    ["EN14", "en", "Accumulated rubbish is preventing normal use of the study area.", "Others", "Medium"],
    ["EN15", "en", "The designated emergency evacuation route is completely obstructed.", "Others", "High"],

    // BISAYA
    ["CE01", "ceb", "Hugaw ang tabon sa suga pero nag siga pa kini.", "Electrical", "Low"],
    ["CE02", "ceb", "Dili na motuyok ang bentilador sa among lawak.", "Electrical", "Medium"],
    ["CE03", "ceb", "Naay aso nga migawas sa saksakanan sa kuryente.", "Electrical", "High"],

    ["CE04", "ceb", "Naay gamay nga mantsa sa lababo pero magamit pa.", "Plumbing", "Low"],
    ["CE05", "ceb", "Barado ang lababo ug dili na magamit.", "Plumbing", "Medium"],
    ["CE06", "ceb", "Nibuto ang tubo ug kusog kaayo ang pagbaha sa agianan.", "Plumbing", "High"],

    ["CE07", "ceb", "Naay gamay nga garas ang lamesa pero magamit pa.", "Furniture", "Low"],
    ["CE08", "ceb", "Guba ang lingkuranan ug dili na malingkoran.", "Furniture", "Medium"],
    ["CE09", "ceb", "Hapit na matumba ang dakong aparador duol sa mga estudyante.", "Furniture", "High"],

    ["CE10", "ceb", "Nangatangtang ang pintal sa bungbong pero walay laing kadaot.", "Structural", "Low"],
    ["CE11", "ceb", "Dili na masirado ang bintana sa among lawak.", "Structural", "Medium"],
    ["CE12", "ceb", "Hapit na mahulog ang bahin sa kisame ibabaw sa mga estudyante.", "Structural", "High"],

    ["CE13", "ceb", "Luspad na ang mga letra sa karatula sa lawak.", "Others", "Low"],
    ["CE14", "ceb", "Daghan kaayong basura nga nakasamok sa paggamit sa lawak.", "Others", "Medium"],
    ["CE15", "ceb", "Nabara ang agianan para sa emerhensiya ug dili maagian.", "Others", "High"],

    // MIXED ENGLISH AND BISAYA
    ["MX01", "mixed", "Naay gamay nga scratch sa light cover pero working pa.", "Electrical", "Low"],
    ["MX02", "mixed", "Ang electric fan sa lecture room dili na moandar.", "Electrical", "Medium"],
    ["MX03", "mixed", "Naay smoke gikan sa electrical socket sa classroom.", "Electrical", "High"],

    ["MX04", "mixed", "Naay cosmetic stain sa restroom sink pero usable pa.", "Plumbing", "Low"],
    ["MX05", "mixed", "Ang toilet flush dili na working ug unusable na.", "Plumbing", "Medium"],
    ["MX06", "mixed", "Naay major pipe leak ug nagbaha na ang corridor.", "Plumbing", "High"],

    ["MX07", "mixed", "Naay minor scratches sa student table pero functional pa.", "Furniture", "Low"],
    ["MX08", "mixed", "Ang classroom chair guba na ug dili magamit.", "Furniture", "Medium"],
    ["MX09", "mixed", "Ang heavy cabinet hapit na matumba duol sa students.", "Furniture", "High"],

    ["MX10", "mixed", "Nag peel ang wall paint pero cosmetic damage ra.", "Structural", "Low"],
    ["MX11", "mixed", "Ang classroom window dili na ma-close properly.", "Structural", "Medium"],
    ["MX12", "mixed", "Ang ceiling panel hapit na mahulog sa occupied room.", "Structural", "High"],

    ["MX13", "mixed", "Ang room signage faded na pero readable pa.", "Others", "Low"],
    ["MX14", "mixed", "Daghan garbage sa study area nga dili na magamit properly.", "Others", "Medium"],
    ["MX15", "mixed", "Ang emergency exit blocked ug dili maagian.", "Others", "High"]

].map(([id, language, text, category, priority]) => ({
    id,
    language,
    text,
    category,
    priority
}));
