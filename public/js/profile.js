import {
    ProfileAPI,
    apiRequest,
    isAuthenticated,
    clearSession
} from "./api.js";

import {
    initializeLayout,
    formatDate,
    refreshIcons
} from "./layout.js";

const $ = id => document.getElementById(id);

let profile = null;
let busy = false;

function feedback(id, message, type = "success") {
    const element = $(id);

    element.textContent = message;
    element.className = `pf-feedback ${type}`;
    element.setAttribute(
        "role",
        type === "error" ? "alert" : "status"
    );
}

function clearFeedback(id) {
    $(id).textContent = "";
    $(id).className = "pf-feedback hidden";
}

function initials(user) {
    return (
        (user.first_name?.[0] || "") +
        (user.last_name?.[0] || "")
    ).toUpperCase() || "U";
}

function syncLayout(user) {
    const name = `${user.first_name} ${user.last_name}`;

    const sidebarName = document.querySelector(
        ".sidebar-user-info strong"
    );

    if (sidebarName) {
        sidebarName.textContent = name;
    }

    document.querySelectorAll(
        "#appSidebar .user-avatar, #appHeader .user-avatar"
    ).forEach(avatar => {
        avatar.textContent = initials(user);
    });
}

function renderProfile(user) {
    profile = user;

    $("profileAvatar").textContent = initials(user);

    $("profileName").textContent =
        `${user.first_name} ${user.last_name}`;

    $("profileEmail").textContent = user.email;
    $("profileRole").textContent = user.role;

    const status = user.is_active ? "Active" : "Inactive";

    $("profileStatus").textContent = status;

    $("profileStatus").classList.toggle(
        "inactive",
        !user.is_active
    );

    $("accountRole").textContent = user.role;
    $("memberSince").textContent = formatDate(user.created_at);
    $("lastUpdated").textContent = formatDate(user.updated_at);

    $("firstName").value = user.first_name;
    $("lastName").value = user.last_name;
    $("emailAddress").value = user.email;
    $("roleField").value = user.role;
    $("statusField").value = status;

    syncLayout(user);
    updateButtons();
}

function hasChanges() {
    if (!profile) return false;

    return (
        $("firstName").value !== profile.first_name ||
        $("lastName").value !== profile.last_name
    );
}

function updateButtons() {
    $("saveProfile").disabled = busy || !hasChanges();
    $("resetProfile").disabled = busy || !hasChanges();
    $("changePassword").disabled = busy;
    $("clearPassword").disabled = busy;
}

function setBusy(value) {
    busy = value;

    document.querySelectorAll(
        ".pf-form input:not([readonly]), .pf-password-toggle"
    ).forEach(element => {
        element.disabled = value;
    });

    updateButtons();
}

function validName(value) {
    return (
        value.length >= 1 &&
        value.length <= 100 &&
        !/[\u0000-\u001f\u007f]/.test(value)
    );
}

async function saveProfile(event) {
    event.preventDefault();

    if (busy || !profile) return;

    clearFeedback("personalFeedback");

    const firstName = $("firstName").value.trim();
    const lastName = $("lastName").value.trim();

    if (!validName(firstName) || !validName(lastName)) {
        feedback(
            "personalFeedback",
            "Enter valid first and last names of 1 to 100 characters.",
            "error"
        );
        return;
    }

    if (
        firstName === profile.first_name &&
        lastName === profile.last_name
    ) {
        renderProfile(profile);
        return;
    }

    setBusy(true);

    try {
        const result = await ProfileAPI.updateProfile({
            firstName,
            lastName
        });

        renderProfile(result.profile);

        feedback(
            "personalFeedback",
            result.message || "Profile updated successfully."
        );

    } catch (error) {
        feedback(
            "personalFeedback",
            error.message,
            "error"
        );
    } finally {
        setBusy(false);
    }
}

function resetProfile() {
    if (busy || !profile) return;

    renderProfile(profile);
    clearFeedback("personalFeedback");
}

function resetPasswords() {
    $("passwordForm").reset();

    document.querySelectorAll(
        ".pf-password-toggle"
    ).forEach(button => {

        const input = $(button.dataset.target);

        input.type = "password";

        button.innerHTML =
            '<i data-lucide="eye"></i>';

        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-label", "Show password");
    });

    refreshIcons();
}

async function changePassword(event) {
    event.preventDefault();

    if (busy) return;

    clearFeedback("passwordFeedback");

    const currentPassword = $("currentPassword").value;
    const newPassword = $("newPassword").value;
    const confirmPassword = $("confirmPassword").value;

    if (!currentPassword) {
        feedback(
            "passwordFeedback",
            "Enter your current password.",
            "error"
        );
        return;
    }

    if (
        newPassword.length < 8 ||
        new TextEncoder().encode(newPassword).length > 72
    ) {
        feedback(
            "passwordFeedback",
            "Use at least 8 characters and no more than 72 UTF-8 bytes.",
            "error"
        );
        return;
    }

    if (newPassword !== confirmPassword) {
        feedback(
            "passwordFeedback",
            "New passwords do not match.",
            "error"
        );
        return;
    }

    if (newPassword === currentPassword) {
        feedback(
            "passwordFeedback",
            "Choose a password different from your current password.",
            "error"
        );
        return;
    }

    if (!window.confirm(
        "Change your password? You will need to sign in again."
    )) {
        return;
    }

    setBusy(true);

    let completed = false;

    try {
        await ProfileAPI.changePassword({
            currentPassword,
            newPassword,
            confirmPassword
        });

        completed = true;

        resetPasswords();
        clearSession();

        feedback(
            "passwordFeedback",
            "Password changed successfully. Redirecting to sign in..."
        );

        window.setTimeout(() => {
            window.location.replace("/");
        }, 1200);

    } catch (error) {
        feedback(
            "passwordFeedback",
            error.message,
            "error"
        );
    } finally {
        if (!completed) {
            setBusy(false);
        }
    }
}

function bindEvents() {
    $("personalForm").addEventListener(
        "submit",
        saveProfile
    );

    $("passwordForm").addEventListener(
        "submit",
        changePassword
    );

    $("resetProfile").addEventListener(
        "click",
        resetProfile
    );

    $("clearPassword").addEventListener("click", () => {
        resetPasswords();
        clearFeedback("passwordFeedback");
    });

    ["firstName", "lastName"].forEach(id => {
        $(id).addEventListener("input", () => {
            clearFeedback("personalFeedback");
            updateButtons();
        });
    });

    document.querySelectorAll(
        ".pf-password-toggle"
    ).forEach(button => {

        button.addEventListener("click", () => {

            const input = $(button.dataset.target);
            const show = input.type === "password";

            input.type = show ? "text" : "password";

            button.innerHTML = show
                ? '<i data-lucide="eye-off"></i>'
                : '<i data-lucide="eye"></i>';

            button.setAttribute(
                "aria-pressed",
                String(show)
            );

            button.setAttribute(
                "aria-label",
                show ? "Hide password" : "Show password"
            );

            refreshIcons();
        });
    });
}

async function initialize() {
    if (!isAuthenticated()) {
        window.location.replace("/");
        return;
    }

    try {
        const [result, dashboard] = await Promise.all([
            ProfileAPI.getProfile(),
            apiRequest("/dashboard", {
                authenticated: true
            })
        ]);

        initializeLayout(
            result.profile,
            "My Profile",
            dashboard.statistics?.unreadNotifications || 0
        );

        renderProfile(result.profile);
        bindEvents();

        $("pageLoading").classList.add("hidden");
        $("appLayout").classList.remove("hidden");

        refreshIcons();

    } catch (error) {

        if (error.status === 401 || error.status === 403) {
            clearSession();
            window.location.replace("/");
            return;
        }

        $("pageLoading")
            .querySelector(".spinner")
            ?.remove();

        $("loadingMessage").textContent =
            error.message || "Unable to load your profile.";

        const retry = document.createElement("button");

        retry.type = "button";
        retry.textContent = "Retry";
        retry.className = "pf-primary";

        retry.addEventListener("click", () => {
            window.location.reload();
        });

        $("loadingMessage").after(retry);
    }
}

document.addEventListener("DOMContentLoaded", initialize);