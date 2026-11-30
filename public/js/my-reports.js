import {

    ReportsAPI,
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
// PAGE STATE
// ===================================

const state = {

    page: 1,

    limit: 10,

    status: "",

    search: ""

};

let searchTimer;

let requestId = 0;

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

            "My Reports",

            data.statistics.unreadNotifications

        );

        document.getElementById("pageLoading")
            .classList.add("hidden");

        document.getElementById("appLayout")
            .classList.remove("hidden");

        initializeEvents();

        await loadReports();

    } catch (error) {

        if (
            error.status === 401 ||
            error.status === 403
        ) {

            clearSession();

            window.location.replace("/");

            return;

        }

        document.getElementById("pageLoading")
            .textContent =
                "Unable to load this page. Please refresh.";

    }

});

// ===================================
// EVENT LISTENERS
// ===================================

function initializeEvents() {

    const searchInput =
        document.getElementById("searchInput");

    searchInput.addEventListener("input", () => {

        clearTimeout(searchTimer);

        searchTimer = setTimeout(() => {

            state.search =
                searchInput.value.trim();

            state.page = 1;

            loadReports();

        }, 350);

    });

    document.querySelectorAll(".report-tab")
        .forEach(tab => {

            tab.addEventListener("click", () => {

                document.querySelectorAll(".report-tab")
                    .forEach(item => {

                        item.classList.remove("active");

                        item.setAttribute(
                            "aria-pressed",
                            "false"
                        );

                    });

                tab.classList.add("active");

                tab.setAttribute(
                    "aria-pressed",
                    "true"
                );

                state.status =
                    tab.dataset.status;

                state.page = 1;

                loadReports();

            });

        });

    document.getElementById("pageSize")
        .addEventListener("change", event => {

            state.limit =
                Number(event.target.value);

            state.page = 1;

            loadReports();

        });

    document.getElementById("refreshReports")
        .addEventListener("click", () => {

            loadReports();

        });

}

// ===================================
// LOAD REPORTS
// ===================================

async function loadReports() {

    const currentRequest = ++requestId;

    const container =
        document.getElementById("reportsTableContainer");

    const errorBox =
        document.getElementById("listError");

    const pagination =
        document.getElementById("pagination");

    errorBox.classList.add("hidden");

    pagination.classList.add("hidden");

    container.innerHTML = `

        <div class="report-list-loading">

            <i data-lucide="loader-circle"
               class="spinner"></i>

            Loading reports...

        </div>

    `;

    refreshIcons();

    try {

        const data = await ReportsAPI.getMyReports({

            page: state.page,

            limit: state.limit,

            status: state.status,

            search: state.search

        });

        // Ignore outdated search requests.

        if (currentRequest !== requestId) return;

        // Recover if the current page no longer exists.

        if (
            data.pagination.totalPages > 0 &&
            state.page > data.pagination.totalPages
        ) {

            state.page =
                data.pagination.totalPages;

            return loadReports();

        }

        renderStatistics(data.statistics);

        renderReports(data.reports);

        renderPagination(data.pagination);

        refreshIcons();

    } catch (error) {

        if (currentRequest !== requestId) return;

        if (
            error.status === 401 ||
            error.status === 403
        ) {

            clearSession();

            window.location.replace("/");

            return;

        }

        container.innerHTML = "";

        errorBox.textContent = error.message;

        errorBox.classList.remove("hidden");

    }

}

// ===================================
// STATISTICS
// ===================================

function renderStatistics(stats) {

    const cards = [

        {
            label: "Total Reports",
            value: stats.total,
            icon: "clipboard-list",
            color: "stat-blue",
            caption: "All your submissions"
        },

        {
            label: "Pending",
            value: stats.pending,
            icon: "clock",
            color: "stat-orange",
            caption: "Awaiting review"
        },

        {
            label: "In Progress",
            value: stats.inProgress,
            icon: "loader-circle",
            color: "stat-teal",
            caption: "Currently being addressed"
        },

        {
            label: "Resolved",
            value: stats.resolved,
            icon: "check-circle",
            color: "stat-green",
            caption: "Successfully completed"
        }

    ];

    document.getElementById("myReportStats")
        .innerHTML = cards.map(card => `

            <div class="stat-card">

                <div class="stat-card-top">

                    <span class="stat-label">

                        ${card.label}

                    </span>

                    <div class="stat-icon ${card.color}">

                        <i data-lucide="${card.icon}"></i>

                    </div>

                </div>

                <div class="stat-value">

                    ${Number(card.value || 0)}

                </div>

                <div class="stat-caption">

                    ${card.caption}

                </div>

            </div>

        `).join("");

}

// ===================================
// STATUS BADGES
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

            ${escapeHTML(status)}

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
// RENDER REPORT TABLE
// ===================================

function renderReports(reports) {

    const container =
        document.getElementById("reportsTableContainer");

    if (!reports.length) {

        renderEmptyState();

        return;

    }

    const rows = reports.map(report => {

        const locationDetails = [

            report.floor,

            report.room

        ].filter(Boolean).join(" · ");

        return `

            <tr>

                <td>

                    <div class="report-identity">

                        <div class="report-identity-icon">

                            <i data-lucide="${
                                report.has_photo
                                    ? "image"
                                    : "clipboard-list"
                            }"></i>

                        </div>

                        <div>

                            <div class="report-reference">

                                ${escapeHTML(report.report_number)}

                            </div>

                            <div class="report-list-title">

                                ${escapeHTML(report.title)}

                            </div>

                            ${report.has_photo ? `

                                <span class="report-photo-indicator">

                                    <i data-lucide="paperclip"></i>

                                    Photo attached

                                </span>

                            ` : ""}

                        </div>

                    </div>

                </td>

                <td>

                    <div class="report-location">

                        ${escapeHTML(report.building)}

                        ${locationDetails ? `

                            <small>

                                ${escapeHTML(locationDetails)}

                            </small>

                        ` : ""}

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

                <td>

                    <button
                        class="view-report-button"
                        type="button"
                        disabled
                        title="Report details coming soon"
                    >

                        <i data-lucide="eye"></i>

                        View Details

                    </button>

                </td>

            </tr>

        `;

    }).join("");

    container.innerHTML = `

        <div class="table-wrapper">

            <table class="my-reports-table">

                <thead>

                    <tr>

                        <th>Report</th>

                        <th>Location</th>

                        <th>Status</th>

                        <th>Priority</th>

                        <th>Date Submitted</th>

                        <th>Action</th>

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
// EMPTY STATE
// ===================================

function renderEmptyState() {

    const container =
        document.getElementById("reportsTableContainer");

    const hasFilters =
        Boolean(state.search || state.status);

    container.innerHTML = `

        <div class="report-list-empty">

            <div class="report-list-empty-icon">

                <i data-lucide="${
                    hasFilters
                        ? "search-x"
                        : "clipboard-list"
                }"></i>

            </div>

            <h3>

                ${
                    hasFilters
                        ? "No matching reports"
                        : "No reports yet"
                }

            </h3>

            <p>

                ${
                    hasFilters
                        ? "Try changing your search or status filter."
                        : "Your submitted maintenance reports will appear here."
                }

            </p>

            ${hasFilters ? `

                <button
                    id="clearFilters"
                    class="btn btn-secondary"
                >

                    Clear Filters

                </button>

            ` : `

                <a
                    href="/pages/submit-report.html"
                    class="btn btn-primary"
                >

                    <i data-lucide="plus"></i>

                    Submit Your First Report

                </a>

            `}

        </div>

    `;

    document.getElementById("clearFilters")
        ?.addEventListener("click", () => {

            clearTimeout(searchTimer);

            state.search = "";

            state.status = "";

            state.page = 1;

            document.getElementById("searchInput")
                .value = "";

            document.querySelectorAll(".report-tab")
                .forEach(tab => {

                    const active =
                        tab.dataset.status === "";

                    tab.classList.toggle(
                        "active",
                        active
                    );

                    tab.setAttribute(
                        "aria-pressed",
                        String(active)
                    );

                });

            loadReports();

        });

}

// ===================================
// PAGINATION
// ===================================

function renderPagination(pagination) {

    const wrapper =
        document.getElementById("pagination");

    const info =
        document.getElementById("paginationInfo");

    const buttons =
        document.getElementById("paginationButtons");

    const {
        page,
        limit,
        total,
        totalPages
    } = pagination;

    if (total === 0) {

        wrapper.classList.add("hidden");

        return;

    }

    wrapper.classList.remove("hidden");

    const start = (page - 1) * limit + 1;

    const end = Math.min(page * limit, total);

    info.textContent =
        `Showing ${start}–${end} of ${total} reports`;

    const pages = [...new Set([

        1,

        page - 1,

        page,

        page + 1,

        totalPages

    ])]

        .filter(n => n >= 1 && n <= totalPages)

        .sort((a, b) => a - b);

    let html = `

        <button
            class="pagination-button"
            data-page="${page - 1}"
            aria-label="Previous page"
            ${page <= 1 ? "disabled" : ""}
        >

            <i data-lucide="chevron-left"></i>

        </button>

    `;

    let previous = 0;

    pages.forEach(number => {

        if (previous && number - previous > 1) {

            html += `

                <span class="pagination-ellipsis">

                    ...

                </span>

            `;

        }

        html += `

            <button
                class="pagination-button ${
                    number === page ? "active" : ""
                }"
                data-page="${number}"
                aria-label="Page ${number}"
                ${
                    number === page
                        ? 'aria-current="page" disabled'
                        : ""
                }
            >

                ${number}

            </button>

        `;

        previous = number;

    });

    html += `

        <button
            class="pagination-button"
            data-page="${page + 1}"
            aria-label="Next page"
            ${page >= totalPages ? "disabled" : ""}
        >

            <i data-lucide="chevron-right"></i>

        </button>

    `;

    buttons.innerHTML = html;

    buttons.querySelectorAll("button[data-page]")
        .forEach(button => {

            button.addEventListener("click", () => {

                if (button.disabled) return;

                const nextPage =
                    Number(button.dataset.page);

                if (
                    nextPage < 1 ||
                    nextPage > totalPages
                ) return;

                state.page = nextPage;

                loadReports();

            });

        });

}