import {

    ReportsAPI,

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

        renderFeedback(data.report);

        renderHistory(data.history || []);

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

                <h3>Mock AI Analysis Completed</h3>

                <p>

                These recommendations were generated
                using a rule-based simulation, not
                Gemini AI.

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

            <div class="ai-reason">${escapeHTML(
                report.ai_reason ||
                "No explanation available."
            )}</div>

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