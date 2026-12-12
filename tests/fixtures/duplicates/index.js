import { electricalDuplicatePairs } from "./electrical.js";
import { plumbingDuplicatePairs } from "./plumbing.js";
import { furnitureDuplicatePairs } from "./furniture.js";
import { structuralDuplicatePairs } from "./structural.js";
import { othersDuplicatePairs } from "./others.js";

export const duplicateDatasetVersion =
    "duplicate-development-v0.2";

export const duplicateDatasetBatches = [
    {
        category: "Electrical",
        pairs: electricalDuplicatePairs
    },
    {
        category: "Plumbing",
        pairs: plumbingDuplicatePairs
    },
    {
        category: "Furniture",
        pairs: furnitureDuplicatePairs
    },
    {
        category: "Structural",
        pairs: structuralDuplicatePairs
    },
    {
        category: "Others",
        pairs: othersDuplicatePairs
    }
];

export const duplicateDataset =
    duplicateDatasetBatches.flatMap(batch => batch.pairs);