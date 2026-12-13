import { fileURLToPath } from "node:url";

export const HOST = "127.0.0.1";
export const PORT = 3100;

export const PROJECT_ROOT = fileURLToPath(
    new URL("../../../", import.meta.url)
);

export const REVIEW_ROOT = fileURLToPath(
    new URL(
        "../../../docs/ai-development/duplicate-detection/review/",
        import.meta.url
    )
);

export const PUBLIC_ROOT = fileURLToPath(
    new URL("../public/", import.meta.url)
);

export const APP_VERSION = "0.1.0";

export const REVIEWERS = Object.freeze({
    1: "Naomi Trocio",
    2: "Vhanjosh Gaviola"
});

export const DATASET_COUNTS = Object.freeze({
    main: 150,
    insufficient: 30,
    active: 30
});

export const TOTAL_PAIRS = 210;