import {
    RecoveryAPI,
    clearSession
} from "./api.js";

const message = document.getElementById("recoveryMessage");
const forgotForm = document.getElementById("forgotForm");
const resetForm = document.getElementById("resetForm");

function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = `alert alert-${type}`;
}

function hideMessage() {
    message.textContent = "";
    message.className = "alert hidden";
}

function setLoading(button, loading, label) {
    button.disabled = loading;
    button.textContent = loading ? "Please wait..." : label;
}

window.lucide?.createIcons();

document.querySelectorAll(".password-toggle")
    .forEach(button => {
        button.addEventListener("click", () => {
            const input = document.getElementById(
                button.dataset.target
            );

            const visible = input.type === "password";

            input.type = visible ? "text" : "password";
            button.textContent = visible ? "Hide" : "Show";
            button.setAttribute(
                "aria-label",
                visible ? "Hide password" : "Show password"
            );
        });
    });

if (forgotForm) {

    const button = document.getElementById("sendButton");

    forgotForm.addEventListener("submit", async event => {

        event.preventDefault();
        hideMessage();

        const email = document
            .getElementById("email")
            .value.trim();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showMessage("Please enter a valid email address.");
            return;
        }

        setLoading(button, true, "Send reset link");

        try {

            const result = await RecoveryAPI.requestReset(email);

            showMessage(result.message, "success");

            forgotForm.reset();

            // UI cooldown; provider rate limits still apply.
            let remaining = 60;

            button.textContent = `Try again in ${remaining}s`;

            const timer = setInterval(() => {

                remaining--;

                if (remaining <= 0) {
                    clearInterval(timer);
                    setLoading(button, false, "Send reset link");
                } else {
                    button.textContent =
                        `Try again in ${remaining}s`;
                }

            }, 1000);

        } catch (error) {

            showMessage(error.message);

            setLoading(button, false, "Send reset link");

        }

    });

}

if (resetForm) {

    // Read recovery credentials into memory and
    // immediately remove them from the browser URL.

    const params = new URLSearchParams(
        window.location.hash.slice(1)
    );

    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const recoveryType = params.get("type");

    window.history.replaceState(
        {},
        "",
        window.location.pathname
    );

    async function initializeRecovery() {

        if (
            recoveryType !== "recovery" ||
            !accessToken ||
            !refreshToken
        ) {
            showMessage(
                "Invalid or expired recovery link. Please request a new link."
            );
            return;
        }

        try {

            const config = await RecoveryAPI.getConfig();

            const { createClient } = await import(
                "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm"
            );

            const recoveryClient = createClient(
                config.supabaseUrl,
                config.supabaseAnonKey,
                {
                    auth: {
                        persistSession: false,
                        autoRefreshToken: false,
                        detectSessionInUrl: false
                    }
                }
            );

            const { data, error } =
                await recoveryClient.auth.setSession({
                    access_token: accessToken,
                    refresh_token: refreshToken
                });

            if (error || !data?.session) {
                throw new Error("Invalid recovery session.");
            }

            const verified =
                await recoveryClient.auth.getUser();

            if (verified.error || !verified.data?.user) {
                throw new Error("Invalid recovery account.");
            }

            hideMessage();
            resetForm.classList.remove("hidden");

            const button =
                document.getElementById("resetButton");

            resetForm.addEventListener(
                "submit",
                async event => {

                    event.preventDefault();
                    hideMessage();

                    const password = document
                        .getElementById("newPassword")
                        .value;

                    const confirm = document
                        .getElementById("confirmPassword")
                        .value;

                    if (
                        password.length < 8 ||
                        new TextEncoder().encode(password).length > 72
                    ) {
                        showMessage(
                            "Use at least 8 characters and no more than 72 bytes."
                        );
                        return;
                    }

                    if (password !== confirm) {
                        showMessage("Passwords do not match.");
                        return;
                    }

                    setLoading(button, true, "Reset password");

                    try {

                        const result =
                            await recoveryClient.auth.updateUser({
                                password
                            });

                        if (result.error) {
                            showMessage(
                                "Unable to reset password. Try a different password or request a new recovery link."
                            );
                            return;
                        }

                        resetForm.reset();
                        resetForm.classList.add("hidden");

                        clearSession();

                        try {
                            await recoveryClient.auth.signOut({
                                scope: "global"
                            });
                        } catch {
                            // Password update has already succeeded.
                        }

                        showMessage(
                            "Password reset successful. Redirecting to sign in...",
                            "success"
                        );

                        setTimeout(() => {
                            window.location.replace("/");
                        }, 2000);

                    } catch {

                        showMessage(
                            "Unable to reset password. Please try again."
                        );

                    } finally {

                        setLoading(button, false, "Reset password");

                    }

                }
            );

        } catch {

            showMessage(
                "Unable to verify the recovery link. Please request a new link."
            );

        }

    }

    initializeRecovery();

}