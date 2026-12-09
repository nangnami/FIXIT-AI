import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { supabaseAdmin } from "../services/supabase.js";

const policies = Object.freeze({
    login: {
        account: 10,
        ip: 50,
        window: 900
    },
    register: {
        account: 5,
        ip: 20,
        window: 3600
    },
    forgot_password: {
        account: 3,
        ip: 20,
        window: 900
    },
    change_password: {
        account: 5,
        window: 900
    }
});

function hashIdentifier(value) {
    const secret = process.env.RATE_LIMIT_SECRET;

    if (!secret || Buffer.from(secret, "base64").length < 32) {
        throw new Error("Rate limiting secret is missing or invalid.");
    }

    return createHmac(
        "sha256",
        Buffer.from(secret, "base64")
    )
        .update(value)
        .digest("hex");
}

function getClientIP(req) {
    const rawIP = process.env.VERCEL === "1"
        ? req.headers["x-vercel-forwarded-for"]
        : req.socket.remoteAddress;

    if (typeof rawIP !== "string") {
        throw new Error("Client IP unavailable.");
    }

    const ip = rawIP.trim().toLowerCase();

    if (!isIP(ip)) {
        throw new Error("Invalid client IP.");
    }

    return ip;
}

async function consume(action, identifier, max, window) {
    const { data, error } = await supabaseAdmin.rpc(
        "consume_rate_limit",
        {
            p_action: action,
            p_identifier_hash: hashIdentifier(identifier),
            p_max_requests: max,
            p_window_seconds: window
        }
    );

    if (
        error ||
        typeof data?.allowed !== "boolean" ||
        !Number.isInteger(data?.retry_after)
    ) {
        throw new Error("Rate limiting service unavailable.");
    }

    return data;
}

function rejectRequest(res, result) {
    res.setHeader(
        "Retry-After",
        String(Math.max(1, result.retry_after))
    );

    return res.status(429).json({
        success: false,
        message: "Too many requests. Please try again later."
    });
}

export function rateLimit(action) {
    const policy = policies[action];

    if (!policy) {
        throw new Error("Unknown rate limiting action.");
    }

    return async function (req, res, next) {
        try {
            res.setHeader("Cache-Control", "no-store");

            if (action === "change_password") {
                if (!req.user?.id) {
                    return res.status(401).json({
                        success: false,
                        message: "Authentication required."
                    });
                }

                const result = await consume(
                    action,
                    `user:${req.user.id}`,
                    policy.account,
                    policy.window
                );

                if (!result.allowed) {
                    return rejectRequest(res, result);
                }

                return next();
            }

            const ip = getClientIP(req);

            const ipResult = await consume(
                action,
                `ip:${ip}`,
                policy.ip,
                policy.window
            );

            if (!ipResult.allowed) {
                return rejectRequest(res, ipResult);
            }

            const email = typeof req.body?.email === "string"
                ? req.body.email.trim().toLowerCase()
                : "";

            if (
                email.length > 0 &&
                email.length <= 254 &&
                /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ) {
                const accountResult = await consume(
                    action,
                    `ip-email:${ip}:${email}`,
                    policy.account,
                    policy.window
                );

                if (!accountResult.allowed) {
                    return rejectRequest(res, accountResult);
                }
            }

            return next();

        } catch {
            console.error("[Rate Limit] Service unavailable.");

            return res.status(503).json({
                success: false,
                message: "Authentication temporarily unavailable."
            });
        }
    };
}