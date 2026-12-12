import {
    vocabularyMap,
    stopWords
} from "./vocabulary.js";

export function normalizeText(text) {
    return String(text ?? "")
        .normalize("NFKC")
        .toLowerCase()
        .replace(/\bcan['’]t\b/gu, "can not")
        .replace(/\bwon['’]t\b/gu, "will not")
        .replace(/n['’]t\b/gu, " not")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export function preprocessText(text, options = {}) {
    const {
        normalizeVocabulary = true,
        removeStopWords = true,
        includeBigrams = false
    } = options;

    const normalized = normalizeText(text);

    if (!normalized) return [];

    let tokens = normalized.split(" ");

    if (normalizeVocabulary) {
        tokens = tokens.map(token =>
            Object.hasOwn(vocabularyMap, token)
                ? vocabularyMap[token]
                : token
        );
    }

    if (removeStopWords) {
        tokens = tokens.filter(
            token => !stopWords.has(token)
        );
    }

    if (!includeBigrams) {
        return tokens;
    }

    const bigrams = [];

    for (let i = 0; i < tokens.length - 1; i++) {
        bigrams.push(
            `${tokens[i]}_${tokens[i + 1]}`
        );
    }

    return [...tokens, ...bigrams];
}

export function preprocessDataset(samples, options = {}) {
    return samples.map(sample => ({
        ...sample,
        tokens: preprocessText(sample.text, options)
    }));
}
