import { createAuthClient } from "../services/supabase.js";

const GENERIC_MESSAGE =
    "If an eligible account exists for this email, a password reset link will be sent.";

export async function forgotPassword(req, res) {

    res.set("Cache-Control", "no-store");

    try {

        const body = req.body;

        if (
            !body ||
            typeof body !== "object" ||
            Array.isArray(body) ||
            Object.keys(body).some(key => key !== "email") ||
            typeof body.email !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        const email = body.email.trim().toLowerCase();

        if (
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        const appUrl =
            process.env.APP_URL || "http://localhost:3000";

        const redirectTo = new URL(
            "/pages/reset-password.html",
            appUrl
        ).href;

        const authClient = createAuthClient();

        const { error } =
            await authClient.auth.resetPasswordForEmail(
                email,
                { redirectTo }
            );

        if (error) {
            console.warn(
                "Password recovery request:",
                error.code || "provider_error"
            );
        }

        // Return the same response regardless of
        // whether the account exists or email was sent.

        return res.status(200).json({
            success: true,
            message: GENERIC_MESSAGE
        });

    } catch {

        return res.status(500).json({
            success: false,
            message: "Unable to process the request. Please try again later."
        });

    }
}

// Public configuration for the recovery page.
// Never return the service-role key.

export function getRecoveryConfig(req, res) {

    res.set("Cache-Control", "no-store");

    return res.status(200).json({
        success: true,
        supabaseUrl: process.env.SUPABASE_URL,
        supabaseAnonKey: process.env.SUPABASE_ANON_KEY
    });

}