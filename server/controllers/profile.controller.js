import { createAuthClient } from "../services/supabase.js";

const PROFILE_FIELDS = `
    id,
    first_name,
    last_name,
    email,
    role,
    is_active,
    created_at,
    updated_at
`;

function fail(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function validName(value) {
    return (
        typeof value === "string" &&
        value.trim().length > 0 &&
        [...value.trim()].length <= 100 &&
        !/[\u0000-\u001f\u007f-\u009f]/u.test(value)
    );
}

function validBody(body, allowedFields) {
    return (
        body &&
        typeof body === "object" &&
        !Array.isArray(body) &&
        Object.keys(body).every(
            key => allowedFields.includes(key)
        )
    );
}

// ===================================
// GET OWN PROFILE
// ===================================

export async function getMyProfile(req, res) {
    try {
        const { data, error } = await req.supabase
            .from("profiles")
            .select(PROFILE_FIELDS)
            .eq("id", req.user.id)
            .eq("is_active", true)
            .maybeSingle();

        if (error) {
            return fail(
                res, 500,
                "Unable to retrieve your profile."
            );
        }

        if (!data) {
            return fail(
                res, 403,
                "Profile unavailable or account inactive."
            );
        }

        return res.status(200).json({
            success: true,
            profile: data
        });

    } catch {
        return fail(
            res, 500,
            "An unexpected profile error occurred."
        );
    }
}

// ===================================
// UPDATE OWN PROFILE
// ===================================

export async function updateMyProfile(req, res) {
    try {
        if (!validBody(req.body, [
            "firstName",
            "lastName"
        ])) {
            return fail(
                res, 400,
                "Only first and last names can be updated."
            );
        }

        const { firstName, lastName } = req.body;

        if (!validName(firstName) || !validName(lastName)) {
            return fail(
                res, 400,
                "Enter valid first and last names of 1 to 100 characters."
            );
        }

        const { data, error } = await req.supabase.rpc(
            "update_my_profile",
            {
                p_first_name: firstName.trim(),
                p_last_name: lastName.trim()
            }
        );

        if (error) {
            if (error.code === "22023") {
                return fail(res, 400, "Invalid profile information.");
            }

            if (error.code === "42501") {
                return fail(res, 403, "Profile update is not permitted.");
            }

            return fail(res, 500, "Unable to update your profile.");
        }

        if (!data?.success || !data?.profile) {
            return fail(res, 500, "Profile update could not be verified.");
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            profile: data.profile
        });

    } catch {
        return fail(
            res, 500,
            "An unexpected profile update error occurred."
        );
    }
}

// ===================================
// CHANGE OWN PASSWORD
// ===================================

export async function changeMyPassword(req, res) {
    let authClient;
    let signedIn = false;

    try {
        if (!validBody(req.body, [
            "currentPassword",
            "newPassword",
            "confirmPassword"
        ])) {
            return fail(res, 400, "Invalid password request.");
        }

        const {
            currentPassword,
            newPassword,
            confirmPassword
        } = req.body;

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string" ||
            !currentPassword ||
            Buffer.byteLength(currentPassword, "utf8") > 72
        ) {
            return fail(
                res, 400,
                "Complete all password fields correctly."
            );
        }

        if (
            newPassword.length < 8 ||
            Buffer.byteLength(newPassword, "utf8") > 72
        ) {
            return fail(
                res, 400,
                "Password must contain at least 8 characters and must not exceed 72 bytes."
            );
        }

        if (newPassword !== confirmPassword) {
            return fail(
                res, 400,
                "New passwords do not match."
            );
        }

        if (currentPassword === newPassword) {
            return fail(
                res, 400,
                "Choose a password different from your current password."
            );
        }

        // Use an isolated authentication client.
        // Never use a shared authentication session.

        authClient = createAuthClient();

        const { data, error } =
            await authClient.auth.signInWithPassword({
                email: req.user.email,
                password: currentPassword
            });

        signedIn = Boolean(data?.session);

        if (error?.status === 429) {
            return fail(
                res, 429,
                "Too many attempts. Please try again later."
            );
        }

        if (error && error.code !== "invalid_credentials") {
            return fail(
                res, 400,
                "Unable to verify your current credentials."
            );
        }

        if (
            error ||
            !data?.session ||
            data?.user?.id !== req.user.id
        ) {
            return fail(
                res, 400,
                "Current password is incorrect."
            );
        }

        // Recheck account status before changing credentials.

        const { data: profile, error: profileError } =
            await req.supabase
                .from("profiles")
                .select("id, is_active")
                .eq("id", req.user.id)
                .eq("is_active", true)
                .maybeSingle();

        if (profileError) {
            return fail(res, 500, "Account verification failed.");
        }

        if (!profile) {
            return fail(res, 403, "Account is inactive or unavailable.");
        }

        // Update the freshly authenticated user's password.

        const { error: updateError } =
            await authClient.auth.updateUser({
                password: newPassword
            });

        if (updateError) {
            if (updateError.status === 429) {
                return fail(
                    res, 429,
                    "Too many attempts. Please try again later."
                );
            }

            return fail(
                res, 400,
                "Password update was rejected. Check your password requirements."
            );
        }

        // Revoke refresh sessions and require a new login.

        let sessionsRevoked = false;

        try {
            const { error: logoutError } =
                await authClient.auth.signOut({
                    scope: "global"
                });

            sessionsRevoked = !logoutError;

            if (sessionsRevoked) {
                signedIn = false;
            }
        } catch {
            sessionsRevoked = false;
        }

        return res.status(200).json({
            success: true,
            message: "Password updated successfully. Please sign in again.",
            requiresLogin: true,
            sessionsRevoked
        });

    } catch {
        return fail(
            res, 500,
            "An unexpected password update error occurred."
        );

    } finally {
        if (signedIn && authClient) {
            try {
                await authClient.auth.signOut({
                    scope: "local"
                });
            } catch {
                // Do not expose authentication details.
            }
        }
    }
}