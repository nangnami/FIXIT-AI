import {
    ReportsAPI,
    ManagementAPI,
    apiRequest,
    isAuthenticated,
    clearSession
} from "./api.js";

import {

    initializeLayout,

    escapeHTML,

    refreshIcons

} from "./layout.js";

const params = new URLSearchParams(
    window.location.search
);

const reportId = params.get("id");

let loading = false;

// ===================================
// INITIALIZE PAGE
// ===================================

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        refreshIcons();

        if (!isAuthenticated()) {

            window.location.replace("/");

            return;

        }

        try {

            const dashboard = await apiRequest(
                "/dashboard",
                {
                    authenticated: true
                }
            );

            initializeLayout(

                dashboard.user,

                "Report Details",

                dashboard.statistics.unreadNotifications

            );

            document.getElementById("pageLoading")
                .classList.add("hidden");

            document.getElementById("appLayout")
                .classList.remove("hidden");

            document.getElementById("refreshDetails")
                .addEventListener("click", loadReport);

            initializeMaintenanceReview();

            await loadReport();

        } catch (error) {

            if (handleAuthError(error)) return;

            document.getElementById("pageLoading")
                .textContent =
                    "Unable to load this page. Please refresh.";

        }

    }
);

// ===================================
// AUTHENTICATION ERRORS
// ===================================

function handleAuthError(error) {

    if (
        error.status === 401 ||
        error.status === 403
    ) {

        clearSession();

        window.location.replace("/");

        return true;

    }

    return false;

}

// ===================================
// DATE FORMAT
// ===================================

function formatDateTime(value) {

    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

        return "Not available";

    }

    return new Intl.DateTimeFormat("en-PH", {

        month: "long",

        day: "numeric",

        year: "numeric",

        hour: "numeric",

        minute: "2-digit",

        hour12: true,

        timeZone: "Asia/Manila"

    }).format(date);

}

// ===================================
// LOAD REPORT
// ===================================

async function loadReport() {

    if (loading) return;

    const errorBox =
        document.getElementById("detailsError");

    const content =
        document.getElementById("detailsContent");

    const refreshButton =
        document.getElementById("refreshDetails");

    errorBox.classList.add("hidden");

    if (!reportId) {

        errorBox.textContent =
            "No report ID was provided.";

        errorBox.classList.remove("hidden");

        content.classList.add("hidden");

        return;

    }

    loading = true;

    refreshButton.disabled = true;

    refreshButton.innerHTML = `

        <i data-lucide="loader-circle"
           class="spinner"></i>

        Loading...

    `;

    refreshIcons();

    try {

        const data =
            await ReportsAPI.getDetails(reportId);

        renderHeader(data.report);

        renderProgress(data.report.status);

        renderInformation(data.report);

        renderPhoto(data.report);

        renderAI(data.report);

        renderIntelligence(
            data.report,
            data.intelligence,
            data.permissions
        );

        renderFeedback(data.report);

        renderHistory(data.history || []);

        await renderMaintenanceReview(
            data.report,
            data.permissions
        );

        content.classList.remove("hidden");

    } catch (error) {

        if (handleAuthError(error)) return;

        content.classList.add("hidden");

        errorBox.textContent = error.message;

        errorBox.classList.remove("hidden");

    } finally {

        loading = false;

        refreshButton.disabled = false;

        refreshButton.innerHTML = `

            <i data-lucide="refresh-cw"></i>

            Refresh

        `;

        refreshIcons();

    }

}

// ===================================
// BADGES
// ===================================

function statusBadge(status) {

    const classes = {

        "Pending": "status-pending",

        "In Progress": "status-in-progress",

        "Resolved": "status-resolved"

    };

    return `

        <span class="status-badge ${
            classes[status] || "status-pending"
        }">

            ${escapeHTML(status || "Pending")}

        </span>

    `;

}

function priorityBadge(priority) {

    const classes = {

        "Low": "priority-low",

        "Medium": "priority-medium",

        "High": "priority-high"

    };

    return `

        <span class="priority-badge ${
            classes[priority] || "priority-unassigned"
        }">

            ${escapeHTML(priority || "Unassigned")}

        </span>

    `;

}

// ===================================
// REPORT HEADER
// ===================================

function renderHeader(report) {

    document.getElementById("reportHeader")
        .innerHTML = `

            <div class="details-hero-top">

                <span class="details-reference">

                    ${escapeHTML(report.report_number)}

                </span>

                ${statusBadge(report.status)}

            </div>

            <h1>

                ${escapeHTML(report.title)}

            </h1>

            <div class="details-submitted">

                <i data-lucide="calendar"></i>

                Submitted
                ${escapeHTML(formatDateTime(report.created_at))}

            </div>

            <div class="details-metadata">

                <div>

                    <span class="details-label">

                        Official Category

                    </span>

                    <div class="details-value">

                        ${escapeHTML(
                            report.category_name ||
                            "Awaiting review"
                        )}

                    </div>

                </div>

                <div>

                    <span class="details-label">

                        Official Priority

                    </span>

                    ${priorityBadge(report.priority)}

                </div>

                <div>

                    <span class="details-label">

                        Last Updated

                    </span>

                    <div class="details-value">

                        ${escapeHTML(
                            formatDateTime(report.updated_at)
                        )}

                    </div>

                </div>

            </div>

        `;

}

// ===================================
// REPORT PROGRESS
// ===================================

function renderProgress(status) {

    const steps = [

        {
            name: "Pending",
            icon: "clock",
            caption: "Awaiting review"
        },

        {
            name: "In Progress",
            icon: "wrench",
            caption: "Maintenance ongoing"
        },

        {
            name: "Resolved",
            icon: "check-circle",
            caption: "Issue resolved"
        }

    ];

    const currentIndex = Math.max(

        0,

        steps.findIndex(
            step => step.name === status
        )

    );

    document.getElementById("reportProgress")
        .innerHTML = `

            <div class="report-progress">

                ${steps.map((step, index) => {

                    const completed =
                        index < currentIndex;

                    const current =
                        index === currentIndex;

                    return `

                        <div class="progress-step ${
                            completed
                                ? "completed"
                                : current
                                    ? "current"
                                    : ""
                        }">

                            <div class="progress-step-icon">

                                <i data-lucide="${
                                    completed
                                        ? "check"
                                        : step.icon
                                }"></i>

                            </div>

                            <div class="progress-step-label">

                                ${step.name}

                            </div>

                            <div class="progress-step-caption">

                                ${step.caption}

                            </div>

                        </div>

                    `;

                }).join("")}

            </div>

        `;

}

// ===================================
// REPORT INFORMATION
// ===================================

function renderInformation(report) {

    const location = [

        report.floor,

        report.room

    ].filter(Boolean).join(" · ");

    document.getElementById("reportInformation")
        .innerHTML = `

            <div class="details-field">

                <span class="details-label">

                    Description

                </span>

                <p class="details-description">${escapeHTML(
                    report.description
                )}</p>

            </div>

            <div class="details-field">

                <span class="details-label">

                    Reported Location

                </span>

                <div class="details-location">

                    <i data-lucide="map-pin"></i>

                    <div>

                        <h3>

                            ${escapeHTML(report.building)}

                        </h3>

                        <p>

                            ${escapeHTML(
                                location ||
                                "No additional floor or room specified"
                            )}

                        </p>

                    </div>

                </div>

            </div>

            <div class="details-field">

                <span class="details-label">

                    Additional Location Details

                </span>

                <p class="details-description">${escapeHTML(
                    report.location_details ||
                    "No additional details provided."
                )}</p>

            </div>

        `;

}

// ===================================
// EMPTY STATE
// ===================================

function emptyState(icon, title, description) {

    return `

        <div class="details-empty">

            <div class="details-empty-icon">

                <i data-lucide="${icon}"></i>

            </div>

            <h3>${escapeHTML(title)}</h3>

            <p>${escapeHTML(description)}</p>

        </div>

    `;

}

// ===================================
// SUPPORTING PHOTO
// ===================================

function renderPhoto(report) {

    const container =
        document.getElementById("reportPhoto");

    if (!report.has_photo) {

        container.innerHTML = emptyState(

            "image-off",

            "No photo attached",

            "This report was submitted without a supporting photo."

        );

        return;

    }

    if (!report.photo_url) {

        container.innerHTML = emptyState(

            "image-off",

            "Photo unavailable",

            "The photo could not be retrieved. Please refresh the report."

        );

        return;

    }

    // Use DOM properties instead of inserting
    // the signed URL directly into HTML.

    const image = document.createElement("img");

    image.className = "details-photo";

    image.alt = "Supporting maintenance report photo";

    image.referrerPolicy = "no-referrer";

    image.addEventListener("error", () => {

        if (!container.contains(image)) return;

        container.innerHTML = emptyState(

            "image-off",

            "Unable to display photo",

            "Refresh the report to request a new photo URL."

        );

        refreshIcons();

    });

    const caption = document.createElement("p");

    caption.className = "photo-caption";

    caption.innerHTML = `

        <i data-lucide="shield-check"></i>

        Private attachment · Secure access

    `;

    container.replaceChildren(image, caption);

    image.src = report.photo_url;

}

// ===================================
// AI RECOMMENDATIONS
// ===================================

function getAIModelDescription(report) {
    const reason = String(report.ai_reason || "");

    if (reason.startsWith("[NAIVE BAYES ML]")) {
        return "Generated using the Multinomial Naive Bayes machine-learning model.";
    }

    if (reason.startsWith("[OLLAMA AI]")) {
        return "Generated using the Qwen language model through Ollama.";
    }

    if (reason.startsWith("[MOCK AI")) {
        return "Historical recommendation generated by the previous rule-based system.";
    }

    return "Generated by an earlier classification service. Model information is unavailable.";
}


function renderOrganizedAIExplanation(report) {
    const reason = String(report.ai_reason || "").trim();

    const prefix = "[MULTILINGUAL COMPLEMENT NAIVE BAYES]";

    if (!reason.startsWith(prefix)) {
        return '<div class="ai-reason">' +
            escapeHTML(reason || "No explanation available.") +
            '</div>';
    }

    function readField(label) {
        const start = reason.indexOf(label + ": ");

        if (start === -1) return "";

        const value = reason.slice(start + label.length + 2);

        const end = value.search(/\.\s+(?=[A-Z])|\.$/);

        return (end === -1 ? value : value.slice(0, end)).trim();
    }

    const category =
        readField("Predicted category") ||
        report.ai_category_name ||
        "Unavailable";

    const predicted = readField("Predicted priority");

    const priority =
        readField("Assessed priority") ||
        report.ai_priority ||
        "Unavailable";

    const urgencyScore = readField("Urgency score");

    const indicators = readField("Potential urgency indicators");

    const categoryScore = readField("Category model score");
    const priorityScore = readField("Priority model score");

    const categoryMessages = {
        Electrical: "The report contains information related to electrical maintenance issues.",
        Plumbing: "The report contains information related to water or plumbing issues.",
        Furniture: "The report contains information related to damaged or faulty furniture.",
        Structural: "The report contains information related to building or structural issues.",
        Others: "The report was classified under other maintenance concerns."
    };

    const categoryText =
        categoryMessages[category] ||
        "The suggested category is " + category + ".";

    let priorityText =
        "The AI suggests " + priority.toLowerCase() +
        " priority based on the reported issue.";

    if (predicted && predicted !== priority) {
        priorityText =
            "The initial priority was " + predicted +
            ". It was adjusted to " + priority +
            " after checking for urgency indicators.";
    }

    let urgencyText =
        "Urgency information is unavailable. Staff review is required.";

    if (indicators === "None detected") {
        urgencyText =
            "No additional urgency indicators were detected. " +
            "The suggested priority remains " + priority +
            ". Staff must still verify the actual condition.";
    } else if (indicators) {
        urgencyText =
            "Potential urgency indicators were detected: " +
            indicators + ". These require staff verification.";
    }

    const actions = {
        High: "Prioritize inspection by maintenance personnel and confirm the actual urgency.",
        Medium: "Schedule a maintenance inspection and determine the appropriate repair.",
        Low: "Include the issue in routine maintenance review and confirm its condition."
    };

    const actionText =
        actions[priority] ||
        "Have maintenance personnel inspect and assess the reported issue.";

    function section(title, content) {
        return '<div class="ai-explanation-section">' +
            '<h4>' + escapeHTML(title) + '</h4>' +
            '<p>' + escapeHTML(content) + '</p>' +
            '</div>';
    }

    function technicalRow(label, value) {
        return '<div class="ai-technical-row">' +
            '<span>' + escapeHTML(label) + '</span>' +
            '<strong>' + escapeHTML(value || "Unavailable") +
            '</strong></div>';
    }

    return '<div class="ai-organized-explanation">' +

        section("Category Assessment", categoryText) +
        section("Priority Assessment", priorityText) +
        section("Urgency Assessment", urgencyText) +
        section("Recommended Action", actionText) +

        '<div class="ai-explanation-note">' +
        'AI-generated suggestions are subject to maintenance staff verification.' +
        '</div>' +

        '<details class="ai-technical-details">' +
        '<summary>Technical Details</summary>' +
        '<div class="ai-technical-content">' +

        technicalRow("Algorithm", "Complement Naive Bayes") +
        technicalRow("Feature Extraction", "TF-IDF") +
        technicalRow("Initial Priority", predicted) +
        technicalRow("Assessed Priority", priority) +
        technicalRow("Category Model Score", categoryScore) +
        technicalRow("Priority Model Score", priorityScore) +
        technicalRow("Urgency Score", urgencyScore) +

        '<p class="ai-score-note">' +
        'Model scores do not represent verified prediction accuracy.' +
        '</p>' +

        '<details class="ai-original-explanation">' +
        '<summary>Original AI Output</summary>' +
        '<p>' + escapeHTML(reason) + '</p>' +
        '</details>' +

        '</div></details></div>';
}

function renderAI(report) {

    const container =
        document.getElementById("aiRecommendations");

    if (report.ai_status === "Failed") {

        container.innerHTML = emptyState(

            "alert-circle",

            "AI analysis unavailable",

            "Automatic analysis could not be completed. Maintenance staff can still review this report."

        );

        return;

    }

    if (report.ai_status !== "Completed") {

        container.innerHTML = emptyState(

            "clock",

            "AI analysis pending",

            "Category and priority recommendations will appear once the analysis is completed."

        );

        return;

    }

    container.innerHTML = `

        <div class="ai-details-banner">

            <i data-lucide="sparkles"></i>

            <div>

                <h3>AI Analysis Completed</h3>

                <p>
                    AI suggestions are based on the submitted report.
                    All recommendations are subject
                    to maintenance staff review.
                </p>

            </div>

        </div>

        <div class="details-field">

            <span class="details-label">

                Suggested Category

            </span>

            <div class="details-value">

                ${escapeHTML(
                    report.ai_category_name ||
                    "Unavailable"
                )}

            </div>

        </div>

        <div class="details-field">

            <span class="details-label">

                Suggested Priority

            </span>

            ${priorityBadge(report.ai_priority)}

        </div>

        <div class="details-field">

            <span class="details-label">

                AI Explanation

            </span>

            ${renderOrganizedAIExplanation(report)}

        </div>

    `;

}

// ===================================
// MAINTENANCE FEEDBACK
// ===================================

function renderFeedback(report) {

    const container =
        document.getElementById("maintenanceFeedback");

    if (
        !report.reviewed_at &&
        !report.resolution_notes
    ) {

        container.innerHTML = emptyState(

            "message-square",

            "Awaiting maintenance review",

            "Maintenance feedback will appear here once your report has been reviewed."

        );

        return;

    }

    container.innerHTML = `

        <div class="details-field">

            <span class="details-label">

                Reviewed At

            </span>

            <div class="details-value">

                ${escapeHTML(
                    formatDateTime(report.reviewed_at)
                )}

            </div>

        </div>

        <div class="details-field">

            <span class="details-label">

                Resolution Notes

            </span>

            <p class="details-description">${escapeHTML(
                report.resolution_notes ||
                "No resolution notes yet."
            )}</p>

        </div>

        ${report.resolved_at ? `

            <div class="details-field">

                <span class="details-label">

                    Resolved At

                </span>

                <div class="details-value">

                    ${escapeHTML(
                        formatDateTime(report.resolved_at)
                    )}

                </div>

            </div>

        ` : ""}

    `;

}

// ===================================
// HISTORY ICONS
// ===================================

function getHistoryIcon(action) {

    const icons = {

        "Report Submitted": "clipboard-check",

        "AI Analysis Completed": "sparkles",

        "Report Reviewed": "check-circle",

        "Status Updated": "activity",

        "Priority Updated": "flag",

        "Category Updated": "tags",

        "Report Resolved": "check-circle"

    };

    return icons[action] || "history";

}

// ===================================
// HISTORY TIMELINE
// ===================================

function renderHistory(history) {

    const container =
        document.getElementById("reportHistory");

    if (!history.length) {

        container.innerHTML = emptyState(

            "history",

            "No activity recorded",

            "Report updates will appear here."

        );

        return;

    }

    container.innerHTML = `

        <div class="history-timeline">

            ${history.map(item => `

                <div class="history-item">

                    <div class="history-icon">

                        <i data-lucide="${
                            getHistoryIcon(item.action)
                        }"></i>

                    </div>

                    <div class="history-content">

                        <h3>

                            ${escapeHTML(item.action)}

                        </h3>

                        <div class="history-date">

                            ${escapeHTML(
                                formatDateTime(item.created_at)
                            )}

                        </div>

                        ${item.remarks ? `

                            <p class="history-remarks">${escapeHTML(
                                item.remarks
                            )}</p>

                        ` : ""}

                        ${item.new_status ? `

                            <div class="history-change">

                                Status:

                                ${item.old_status
                                    ? escapeHTML(item.old_status) + " → "
                                    : ""
                                }

                                <strong>

                                    ${escapeHTML(item.new_status)}

                                </strong>

                            </div>

                        ` : ""}

                        ${item.new_priority ? `

                            <div class="history-change">

                                Priority:

                                ${item.old_priority
                                    ? escapeHTML(item.old_priority) + " → "
                                    : ""
                                }

                                <strong>

                                    ${escapeHTML(item.new_priority)}

                                </strong>

                            </div>

                        ` : ""}

                        ${item.new_category ? `

                            <div class="history-change">

                                Category:

                                ${item.old_category
                                    ? escapeHTML(item.old_category) + " → "
                                    : ""
                                }

                                <strong>

                                    ${escapeHTML(item.new_category)}

                                </strong>

                            </div>

                        ` : ""}

                    </div>

                </div>

            `).join("")}

        </div>

    `;

}

document.addEventListener("DOMContentLoaded", () => {
    const params = new URLSearchParams(window.location.search);

    if (params.get("source") !== "all") return;

    const backLink = document.querySelector(
        '.details-navigation a[href="/pages/my-reports.html"]'
    );

    if (backLink) {
        backLink.href = "/pages/all-reports.html";

        backLink.innerHTML = `
            <i data-lucide="arrow-left"></i>
            Back to All Reports
        `;

        refreshIcons();
    }
});


// ===================================
// MAINTENANCE REVIEW
// ===================================

let reviewReport = null;
let reviewAllowed = false;
let reviewSaving = false;
let reviewCategories = null;

function reviewElement(id) {
    return document.getElementById(id);
}

function initializeMaintenanceReview() {

    reviewElement("maintenanceReviewForm")
        .addEventListener(
            "submit",
            saveMaintenanceUpdate
        );

    reviewElement("reviewStatus")
        .addEventListener(
            "change",
            updateResolutionField
        );

    reviewElement("reviewResolutionNotes")
        .addEventListener("input", () => {

            const length =
                reviewElement("reviewResolutionNotes")
                    .value.length;

            reviewElement("resolutionCharacterCount")
                .textContent = `${length} / 5000`;

        });

    reviewElement("applyAIRecommendation")
        .addEventListener(
            "click",
            applyAIRecommendation
        );
}

// ===================================
// LOAD MAINTENANCE REVIEW
// ===================================

async function renderMaintenanceReview(
    report,
    permissions
) {

    const card =
        reviewElement("maintenanceReviewCard");

    reviewAllowed =
        permissions?.can_manage === true;

    reviewReport = reviewAllowed
        ? report
        : null;

    card.classList.add("hidden");

    if (!reviewAllowed) return;

    card.classList.remove("hidden");

    setReviewBusy(true);

    reviewElement("reviewError")
        .classList.add("hidden");

    reviewElement("reviewSuggestion")
        .classList.add("hidden");

    reviewElement("reviewSuccess")
        .classList.add("hidden");

    try {

        if (!reviewCategories) {

            const result =
                await ManagementAPI.getCategories();

            reviewCategories =
                result.categories || [];

        }

        const categorySelect =
            reviewElement("reviewCategory");

        categorySelect.replaceChildren(
            new Option("Select category", "")
        );

        for (const category of reviewCategories) {

            categorySelect.add(
                new Option(
                    category.category_name,
                    String(category.category_id)
                )
            );

        }

        categorySelect.value =
            report.category_id
                ? String(report.category_id)
                : "";

        reviewElement("reviewPriority").value =
            report.priority || "";

        reviewElement("reviewStatus").value =
            report.status || "Pending";

        reviewElement("reviewResolutionNotes").value =
            report.resolution_notes || "";

        updateResolutionField();

        renderReviewSuggestion(report);

        setReviewBusy(false);

    } catch (error) {

        if (handleAuthError(error)) return;

        reviewCategories = null;

        showReviewError(
            error.message ||
            "Unable to load maintenance categories."
        );

        setReviewBusy(true);

    }

    refreshIcons();
}

// ===================================
// AI SUGGESTIONS
// ===================================

function renderReviewSuggestion(report) {

    const suggestion =
        reviewElement("reviewSuggestion");

    const categoryAvailable =
        (reviewCategories || []).some(category =>
            String(category.category_id) ===
            String(report.ai_category_id)
        );

    const validPriority =
        ["Low", "Medium", "High"]
            .includes(report.ai_priority);

    const available =
        report.ai_status === "Completed" &&
        categoryAvailable &&
        validPriority;

    suggestion.classList.toggle(
        "hidden",
        !available
    );

    if (!available) return;

    reviewElement("reviewSuggestionText")
        .textContent =
            `Category: ${report.ai_category_name || "Suggested category"}\n` +
            `Priority: ${report.ai_priority}`;
}

function applyAIRecommendation() {

    if (
        !reviewAllowed ||
        !reviewReport ||
        reviewSaving ||
        loading
    ) return;

    const categorySelect =
        reviewElement("reviewCategory");

    const suggestedCategory =
        String(reviewReport.ai_category_id || "");

    const categoryExists =
        Array.from(categorySelect.options)
            .some(option =>
                option.value === suggestedCategory &&
                option.value !== ""
            );

    if (
        reviewReport.ai_status !== "Completed" ||
        !categoryExists ||
        !["Low", "Medium", "High"]
            .includes(reviewReport.ai_priority)
    ) {

        showReviewError(
            "A valid AI recommendation is not available."
        );

        return;

    }

    categorySelect.value =
        suggestedCategory;

    reviewElement("reviewPriority").value =
        reviewReport.ai_priority;

    reviewElement("reviewError")
        .classList.add("hidden");

    reviewElement("reviewSuccess")
        .classList.add("hidden");
}

// ===================================
// RESOLUTION NOTES
// ===================================

function updateResolutionField() {

    const resolved =
        reviewElement("reviewStatus").value ===
        "Resolved";

    const group =
        reviewElement("resolutionNotesGroup");

    const notes =
        reviewElement("reviewResolutionNotes");

    group.classList.toggle(
        "hidden",
        !resolved
    );

    notes.required = resolved;

    reviewElement("resolutionCharacterCount")
        .textContent =
            `${notes.value.length} / 5000`;
}

// ===================================
// REVIEW MESSAGES
// ===================================

function showReviewError(message) {

    const error =
        reviewElement("reviewError");

    error.textContent = message;

    error.classList.remove("hidden");

    reviewElement("reviewSuccess")
        .classList.add("hidden");
}

function showReviewSuccess(message) {

    const success =
        reviewElement("reviewSuccess");

    success.textContent = message;

    success.classList.remove("hidden");

    reviewElement("reviewError")
        .classList.add("hidden");
}

// ===================================
// REVIEW LOADING STATE
// ===================================

function setReviewBusy(busy) {

    const controls = [
        "reviewCategory",
        "reviewPriority",
        "reviewStatus",
        "reviewResolutionNotes",
        "applyAIRecommendation",
        "saveMaintenanceReview"
    ];

    for (const id of controls) {

        reviewElement(id).disabled = busy;

    }
}

// ===================================
// SAVE MAINTENANCE UPDATE
// ===================================

async function saveMaintenanceUpdate(event) {

    event.preventDefault();

    if (
        !reviewAllowed ||
        !reviewReport ||
        reviewSaving ||
        loading
    ) return;

    reviewElement("reviewError")
        .classList.add("hidden");

    reviewElement("reviewSuccess")
        .classList.add("hidden");

    const categoryId =
        Number(reviewElement("reviewCategory").value);

    const priority =
        reviewElement("reviewPriority").value;

    const status =
        reviewElement("reviewStatus").value;

    const resolutionNotes =
        reviewElement("reviewResolutionNotes")
            .value.trim();

    if (
        !Number.isSafeInteger(categoryId) ||
        categoryId < 1
    ) {

        showReviewError(
            "Please select an official category."
        );

        return;

    }

    if (
        !["Low", "Medium", "High"]
            .includes(priority)
    ) {

        showReviewError(
            "Please select an official priority."
        );

        return;

    }

    if (
        !["Pending", "In Progress", "Resolved"]
            .includes(status)
    ) {

        showReviewError(
            "Please select a valid maintenance status."
        );

        return;

    }

    if (
        status === "Resolved" &&
        !resolutionNotes
    ) {

        showReviewError(
            "Resolution notes are required."
        );

        return;

    }

    if (resolutionNotes.length > 5000) {

        showReviewError(
            "Resolution notes cannot exceed 5000 characters."
        );

        return;

    }

    // Confirm before resolving or reopening.

    if (
        status === "Resolved" &&
        reviewReport.status !== "Resolved"
    ) {

        const confirmed = window.confirm(
            "Mark this report as resolved?"
        );

        if (!confirmed) return;

    }

    if (
        reviewReport.status === "Resolved" &&
        status !== "Resolved"
    ) {

        const confirmed = window.confirm(
            "Reopen this resolved report? " +
            "Its current resolution notes and " +
            "resolution timestamp will be cleared."
        );

        if (!confirmed) return;

    }

    reviewSaving = true;

    const saveButton =
        reviewElement("saveMaintenanceReview");

    const refreshButton =
        reviewElement("refreshDetails");

    setReviewBusy(true);

    refreshButton.disabled = true;

    saveButton.innerHTML = `
        <i data-lucide="loader-circle"
           class="spinner"></i>
        Saving update...
    `;

    refreshIcons();

    let updateSaved = false;

    try {

        await ManagementAPI.manageReport(
            reportId,
            {
                categoryId,
                priority,
                status,
                resolutionNotes:
                    status === "Resolved"
                        ? resolutionNotes
                        : null
            }
        );

        updateSaved = true;

        // Retrieve the latest report, history,
        // progress and maintenance feedback.

        await loadReport();

        const detailsVisible =
            !reviewElement("detailsContent")
                .classList.contains("hidden");

        if (detailsVisible && reviewAllowed) {

            showReviewSuccess(
                "Maintenance update saved successfully."
            );

        } else {

            reviewElement("detailsError")
                .textContent =
                    "Update saved, but the report could " +
                    "not be refreshed. Please reload.";

            reviewElement("detailsError")
                .classList.remove("hidden");

        }

    } catch (error) {

        if (handleAuthError(error)) return;

        showReviewError(
            updateSaved
                ? "Update saved. Please refresh the report."
                : error.message ||
                  "Unable to save the maintenance update."
        );

    } finally {

        reviewSaving = false;

        setReviewBusy(
            !reviewAllowed ||
            reviewCategories === null
        );

        refreshButton.disabled = false;

        saveButton.innerHTML = `
            <i data-lucide="save"></i>
            Save Maintenance Update
        `;

        refreshIcons();

    }
}


document.addEventListener("DOMContentLoaded", () => {

    const notificationParams = new URLSearchParams(
        window.location.search
    );

    if (
        notificationParams.get("source") !==
        "notifications"
    ) return;

    const backLink = document.querySelector(
        '.details-navigation a[href="/pages/my-reports.html"]'
    );

    if (backLink) {

        backLink.href = "/pages/notifications.html";

        backLink.innerHTML = `
            <i data-lucide="arrow-left"></i>
            Back to Notifications
        `;

        refreshIcons();
    }
});


function renderIntelligence(report, intelligence, permissions) {

    const card = document.getElementById("intelligenceCard");
    const container = document.getElementById("intelligenceContent");

    card.classList.add("hidden");
    container.replaceChildren();

    if (permissions?.can_manage !== true) return;

    card.classList.remove("hidden");

    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) node.className = className;

        if (text !== undefined) {
            node.textContent = String(text);
        }

        return node;
    }

    function section(title) {
        const block = element("section", "intel-section");

        block.append(
            element("h3", "intel-heading", title)
        );

        container.append(block);

        return block;
    }

    function message(parent, text) {
        parent.append(
            element("p", "intel-message", text)
        );
    }

    function similarity(parent, value) {
        if (
            typeof value !== "number" ||
            !Number.isFinite(value) ||
            value < 0 ||
            value > 1
        ) {
            message(parent, "Similarity unavailable");
            return;
        }

        const percentage = Math.round(value * 100);

        parent.append(
            element(
                "span",
                "intel-score",
                percentage + "% similarity"
            )
        );

        const meter = element("progress", "intel-meter");

        meter.max = 100;
        meter.value = percentage;

        meter.setAttribute(
            "aria-label",
            "Similarity score"
        );

        parent.append(meter);
    }

    function reportLink(parent, item) {
        if (
            typeof item.report_id !== "string" ||
            !item.report_id.trim()
        ) return;

        const link = element(
            "a",
            "intel-link",
            "View report"
        );

        link.href =
            "/pages/report-details.html?id=" +
            encodeURIComponent(item.report_id) +
            "&source=all";

        parent.append(link);
    }

    const notice = element(
        "div",
        "intel-notice",
        "Experimental decision support. Verify all recommendations before taking action."
    );

    container.append(notice);

    const priority = section("Priority Assessment");

    const validPriority =
        report.ai_status === "Completed" &&
        ["Low", "Medium", "High"].includes(
            report.ai_priority
        );

    priority.append(
        element(
            "strong",
            "intel-priority",
            validPriority
                ? report.ai_priority
                : "Awaiting analysis"
        )
    );

    message(
        priority,
        "Suggested priority from the classification model. Official priority remains subject to staff review."
    );

    if (intelligence?.status !== "Available") {
        message(
            container,
            "Duplicate detection and historical case retrieval are currently unavailable."
        );

        return;
    }

    const duplicates = section(
        "Potential Duplicate Reports"
    );

    const candidates = Array.isArray(
        intelligence.duplicate_candidates
    ) ? intelligence.duplicate_candidates : [];

    if (!candidates.length) {
        message(
            duplicates,
            "No potential duplicates found within the searched reports."
        );
    }

    for (const item of candidates) {
        const block = element("article", "intel-item");

        block.append(
            element(
                "strong",
                "intel-reference",
                item.report_number || "Related report"
            )
        );

        similarity(block, item.score);

        message(
            block,
            item.decision || "Manual review required"
        );

        reportLink(block, item);

        duplicates.append(block);
    }

    const cases = section("Similar Resolved Cases");

    const historical = Array.isArray(
        intelligence.similar_cases
    ) ? intelligence.similar_cases : [];

    if (!historical.length) {
        message(
            cases,
            "No sufficiently similar resolved cases found."
        );
    }

    for (const item of historical) {
        const block = element("article", "intel-item");

        block.append(
            element(
                "strong",
                "intel-reference",
                item.report_number || "Historical case"
            ),
            element(
                "h4",
                "intel-case-title",
                item.title || "Resolved maintenance report"
            )
        );

        similarity(block, item.similarity);

        block.append(
            element(
                "span",
                "details-label",
                "Previous resolution"
            ),
            element(
                "p",
                "intel-solution",
                item.suggested_solution ||
                "No resolution available."
            )
        );

        reportLink(block, item);

        cases.append(block);
    }

    const scope = intelligence.search_scope;

    if (scope) {
        message(
            container,
            "Search scope: " +
            Number(scope.active_reports || 0) +
            " active reports and " +
            Number(scope.resolved_reports || 0) +
            " resolved reports."
        );

        if (scope.active_truncated || scope.resolved_truncated) {
            message(
                container,
                "Search limited to recent records. Additional matches may exist."
            );
        }
    }
}
