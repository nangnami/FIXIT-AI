import {
    apiRequest,
    isAuthenticated,
    clearSession
} from "./api.js";

import {
    initializeLayout,
    escapeHTML,
    formatDate,
    refreshIcons
} from "./layout.js";

// ===================================
// STATISTICS CARD
// ===================================

function statCard(label, value, icon, color, caption) {

    return `
        <article class="stat-card">

            <div class="stat-top">

                <span class="stat-label">
                    ${escapeHTML(label)}
                </span>

                <div class="stat-icon stat-${color}">
                    <i data-lucide="${icon}"></i>
                </div>

            </div>

            <div class="stat-value">
                ${Number(value || 0).toLocaleString()}
            </div>

            <p class="stat-caption">
                ${escapeHTML(caption)}
            </p>

        </article>
    `;

}

// ===================================
// WELCOME BANNER
// ===================================

function renderWelcome(user) {

    document.getElementById("welcomeRole")
        .textContent = user.role;

    document.getElementById("welcomeTitle")
        .textContent = `Welcome back, ${user.first_name}!`;

    const description =
        document.getElementById("welcomeDescription");

    const action =
        document.getElementById("welcomeAction");

    if (user.role === "Admin") {

        description.textContent =
            "Monitor campus maintenance operations, manage users, and oversee all reported concerns.";

        action.innerHTML = `
            <i data-lucide="files"></i>
            Manage Reports
        `;

        action.disabled = false;

        action.onclick = () => {
            window.location.href = "/pages/all-reports.html";
        };

    } else if (user.role === "Maintenance Staff") {

        description.textContent =
            "Review maintenance concerns, prioritize tasks, and help keep our campus safe and functional.";

        action.innerHTML = `
            <i data-lucide="clipboard-check"></i>
            View All Reports
        `;

        action.disabled = false;

        action.onclick = () => {
            window.location.href = "/pages/all-reports.html";
        };

    } else {

        description.textContent =
            "Help us build a better campus. Report maintenance concerns and track their progress in one place.";

        action.innerHTML = `
            <i data-lucide="plus"></i>
            Submit New Report
        `;

        action.disabled = false;

        action.onclick = () => {
            window.location.href = "/pages/submit-report.html";
        };
    }
}

// ===================================
// REPORT STATISTICS
// ===================================

function renderStatistics(stats, scope) {

    document.getElementById("statisticsDescription")
        .textContent = scope === "all"
            ? "Overview of all campus maintenance reports."
            : "Overview of your submitted maintenance reports.";

    document.getElementById("reportStats").innerHTML = [

        statCard(
            "Total Reports",
            stats.total,
            "clipboard-list",
            "blue",
            "All submitted reports"
        ),

        statCard(
            "Pending",
            stats.pending,
            "clock",
            "orange",
            "Awaiting action"
        ),

        statCard(
            "In Progress",
            stats.inProgress,
            "loader-circle",
            "teal",
            "Currently being addressed"
        ),

        statCard(
            "Resolved",
            stats.resolved,
            "check-circle",
            "green",
            "Successfully completed"
        )

    ].join("");

}

// ===================================
// STATUS AND PRIORITY BADGES
// ===================================

function statusBadge(status) {

    const classes = {
        "Pending": "pending",
        "In Progress": "in-progress",
        "Resolved": "resolved"
    };

    const cssClass = classes[status] || "pending";

    return `
        <span class="status-badge status-${cssClass}">
            ${escapeHTML(status)}
        </span>
    `;

}

function priorityBadge(priority) {

    const classes = {
        "Low": "low",
        "Medium": "medium",
        "High": "high"
    };

    const cssClass =
        classes[priority] || "unassigned";

    return `
        <span class="priority-badge priority-${cssClass}">
            ${escapeHTML(priority || "Unassigned")}
        </span>
    `;

}

// ===================================
// RECENT REPORTS
// ===================================

function renderRecentReports(reports) {

    const container =
        document.getElementById("recentReports");

    if (!reports.length) {

        container.innerHTML = `
            <div class="empty-state">

                <div class="empty-icon">
                    <i data-lucide="clipboard-list"></i>
                </div>

                <h3>No reports yet</h3>

                <p>
                    Maintenance reports will appear here
                    once they have been submitted.
                </p>

            </div>
        `;

        return;

    }

    const rows = reports.map(report => `

        <tr>

            <td>
                <div class="report-title">
                    ${escapeHTML(report.title)}
                </div>

                <div class="report-number">
                    ${escapeHTML(report.report_number)}
                </div>
            </td>

            <td>
                ${statusBadge(report.status)}
            </td>

            <td>
                ${priorityBadge(report.priority)}
            </td>

            <td>
                ${formatDate(report.created_at)}
            </td>

        </tr>

    `).join("");

    container.innerHTML = `

        <div class="table-wrapper">

            <table class="reports-table">

                <thead>
                    <tr>
                        <th>Report</th>
                        <th>Status</th>
                        <th>Priority</th>
                        <th>Date</th>
                    </tr>
                </thead>

                <tbody>
                    ${rows}
                </tbody>

            </table>

        </div>

    `;

}

// ===================================
// REPORT STATUS OVERVIEW
// ===================================

function renderStatusOverview(stats) {

    const total = Number(stats.total || 0);

    function percentage(value) {

        return total > 0
            ? Math.min(100, Math.max(0, value / total * 100))
            : 0;

    }

    const pending = percentage(stats.pending);

    const inProgress = percentage(stats.inProgress);

    const resolved = percentage(stats.resolved);

    document.getElementById("statusOverview").innerHTML = `

        <div class="overview-total">

            <strong>${total.toLocaleString()}</strong>

            <span>Total maintenance reports</span>

        </div>

        <div class="progress-track">

            <div class="progress-pending"
                 style="width:${pending}%">
            </div>

            <div class="progress-in-progress"
                 style="width:${inProgress}%">
            </div>

            <div class="progress-resolved"
                 style="width:${resolved}%">
            </div>

        </div>

        <div class="overview-row">

            <span class="overview-dot progress-pending"></span>

            <span>Pending</span>

            <strong>${Number(stats.pending || 0)}</strong>

        </div>

        <div class="overview-row">

            <span class="overview-dot progress-in-progress"></span>

            <span>In Progress</span>

            <strong>${Number(stats.inProgress || 0)}</strong>

        </div>

        <div class="overview-row">

            <span class="overview-dot progress-resolved"></span>

            <span>Resolved</span>

            <strong>${Number(stats.resolved || 0)}</strong>

        </div>

        <div class="resolution-rate">

            <span>Resolution Rate</span>

            <strong>
                ${total > 0 ? `${resolved.toFixed(1)}%` : "—"}
            </strong>

        </div>

    `;

}

// ===================================
// ADMIN USER STATISTICS
// ===================================

function renderAdminStatistics(user, stats) {

    if (user.role !== "Admin" || !stats) {
        return;
    }

    document.getElementById("adminSection")
        .classList.remove("hidden");

    document.getElementById("userStats").innerHTML = [

        statCard(
            "Total Users",
            stats.total,
            "users",
            "blue",
            "Registered system accounts"
        ),

        statCard(
            "Active Users",
            stats.active,
            "user-check",
            "green",
            "Accounts enabled"
        ),

        statCard(
            "Inactive Users",
            stats.inactive,
            "user-x",
            "red",
            "Accounts deactivated"
        )

    ].join("");

}

// ===================================
// INITIALIZE DASHBOARD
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
            "Dashboard",
            data.statistics.unreadNotifications
        );

        renderWelcome(data.user);

        renderStatistics(
            data.statistics,
            data.scope
        );

        renderRecentReports(
            data.recentReports || []
        );

        renderStatusOverview(
            data.statistics
        );

        renderAdminStatistics(
            data.user,
            data.userStatistics
        );

        document.getElementById("pageLoading")
            .classList.add("hidden");

        document.getElementById("appLayout")
            .classList.remove("hidden");

        refreshIcons();

    } catch (error) {

        console.error(
            "Dashboard loading failed:",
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

        loading.innerHTML = `
            <div class="empty-state">

                <h3>Unable to load dashboard</h3>

                <p>${escapeHTML(error.message)}</p>

                <button
                    id="retryButton"
                    class="btn btn-primary"
                    style="margin-top:16px"
                >
                    Try again
                </button>

            </div>
        `;

        document.getElementById("retryButton")
            .addEventListener("click", () => {
                window.location.reload();
            });

    }

});