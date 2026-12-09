import assert from "node:assert/strict";

import {
    analyzeMaintenanceReport
} from "../server/services/mock-ai.js";

const testCases = [

    {
        title: "Broken classroom chair",
        description:
            "The classroom chair is damaged and requires repair.",
        expectedCategory: "Furniture",
        expectedPriority: "Low"
    },

    {
        title: "Leaking restroom faucet",
        description:
            "Water is continuously leaking from the faucet.",
        expectedCategory: "Plumbing",
        expectedPriority: "Medium"
    },

    {
        title: "Exposed electrical wiring",
        description:
            "Exposed wiring was reported inside the classroom.",
        expectedCategory: "Electrical",
        expectedPriority: "High"
    },

    {
        title: "Large crack in classroom ceiling",
        description:
            "A large crack was reported in the ceiling.",
        expectedCategory: "Structural",
        expectedPriority: "High"
    },

    {
        title: "Missing classroom signage",
        description:
            "The classroom identification sign is missing.",
        expectedCategory: "Others",
        expectedPriority: "Low"
    },

    {
        title: "Broken electric fan",
        description:
            "The electric fan is not working.",
        expectedCategory: "Electrical",
        expectedPriority: "Medium"
    },

    {
        title: "Clogged restroom drain",
        description:
            "The restroom drain is clogged.",
        expectedCategory: "Plumbing",
        expectedPriority: "Medium"
    },

    {
        title: "Burst pipe",
        description:
            "A burst pipe was reported near the restroom.",
        expectedCategory: "Plumbing",
        expectedPriority: "High"
    }

];

let passed = 0;

console.log("==============================");
console.log("FIXIT AI - MOCK AI TESTING");
console.log("==============================");

for (const test of testCases) {

    try {

        const result =
            analyzeMaintenanceReport(test);

        assert.equal(
            result.category,
            test.expectedCategory
        );

        assert.equal(
            result.priority,
            test.expectedPriority
        );

        assert.equal(
            result.provider,
            "mock"
        );

        assert.ok(
            result.reason.startsWith("[MOCK AI")
        );

        console.log(`PASS: ${test.title}`);

        console.log(
            `Category: ${result.category}`
        );

        console.log(
            `Priority: ${result.priority}`
        );

        console.log("------------------------------");

        passed++;

    } catch (error) {

        console.error(`FAIL: ${test.title}`);

        console.error(error.message);

    }

}

try {

    assert.throws(() => {

        analyzeMaintenanceReport({
            title: "",
            description: ""
        });

    });

    console.log("PASS: Empty report validation");

    passed++;

} catch (error) {

    console.error("FAIL: Empty report validation");

}

const total = testCases.length + 1;

console.log("==============================");

console.log(`RESULT: ${passed}/${total} PASSED`);

console.log("==============================");

if (passed !== total) {

    process.exitCode = 1;

}