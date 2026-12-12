import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

import {
    trainingData
} from "../server/data/maintenance-training.js";

import {
    evaluationData
} from "../tests/fixtures/maintenance-evaluation.js";

import {
    AI_CATEGORIES,
    AI_PRIORITIES
} from "../server/services/ai-contract.js";

const normalize = text => text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const directory = new URL(
    "../server/data/multilingual/",
    import.meta.url
);

const files = readdirSync(directory)
    .filter(name =>
        name.endsWith(".js") && name !== "index.js"
    )
    .sort();

const multilingualData = [];

for (const file of files) {
    const module = await import(
        new URL(file, directory).href
    );

    const datasets = Object.values(module)
        .filter(Array.isArray);

    assert.equal(
        datasets.length,
        1,
        `Expected one dataset export: ${file}`
    );

    multilingualData.push(...datasets[0]);

    console.log(
        `LOADED: ${file} (${datasets[0].length} samples)`
    );
}

const originalData = trainingData.map((sample, index) => ({
    ...sample,
    id: `TR-EN-V1-${index + 1}`,
    language: "en",
    source: "synthetic"
}));

const combined = [
    ...originalData,
    ...multilingualData
];

const ids = new Set();
const texts = new Set();

const evaluationTexts = new Set(
    evaluationData.map(x => normalize(x.text))
);

for (const sample of combined) {
    assert.ok(sample.id);
    assert.ok(typeof sample.text === "string");

    const text = normalize(sample.text);

    assert.ok(text.length > 0);
    assert.ok(AI_CATEGORIES.includes(sample.category));
    assert.ok(AI_PRIORITIES.includes(sample.priority));

    assert.ok(
        ["en", "ceb", "mixed"].includes(sample.language)
    );

    assert.equal(sample.source, "synthetic");

    assert.ok(
        !ids.has(sample.id),
        `Duplicate ID: ${sample.id}`
    );

    assert.ok(
        !texts.has(text),
        `Duplicate text: ${sample.id}`
    );

    assert.ok(
        !evaluationTexts.has(text),
        `Evaluation overlap: ${sample.id}`
    );

    ids.add(sample.id);
    texts.add(text);
}

console.log("\n=== TRAINING DATASET SUMMARY ===");

console.log("Original samples:", originalData.length);
console.log("New samples:", multilingualData.length);
console.log("Total samples:", combined.length);
console.log("Unique IDs:", ids.size);
console.log("Unique texts:", texts.size);

console.log("\n=== LANGUAGE DISTRIBUTION ===");

console.table(
    ["en", "ceb", "mixed"].map(language => ({
        Language: language,
        Samples: combined.filter(
            x => x.language === language
        ).length
    }))
);

console.log("\n=== CATEGORY DISTRIBUTION ===");

console.table(
    AI_CATEGORIES.map(category => {
        const subset = combined.filter(
            x => x.category === category
        );

        return {
            Category: category,
            English: subset.filter(x => x.language === "en").length,
            Cebuano: subset.filter(x => x.language === "ceb").length,
            Mixed: subset.filter(x => x.language === "mixed").length,
            Total: subset.length
        };
    })
);

console.log("\n=== PRIORITY DISTRIBUTION ===");

console.table(
    AI_PRIORITIES.map(priority => ({
        Priority: priority,
        Samples: combined.filter(
            x => x.priority === priority
        ).length
    }))
);

console.log("\nExact evaluation overlap: NONE");
console.log("ALL TRAINING DATASET CHECKS PASSED");
