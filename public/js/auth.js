import {
    AuthAPI,
    isAuthenticated,
    clearSession
} from "./api.js";

document.addEventListener("DOMContentLoaded", async () => {

    // ===================================
    // ICONS
    // ===================================

    function refreshIcons() {

        if (window.lucide) {
            window.lucide.createIcons();
        }

    }

    refreshIcons();

    // ===================================
    // MESSAGE HANDLING
    // ===================================

    const authMessage = document.getElementById(
        "authMessage"
    );

    function showMessage(message, type = "error") {

        if (!authMessage) return;

        authMessage.textContent = message;

        authMessage.className =
            `alert alert-${type}`;

    }

    function hideMessage() {

        if (!authMessage) return;

        authMessage.className = "alert hidden";

        authMessage.textContent = "";

    }

    // ===================================
    // LOADING STATE
    // ===================================

    function setLoading(
        button,
        loading,
        defaultText
    ) {

        if (!button) return;

        button.disabled = loading;

        button.innerHTML = loading

            ? `
                <i data-lucide="loader-circle"
                   class="spinner"></i>
                Please wait...
              `

            : `
                ${defaultText}
                <i data-lucide="arrow-right"></i>
              `;

        refreshIcons();

    }

    // ===================================
    // EXISTING SESSION
    // ===================================

    if (isAuthenticated()) {

        try {

            await AuthAPI.getCurrentUser();

            window.location.replace(
                "/pages/dashboard.html"
            );

            return;

        } catch {

            clearSession();

        }

    }

    // ===================================
    // PASSWORD VISIBILITY
    // ===================================

    document.querySelectorAll(".password-toggle")
        .forEach(button => {

            button.addEventListener("click", () => {

                const input = document.getElementById(
                    button.dataset.target
                );

                if (!input) return;

                const isPassword =
                    input.type === "password";

                input.type = isPassword
                    ? "text"
                    : "password";

                button.innerHTML = isPassword

                    ? '<i data-lucide="eye-off"></i>'

                    : '<i data-lucide="eye"></i>';

                button.setAttribute(
                    "aria-label",
                    isPassword
                        ? "Hide password"
                        : "Show password"
                );

                refreshIcons();

            });

        });

    // ===================================
    // LOGIN
    // ===================================

    const loginForm = document.getElementById(
        "loginForm"
    );

    if (loginForm) {

        const loginButton = document.getElementById(
            "loginButton"
        );

        const params = new URLSearchParams(
            window.location.search
        );

        if (params.get("registered") === "true") {

            showMessage(
                "Registration completed. You may now sign in.",
                "success"
            );

            window.history.replaceState(
                {},
                "",
                "/"
            );

        }

        loginForm.addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                hideMessage();

                const email = document
                    .getElementById("email")
                    .value.trim();

                const password = document
                    .getElementById("password")
                    .value;

                if (!email || !password) {

                    showMessage(
                        "Email and password are required."
                    );

                    return;

                }

                setLoading(
                    loginButton,
                    true,
                    "Sign in"
                );

                try {

                    await AuthAPI.login(
                        email,
                        password
                    );

                    showMessage(
                        "Login successful. Redirecting...",
                        "success"
                    );

                    window.location.replace(
                        "/pages/dashboard.html"
                    );

                } catch (error) {

                    showMessage(error.message);

                    setLoading(
                        loginButton,
                        false,
                        "Sign in"
                    );

                }

            }
        );

    }

    // ===================================
    // FORGOT PASSWORD
    // ===================================

    const forgotPassword = document.getElementById(
        "forgotPassword"
    );

    if (forgotPassword) {

        forgotPassword.addEventListener(
            "click",
            event => {

                event.preventDefault();

                showMessage(
                    "Password recovery will be available in a later update."
                );

            }
        );

    }

    // ===================================
    // REGISTRATION
    // ===================================

    const registerForm = document.getElementById(
        "registerForm"
    );

    if (registerForm) {

        const firstName = document.getElementById(
            "firstName"
        );

        const lastName = document.getElementById(
            "lastName"
        );

        const email = document.getElementById(
            "email"
        );

        const password = document.getElementById(
            "password"
        );

        const confirmPassword = document.getElementById(
            "confirmPassword"
        );

        const strengthBar = document.getElementById(
            "strengthBar"
        );

        const strengthText = document.getElementById(
            "strengthText"
        );

        const passwordMatch = document.getElementById(
            "passwordMatch"
        );

        const registerButton = document.getElementById(
            "registerButton"
        );

        // ===================================
        // PASSWORD STRENGTH
        // ===================================

        function checkPasswordStrength() {

            const value = password.value;

            strengthBar.className = "strength-bar";

            if (!value) {

                strengthText.textContent =
                    "Use at least 8 characters.";

                return;

            }

            let score = 0;

            if (value.length >= 8) score++;

            if (value.length >= 12) score++;

            if (
                /[a-z]/.test(value) &&
                /[A-Z]/.test(value)
            ) score++;

            if (/[0-9]/.test(value)) score++;

            if (/[^A-Za-z0-9]/.test(value)) score++;

            let strength;

            if (value.length < 8 || score <= 1) {

                strength = "weak";

            } else if (score === 2) {

                strength = "fair";

            } else if (score === 3) {

                strength = "good";

            } else {

                strength = "strong";

            }

            strengthBar.classList.add(strength);

            strengthText.textContent =
                `Password strength: ${
                    strength.charAt(0).toUpperCase()
                    + strength.slice(1)
                }`;

        }

        // ===================================
        // PASSWORD MATCH
        // ===================================

        function checkPasswordMatch() {

            confirmPassword.classList.remove(
                "input-error",
                "input-success"
            );

            passwordMatch.className =
                "password-hint";

            if (!confirmPassword.value) {

                passwordMatch.textContent = "";

                return false;

            }

            if (
                password.value ===
                confirmPassword.value
            ) {

                passwordMatch.textContent =
                    "Passwords match.";

                passwordMatch.classList.add(
                    "match"
                );

                confirmPassword.classList.add(
                    "input-success"
                );

                return true;

            }

            passwordMatch.textContent =
                "Passwords do not match.";

            passwordMatch.classList.add(
                "mismatch"
            );

            confirmPassword.classList.add(
                "input-error"
            );

            return false;

        }

        password.addEventListener("input", () => {

            hideMessage();

            checkPasswordStrength();

            checkPasswordMatch();

        });

        confirmPassword.addEventListener(
            "input",
            () => {

                hideMessage();

                checkPasswordMatch();

            }
        );

        // ===================================
        // SUBMIT REGISTRATION
        // ===================================

        registerForm.addEventListener(
            "submit",
            async event => {

                event.preventDefault();

                hideMessage();

                const userData = {

                    firstName: firstName.value.trim(),

                    lastName: lastName.value.trim(),

                    email: email.value.trim(),

                    password: password.value

                };

                if (
                    !userData.firstName ||
                    !userData.lastName ||
                    !userData.email ||
                    !userData.password
                ) {

                    showMessage(
                        "Please complete all required fields."
                    );

                    return;

                }

                if (!email.validity.valid) {

                    showMessage(
                        "Please enter a valid email address."
                    );

                    return;

                }

                if (userData.password.length < 8) {

                    showMessage(
                        "Password must contain at least 8 characters."
                    );

                    return;

                }

                if (
                    new TextEncoder()
                        .encode(userData.password)
                        .length > 72
                ) {

                    showMessage(
                        "Password must not exceed 72 bytes."
                    );

                    return;

                }

                if (!checkPasswordMatch()) {

                    showMessage(
                        "Passwords do not match."
                    );

                    return;

                }

                setLoading(
                    registerButton,
                    true,
                    "Create account"
                );

                try {

                    const data = await AuthAPI.register(
                        userData
                    );

                    registerForm.reset();

                    checkPasswordStrength();

                    checkPasswordMatch();

                    if (
                        data.requiresEmailConfirmation
                    ) {

                        showMessage(
                            data.message,
                            "success"
                        );

                    } else {

                        window.location.replace(
                            "/?registered=true"
                        );

                    }

                } catch (error) {

                    showMessage(error.message);

                } finally {

                    setLoading(
                        registerButton,
                        false,
                        "Create account"
                    );

                }

            }
        );

    }

});