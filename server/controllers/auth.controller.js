import {
    supabaseAdmin,
    createAuthClient,
    createUserClient
} from "../services/supabase.js";

// ===================================
// REGISTER ACCOUNT
// ===================================

export async function register(req, res) {

    try {

        const {
            firstName,
            lastName,
            email,
            password
        } = req.body ?? {};

        // Validate input types

        if (
            typeof firstName !== "string" ||
            typeof lastName !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {

            return res.status(400).json({
                success: false,
                message: "Please complete all required fields."
            });

        }

        const cleanFirstName = firstName.trim();
        const cleanLastName = lastName.trim();
        const cleanEmail = email.trim().toLowerCase();

        // Validate names

        if (
            !cleanFirstName ||
            !cleanLastName ||
            cleanFirstName.length > 100 ||
            cleanLastName.length > 100
        ) {

            return res.status(400).json({
                success: false,
                message: "Please enter valid first and last names."
            });

        }

        // Validate email

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            !emailPattern.test(cleanEmail) ||
            cleanEmail.length > 254
        ) {

            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });

        }

        // Validate password

        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {

            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters and must not exceed 72 bytes."
            });

        }

        const authClient = createAuthClient();

        // Create Supabase Auth account

        const { data, error } = await authClient.auth.signUp({

            email: cleanEmail,

            password,

            options: {

                data: {
                    first_name: cleanFirstName,
                    last_name: cleanLastName
                }

            }

        });

        if (error) {

            console.error(
                "Registration failed:",
                error.code
            );

            if (error.status === 429) {

                return res.status(429).json({
                    success: false,
                    message: "Too many attempts. Please try again later."
                });

            }

            return res.status(400).json({
                success: false,
                message: "Unable to register. Please check your details and try again."
            });

        }

        // Database trigger automatically creates
        // the profile with the Reporter role.

        return res.status(200).json({

            success: true,

            message: data.session
                ? "Registration successful. You may now sign in."
                : "If registration is available for this email, please check your inbox for a confirmation link.",

            requiresEmailConfirmation: !data.session

        });

    } catch (error) {

        console.error(
            "Registration error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "An unexpected registration error occurred."
        });

    }

}

// ===================================
// LOGIN ACCOUNT
// ===================================

export async function login(req, res) {

    try {

        const { email, password } = req.body ?? {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {

            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });

        }

        const authClient = createAuthClient();

        const { data, error } =
            await authClient.auth.signInWithPassword({

                email: email.trim().toLowerCase(),

                password

            });

        if (error || !data?.user || !data?.session) {

            if (error?.status === 429) {

                return res.status(429).json({
                    success: false,
                    message: "Too many login attempts. Please try again later."
                });

            }

            if (error?.code === "email_not_confirmed") {

                return res.status(403).json({
                    success: false,
                    message: "Please confirm your email before signing in."
                });

            }

            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });

        }

        // Retrieve the actual database profile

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
            .eq("id", data.user.id)
            .maybeSingle();

        if (profileError) {

            await authClient.auth.signOut({
                scope: "local"
            });

            console.error(
                "Profile retrieval failed:",
                profileError.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to retrieve account information."
            });

        }

        if (!profile) {

            await authClient.auth.signOut({
                scope: "local"
            });

            return res.status(403).json({
                success: false,
                message: "Account profile not found."
            });

        }

        // Reject deactivated accounts

        if (!profile.is_active) {

            await authClient.auth.signOut({
                scope: "local"
            });

            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Please contact the administrator."
            });

        }

        res.set("Cache-Control", "no-store");

        return res.status(200).json({

            success: true,

            message: "Login successful.",

            user: profile,

            session: {

                access_token: data.session.access_token,

                refresh_token: data.session.refresh_token,

                expires_at: data.session.expires_at,

                expires_in: data.session.expires_in

            }

        });

    } catch (error) {

        console.error(
            "Login error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "An unexpected login error occurred."
        });

    }

}

// ===================================
// GET CURRENT USER
// ===================================

export async function getCurrentUser(req, res) {

    res.set("Cache-Control", "no-store");

    return res.status(200).json({

        success: true,

        user: req.user.profile

    });

}

// ===================================
// LOGOUT ACCOUNT
// ===================================

export async function logout(req, res) {

    try {

        const authorization = req.headers.authorization;

        if (!authorization?.startsWith("Bearer ")) {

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

        const { error } =
            await supabaseAdmin.auth.admin.signOut(
                token,
                "local"
            );

        if (error) {

            return res.status(400).json({
                success: false,
                message: "Unable to end the server session."
            });

        }

        return res.status(200).json({
            success: true,
            message: "Logged out successfully."
        });

    } catch (error) {

        console.error(
            "Logout error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "An unexpected logout error occurred."
        });

    }

}