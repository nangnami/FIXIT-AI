import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "../server/routes/auth.routes.js";
import dashboardRoutes from "../server/routes/dashboard.routes.js";
import reportsRoutes from "../server/routes/reports.routes.js";
import usersRoutes from "../server/routes/users.routes.js";
import notificationsRoutes from "../server/routes/notifications.routes.js";
import profileRoutes from "../server/routes/profile.routes.js";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ===================================
// SECURITY CONFIGURATION
// ===================================

app.disable("x-powered-by");

const supabaseOrigin = new URL(
    process.env.SUPABASE_URL
).origin;

const contentSecurityPolicy = [
    "default-src 'self'",
    "script-src 'self' https://unpkg.com https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `img-src 'self' data: blob: ${supabaseOrigin}`,
    `connect-src 'self' ${supabaseOrigin}`,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
].join("; ");

app.use((req, res, next) => {

    res.setHeader(
        "Content-Security-Policy",
        contentSecurityPolicy
    );

    res.setHeader(
        "Permissions-Policy",
        "camera=(), microphone=(), geolocation=()"
    );

    if (process.env.VERCEL) {
        res.setHeader(
            "Strict-Transport-Security",
            "max-age=31536000"
        );
    }

    next();
});

app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
});


app.use((req, res, next) => {

    res.setHeader("X-Content-Type-Options", "nosniff");

    res.setHeader("X-Frame-Options", "DENY");

    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

    next();

});

// ===================================
// MIDDLEWARE
// ===================================

app.use(express.json({
    limit: "100kb"
}));

app.use(express.urlencoded({
    extended: true,
    limit: "100kb"
}));

// ===================================
// HEALTH CHECK
// ===================================

app.get("/api/health", (req, res) => {

    res.status(200).json({

        success: true,

        application: "FIXIT AI",

        message: "Server is running successfully."

    });

});

// ===================================
// AUTHENTICATION ROUTES
// ===================================

app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/profile", profileRoutes);
// ===================================
// UNKNOWN API ROUTES
// ===================================

app.use("/api", (req, res) => {

    res.status(404).json({

        success: false,

        message: "API endpoint not found."

    });

});

// ===================================
// STATIC FRONTEND FILES
// ===================================

app.use(express.static(
    path.join(__dirname, "../public")
));

// ===================================
// PAGE NOT FOUND
// ===================================

app.use((req, res) => {

    res.status(404).send("Page not found.");

});

// ===================================
// GLOBAL ERROR HANDLER
// ===================================

app.use((error, req, res, next) => {

    console.error("Server error:", error.message);

    if (res.headersSent) {
        return next(error);
    }

    if (error.type === "entity.parse.failed") {

        return res.status(400).json({

            success: false,

            message: "Invalid JSON request."

        });

    }

    if (error.type === "entity.too.large") {

        return res.status(413).json({

            success: false,

            message: "Request is too large."

        });

    }

    return res.status(500).json({

        success: false,

        message: "An unexpected server error occurred."

    });

});

// ===================================
// LOCAL DEVELOPMENT SERVER
// ===================================

if (!process.env.VERCEL) {

    app.listen(PORT, () => {

        console.log("==============================");
        console.log("FIXIT AI SERVER");
        console.log(`Running at http://localhost:${PORT}`);
        console.log("==============================");

    });

}

export default app;