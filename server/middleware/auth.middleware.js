import {
    supabaseAdmin,
    createUserClient
} from "../services/supabase.js";

// ===================================
// AUTHENTICATE USER
// ===================================

export async function authenticate(req, res, next) {

    try {

        const authorization = req.headers.authorization;

        if (
            !authorization ||
            !authorization.startsWith("Bearer ")
        ) {

            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });

        }

        const token = authorization.slice(7).trim();

        if (!token) {

            return res.status(401).json({
                success: false,
                message: "Missing access token."
            });

        }

        // Verify access token with Supabase

        const {
            data: { user },
            error: authError
        } = await supabaseAdmin.auth.getUser(token);

        if (authError || !user) {

            return res.status(401).json({
                success: false,
                message: "Invalid or expired session."
            });

        }

        // Retrieve user profile

        const {
            data: profile,
            error: profileError
        } = await supabaseAdmin
            .from("profiles")
            .select(`
                id,
                first_name,
                last_name,
                email,
                role,
                is_active,
                created_at
            `)
            .eq("id", user.id)
            .maybeSingle();

        if (profileError) {

            console.error(
                "Profile lookup failed:",
                profileError.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to retrieve user profile."
            });

        }

        if (!profile) {

            return res.status(403).json({
                success: false,
                message: "User profile not found."
            });

        }

        // Prevent inactive users from accessing the system

        if (!profile.is_active) {

            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated."
            });

        }

        // Attach verified user information to request

        req.user = {
            id: user.id,
            email: user.email,
            role: profile.role,
            profile
        };

        req.accessToken = token;

        // User-scoped client preserves database RLS

        req.supabase = createUserClient(token);

        next();

    } catch (error) {

        console.error(
            "Authentication error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Authentication failed."
        });

    }

}

// ===================================
// ROLE-BASED AUTHORIZATION
// ===================================

export function authorize(...allowedRoles) {

    return (req, res, next) => {

        if (!req.user) {

            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });

        }

        if (!allowedRoles.includes(req.user.role)) {

            return res.status(403).json({
                success: false,
                message: "You do not have permission to perform this action."
            });

        }

        next();

    };

}