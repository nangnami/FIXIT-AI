import { englishBatch1 } from "./english-batch1.js";
import { englishBatch2 } from "./english-batch2.js";
import { cebuanoBatch1 } from "./cebuano-batch1.js";
import { cebuanoBatch2 } from "./cebuano-batch2.js";
import { mixedBatch1 } from "./mixed-batch1.js";
import { mixedBatch2 } from "./mixed-batch2.js";

export const validationDatasetVersion =
    "synthetic-validation-v0.2";

export const validationBatches = [
    { name: "English Batch 1", samples: englishBatch1 },
    { name: "English Batch 2", samples: englishBatch2 },
    { name: "Cebuano Batch 1", samples: cebuanoBatch1 },
    { name: "Cebuano Batch 2", samples: cebuanoBatch2 },
    { name: "Mixed Batch 1", samples: mixedBatch1 },
    { name: "Mixed Batch 2", samples: mixedBatch2 }
];

export const validationData = validationBatches.flatMap(
    batch => batch.samples
);