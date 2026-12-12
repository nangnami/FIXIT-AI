export const mixedTrainingData = [
    // ELECTRICAL - LOW
    ["Medyo dim na ang hallway lights pero mosiga pa", "Electrical", "Low"],
    ["Ang label sa circuit switch kay faded na", "Electrical", "Low"],
    ["Loose gamay ang plastic cover sa light switch", "Electrical", "Low"],
    ["Discolored ang lamp cover pero normal ang operation", "Electrical", "Low"],

    // ELECTRICAL - MEDIUM
    ["Dili na moandar ang exhaust fan sa comfort room", "Electrical", "Medium"],
    ["Walay power ang projector outlet sa lecture hall", "Electrical", "Medium"],
    ["Mag sige og off ang aircon during afternoon classes", "Electrical", "Medium"],
    ["Half sa laboratory lights dili na mosiga", "Electrical", "Medium"],

    // ELECTRICAL - HIGH
    ["Naay burning smell gikan sa power distribution box", "Electrical", "High"],
    ["Nag spark ang damaged extension cord duol sa students", "Electrical", "High"],
    ["Naay exposed live wires sa occupied computer laboratory", "Electrical", "High"],
    ["Naay electrical shock nga na-report sa equipment casing", "Electrical", "High"],

    // PLUMBING - LOW
    ["Loose gamay ang faucet knob pero controllable pa ang water", "Plumbing", "Low"],
    ["Naay slight discoloration sa basin surface", "Plumbing", "Low"],
    ["Occasional ra ang drip sa outdoor water tap", "Plumbing", "Low"],
    ["Ang sink stopper worn out na pero functional pa", "Plumbing", "Low"],

    // PLUMBING - MEDIUM
    ["Walay water supply sa handwashing station", "Plumbing", "Medium"],
    ["Nag overflow ang toilet bowl pero contained ra sa cubicle", "Plumbing", "Medium"],
    ["Hinay kaayo ang water pressure sa second floor", "Plumbing", "Medium"],
    ["Dili mo drain ang tubig sa laboratory washing area", "Plumbing", "Medium"],

    // PLUMBING - HIGH
    ["Nag spread ang sewage water ngadto sa occupied rooms", "Plumbing", "High"],
    ["Naay uncontrolled water leak duol sa power equipment", "Plumbing", "High"],
    ["Nag flood ang staircase tungod sa damaged water line", "Plumbing", "High"],
    ["Kusog ang water discharge gikan sa broken main supply pipe", "Plumbing", "High"],

    // FURNITURE - LOW
    ["Naay faded varnish sa wooden study desk", "Furniture", "Low"],
    ["Minor dents ra sa metal locker pero usable pa", "Furniture", "Low"],
    ["Ang chair cushion worn out na pero stable pa", "Furniture", "Low"],
    ["Naay cosmetic marks sa faculty office table", "Furniture", "Low"],

    // FURNITURE - MEDIUM
    ["Dili na ma-adjust ang height sa laboratory stool", "Furniture", "Medium"],
    ["Naguba ang drawer mechanism sa faculty desk", "Furniture", "Medium"],
    ["Detached ang backrest sa chair mao dili na magamit", "Furniture", "Medium"],
    ["Ang locker door dili na ma-lock properly", "Furniture", "Medium"],

    // FURNITURE - HIGH
    ["Naay unstable bookshelf nga posibleng mahugno sa occupied area", "Furniture", "High"],
    ["Sharp ang exposed metal sa damaged classroom seating", "Furniture", "High"],
    ["Nag collapse ang table frame samtang gigamit sa students", "Furniture", "High"],
    ["Ang loaded storage rack nag lean towards the walkway", "Furniture", "High"],

    // STRUCTURAL - LOW
    ["Naay faded paint sa exterior wall sa building", "Structural", "Low"],
    ["Minor discoloration sa ceiling nga walay active leak", "Structural", "Low"],
    ["Naay superficial scratches sa door frame", "Structural", "Low"],
    ["Worn out ang floor finish pero even pa ang surface", "Structural", "Low"],

    // STRUCTURAL - MEDIUM
    ["Dili na ma-open ang sliding window sa faculty room", "Structural", "Medium"],
    ["Naay roof leak nga nakasamok sa regular classes", "Structural", "Medium"],
    ["Naguba ang door hinge sa unused storage room", "Structural", "Medium"],
    ["Detached ang wall tiles sa closed maintenance area", "Structural", "Medium"],

    // STRUCTURAL - HIGH
    ["Nag move ang damaged stair railing kung mahikapan", "Structural", "High"],
    ["Naay widening crack sa building support column", "Structural", "High"],
    ["Loose ang overhead concrete fragment ibabaw sa walkway", "Structural", "High"],
    ["Naay unstable glass panel sa busy building entrance", "Structural", "High"],

    // OTHERS - LOW
    ["Outdated na ang information sa campus directory board", "Others", "Low"],
    ["Kinahanglan og cleaning ang announcement board", "Others", "Low"],
    ["Missing ang waste segregation label sa bin", "Others", "Low"],
    ["Faded na ang directional arrows sa campus signage", "Others", "Low"],

    // OTHERS - MEDIUM
    ["Daghang ants sa study tables nga nakasamok sa students", "Others", "Medium"],
    ["Unpleasant odor sa hallway nga naka-affect sa classes", "Others", "Medium"],
    ["Overflowing ang garbage bins sa student common area", "Others", "Medium"],
    ["Naay pest infestation sa academic storage room", "Others", "Medium"],

    // OTHERS - HIGH
    ["Unavailable ang required fire safety equipment sa occupied laboratory", "Others", "High"],
    ["Naay unknown chemical spill sa busy campus corridor", "Others", "High"],
    ["Naay heavy obstruction sa designated evacuation pathway", "Others", "High"],
    ["Naay suspected hazardous contamination sa occupied facility", "Others", "High"]

].map(([text, category, priority], index) => ({
    id: `TR-MX-${String(index + 1).padStart(4, "0")}`,
    language: "mixed",
    source: "synthetic",
    text,
    category,
    priority
}));
