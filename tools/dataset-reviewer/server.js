import express from "express";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
    HOST,
    PORT,
    PUBLIC_ROOT,
    APP_VERSION
} from "./lib/config.js";

export function createReviewerApp() {
    const app = express();

    app.disable("x-powered-by");

    app.use((req, res, next) => {
        const allowedHosts = [
            `${HOST}:${PORT}`,
            `localhost:${PORT}`
        ];

        if (!allowedHosts.includes(req.headers.host)) {
            return res.status(403).json({
                error: "Invalid local host."
            });
        }

        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Referrer-Policy", "no-referrer");

        res.setHeader(
            "Content-Security-Policy",
            "default-src 'self'; " +
            "script-src 'self'; " +
            "style-src 'self'; " +
            "object-src 'none'; " +
            "base-uri 'none'; " +
            "frame-ancestors 'none'; " +
            "form-action 'self'"
        );

        next();
    });

    app.get("/api/health", (req, res) => {
        res.json({
            application: "FIXIT AI Dataset Reviewer",
            version: APP_VERSION,
            status: "ok",
            mode: "scaffolding",
            worksheetAccessEnabled: false,
            worksheetWritesEnabled: false,
            humanReviewEnabled: false,
            evaluationAuthorized: false
        });
    });

    app.use(express.static(PUBLIC_ROOT, {
        dotfiles: "deny",
        index: "index.html",
        redirect: false
    }));

    app.use((req, res) => {
        res.status(404).json({
            error: "Route not found."
        });
    });

    return app;
}

export function startReviewerServer() {
    const app = createReviewerApp();

    return app.listen(PORT, HOST, () => {
        console.log("FIXIT AI Dataset Reviewer");
        console.log(`Local URL: http://${HOST}:${PORT}`);
        console.log("Mode: scaffolding");
        console.log("Worksheet access: disabled");
        console.log("Worksheet writes: disabled");
    });
}

const directExecution = process.argv[1] &&
    pathToFileURL(resolve(process.argv[1])).href ===
        import.meta.url;

if (directExecution) {
    startReviewerServer();
}