import { trainingData } from "../maintenance-training.js";
import { cebuanoTrainingData } from "./cebuano.js";
import { cebuanoBatch2 } from "./cebuano-batch2.js";
import { mixedTrainingData } from "./mixed.js";

const originalEnglishData = trainingData.map(
    (sample, index) => ({
        ...sample,
        id: `TR-EN-V1-${index + 1}`,
        language: "en",
        source: "synthetic"
    })
);

export const multilingualTrainingData = [
    ...originalEnglishData,
    ...cebuanoTrainingData,
    ...cebuanoBatch2,
    ...mixedTrainingData
];

export const datasetVersion = "multilingual-v0.1";
