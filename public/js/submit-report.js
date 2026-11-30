import {
    AuthAPI,
    ReportsAPI,
    isAuthenticated,
    clearSession,
    apiRequest,
    uploadReportPhoto
} from "./api.js";

import {
    initializeLayout,
    refreshIcons
} from "./layout.js";

// ===================================
// INITIALIZE PAGE
// ===================================

document.addEventListener("DOMContentLoaded", async () => {

    refreshIcons();

    if (!isAuthenticated()) {

        window.location.replace("/");

        return;

    }

    try {

        const data = await apiRequest("/dashboard", {
            authenticated: true
        });

        initializeLayout(
            data.user,
            "Submit Report",
            data.statistics.unreadNotifications
        );

        document.getElementById("pageLoading")
            .classList.add("hidden");

        document.getElementById("appLayout")
            .classList.remove("hidden");

        initializeReportForm();

        refreshIcons();

    } catch (error) {

        console.error(
            "Page initialization failed:",
            error.message
        );

        if (
            error.status === 401 ||
            error.status === 403
        ) {

            clearSession();

            window.location.replace("/");

            return;

        }

        const loading =
            document.getElementById("pageLoading");

        loading.textContent =
            "Unable to load this page. Please refresh.";

    }

});

// ===================================
// REPORT FORM
// ===================================

function initializeReportForm() {

    const form =
        document.getElementById("reportForm");

    const description =
        document.getElementById("description");

    const descriptionCount =
        document.getElementById("descriptionCount");

    const submitButton =
        document.getElementById("submitButton");

    const message =
        document.getElementById("reportMessage");

    const successCard =
        document.getElementById("successCard");

    let submitting = false;
let selectedPhoto = null;

let previewURL = null;

const photoInput =
    document.getElementById("photoInput");

const uploadArea =
    document.getElementById("uploadArea");

const photoPreview =
    document.getElementById("photoPreview");

const previewImage =
    document.getElementById("previewImage");

const photoError =
    document.getElementById("photoError");

const photoResult =
    document.getElementById("photoResult");

function clearPhoto() {

    selectedPhoto = null;

    photoInput.value = "";

    if (previewURL) {

        URL.revokeObjectURL(previewURL);

        previewURL = null;

    }

    previewImage.removeAttribute("src");

    photoPreview.classList.add("hidden");

    uploadArea.classList.remove("hidden");

    photoError.classList.add("hidden");

}

function showPhotoError(message) {

    photoError.textContent = message;

    photoError.classList.remove("hidden");

}

photoInput.addEventListener("change", () => {

    const file = photoInput.files[0];

    if (!file) return;

    clearPhoto();

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {

        showPhotoError(
            "Only JPG, PNG, and WebP images are allowed."
        );

        return;

    }

    if (file.size > 5 * 1024 * 1024) {

        showPhotoError(
            "Photo must not exceed 5 MB."
        );

        return;

    }

    if (file.size === 0) {

        showPhotoError("The selected file is empty.");

        return;

    }

    selectedPhoto = file;

    previewURL = URL.createObjectURL(file);

    previewImage.src = previewURL;

    document.getElementById("photoName")
        .textContent = file.name;

    document.getElementById("photoSize")
        .textContent =
            `${(file.size / 1024).toFixed(1)} KB`;

    uploadArea.classList.add("hidden");

    photoPreview.classList.remove("hidden");

    refreshIcons();

});

document.getElementById("removePhoto")
    .addEventListener("click", clearPhoto);
    // Character counter

    description.addEventListener("input", () => {

        descriptionCount.textContent =
            `${description.value.length} / 5000`;

    });

    // Show validation messages

    function showMessage(text, type = "error") {

        message.className = `alert alert-${type}`;

        message.textContent = text;

        message.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

    }

    function hideMessage() {

        message.classList.add("hidden");

        message.textContent = "";

    }

    // Loading state

    function setLoading(loading) {
photoInput.disabled = loading;

document.getElementById("removePhoto")
    .disabled = loading;
        submitting = loading;

        submitButton.disabled = loading;

        submitButton.innerHTML = loading
            ? `
                <i data-lucide="loader-circle"
                   class="spinner"></i>
                Submitting...
              `
            : `
                <i data-lucide="send"></i>
                Submit Report
              `;

        refreshIcons();

    }

    // Retrieve field values

    function getValue(id) {

        return document.getElementById(id)
            .value.trim();

    }

    // Submit report

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (submitting) return;

        hideMessage();

        const reportData = {

            title: getValue("title"),

            description: getValue("description"),

            building: getValue("building"),

            floor: getValue("floor"),

            room: getValue("room"),

            locationDetails:
                getValue("locationDetails")

        };

        // Validate title

        if (
            reportData.title.length < 3 ||
            reportData.title.length > 150
        ) {

            showMessage(
                "Please enter a title containing 3 to 150 characters."
            );

            return;

        }

        // Validate description

        if (
            reportData.description.length < 10 ||
            reportData.description.length > 5000
        ) {

            showMessage(
                "Please enter a description containing 10 to 5000 characters."
            );

            return;

        }

        // Validate building

        if (!reportData.building) {

            showMessage(
                "Please provide the building or campus area."
            );

            return;

        }

        setLoading(true);

        try {

            const data =
                await ReportsAPI.submit(reportData);
photoResult.className = "photo-result hidden";

photoResult.textContent = "";

if (selectedPhoto) {

    submitButton.innerHTML = `
        <i data-lucide="loader-circle"
           class="spinner"></i>
        Uploading photo...
    `;

    refreshIcons();

    try {

        await uploadReportPhoto(
            data.report.report_id,
            selectedPhoto
        );

        photoResult.textContent =
            "Supporting photo attached successfully.";

        photoResult.classList.remove("hidden");

    } catch (photoUploadError) {

        photoResult.textContent =
            "Your report was saved, but the photo could not be attached.";

        photoResult.classList.remove("hidden");

        photoResult.classList.add("warning");

    }

}

clearPhoto();
            document.getElementById(
                "successReportNumber"
            ).textContent =
                data.report.report_number;

            form.classList.add("hidden");

            successCard.classList.remove("hidden");

            form.reset();

            descriptionCount.textContent =
                "0 / 5000";

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

            refreshIcons();

        } catch (error) {

            if (
                error.status === 401 ||
                error.status === 403
            ) {

                clearSession();

                window.location.replace("/");

                return;

            }

            showMessage(error.message);

        } finally {

            setLoading(false);

        }

    });

    // Submit another report

    document.getElementById("newReportButton")
        .addEventListener("click", () => {
clearPhoto();

photoResult.className = "photo-result hidden";

photoResult.textContent = "";
            hideMessage();

            form.reset();

            descriptionCount.textContent =
                "0 / 5000";

            successCard.classList.add("hidden");

            form.classList.remove("hidden");

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        });

}