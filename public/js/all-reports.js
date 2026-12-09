
import {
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

const state = {
    page: 1,
    limit: 10,
    status: "",
    priority: "",
    category: "",
    search: "",
    sort: "newest"
};

let requestVersion = 0;
let searchTimer = null;

const $ = id => document.getElementById(id);

document.addEventListener("DOMContentLoaded", initializePage);

async function initializePage() {
    if (!isAuthenticated()) {
        window.location.replace("/");
        return;
    }

    try {
        const dashboard = await apiRequest("/dashboard", {
            authenticated: true
        });

        const user = dashboard.user;

        if (!["Admin", "Maintenance Staff"].includes(user.role)) {
            window.location.replace("/pages/dashboard.html");
            return;
        }

        initializeLayout(
            user,
            "All Reports",
            dashboard.statistics.unreadNotifications
        );

        initializeEvents();

        await loadCategories();

        $("pageLoading").classList.add("hidden");
        $("appLayout").classList.remove("hidden");

        await loadReports();

        refreshIcons();

    } catch (error) {
        if (error.status === 401) {
            clearSession();
            window.location.replace("/");
            return;
        }

        if (error.status === 403) {
            window.location.replace("/pages/dashboard.html");
            return;
        }

        const loading = $("pageLoading");

        loading.textContent = "";

        const message = document.createElement("p");
        message.textContent = error.message ||
            "Unable to load maintenance reports.";

        const retry = document.createElement("button");
        retry.className = "btn btn-primary";
        retry.textContent = "Try Again";
        retry.addEventListener("click", () => location.reload());

        loading.append(message, retry);
    }
}

async function loadCategories() {
    const result = await ManagementAPI.getCategories();

    const select = $("categoryFilter");

    for (const category of result.categories || []) {
        const option = document.createElement("option");

        option.value = String(category.category_id);
        option.textContent = category.category_name;

        select.appendChild(option);
    }
}

function initializeEvents() {
    document.querySelectorAll(".management-tab")
        .forEach(button => {
            button.addEventListener("click", () => {
                state.status = button.dataset.status || "";
                state.page = 1;

                updateTabs();
                loadReports();
            });
        });

    $("searchInput").addEventListener("input", event => {
        clearTimeout(searchTimer);

        searchTimer = setTimeout(() => {
            state.search = event.target.value.trim();
            state.page = 1;

            loadReports();
        }, 350);
    });

    const filters = {
        priorityFilter: "priority",
        categoryFilter: "category",
        sortFilter: "sort"
    };

    for (const [id, property] of Object.entries(filters)) {
        $(id).addEventListener("change", event => {
            state[property] = event.target.value;
            state.page = 1;

            loadReports();
        });
    }

    $("pageSize").addEventListener("change", event => {
        state.limit = Number(event.target.value);
        state.page = 1;

        loadReports();
    });

    $("refreshReports").addEventListener("click", loadReports);

    $("resetFilters").addEventListener("click", resetFilters);
}

function updateTabs() {
    document.querySelectorAll(".management-tab")
        .forEach(button => {
            const active =
                (button.dataset.status || "") === state.status;

            button.classList.toggle("active", active);
            button.setAttribute("aria-pressed", String(active));
        });
}

function resetFilters() {
    clearTimeout(searchTimer);

    Object.assign(state, {
        page: 1,
        status: "",
        priority: "",
        category: "",
        search: "",
        sort: "newest"
    });

    $("searchInput").value = "";
    $("priorityFilter").value = "";
    $("categoryFilter").value = "";
    $("sortFilter").value = "newest";

    updateTabs();
    loadReports();
}

async function loadReports() {
    const currentRequest = ++requestVersion;

    $("listError").classList.add("hidden");

    $("reportsTableContainer").innerHTML = `
        <div class="management-empty">
            <div class="spinner"></div>
            <p>Loading maintenance reports...</p>
        </div>
    `;

    try {
        const result = await ManagementAPI.getAllReports(state);

        if (currentRequest !== requestVersion) return;

        const pagination = result.pagination;

        if (
            state.page > pagination.totalPages &&
            state.page > 1
        ) {
            state.page = Math.max(1, pagination.totalPages);
            return loadReports();
        }

        renderStatistics(result.statistics);
        renderReports(result.reports || []);
        renderPagination(pagination);

    } catch (error) {
        if (currentRequest !== requestVersion) return;

        if (error.status === 401) {
            clearSession();
            window.location.replace("/");
            return;
        }

        if (error.status === 403) {
            window.location.replace("/pages/dashboard.html");
            return;
        }

        $("listError").textContent =
            error.message || "Unable to retrieve reports.";

        $("listError").classList.remove("hidden");

        $("reportsTableContainer").textContent = "";
        $("paginationInfo").textContent = "Reports unavailable";
        $("paginationButtons").textContent = "";
    }

    refreshIcons();
}

function renderStatistics(stats) {
    const cards = [
        {
            label: "Total Reports",
            value: stats.total,
            icon: "clipboard-list",
            color: "stat-blue",
            caption: "All submitted reports"
        },
        {
            label: "Pending",
            value: stats.pending,
            icon: "clock",
            color: "stat-orange",
            caption: "Awaiting maintenance action"
        },
        {
            label: "In Progress",
            value: stats.inProgress,
            icon: "wrench",
            color: "stat-teal",
            caption: "Currently being addressed"
        },
        {
            label: "Resolved",
            value: stats.resolved,
            icon: "check-circle",
            color: "stat-green",
            caption: "Completed maintenance reports"
        }
    ];

    $("allReportStats").innerHTML = cards.map(card => `
        <article class="stat-card">
            <div class="stat-card-top">
                <span class="stat-label">${card.label}</span>

                <div class="stat-icon ${card.color}">
                    <i data-lucide="${card.icon}"></i>
                </div>
            </div>

            <div class="stat-value">
                ${Number(card.value) || 0}
            </div>

            <p class="stat-caption">${card.caption}</p>
        </article>
    `).join("");
}

function statusBadge(status) {
    const classes = {
        "Pending": "status-pending",
        "In Progress": "status-in-progress",
        "Resolved": "status-resolved"
    };

    return `
        <span class="status-badge ${classes[status] || ""}">
            ${escapeHTML(status || "Unknown")}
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

function formatReportDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila"
    }).format(date);
}

function renderReports(reports) {
    const container = $("reportsTableContainer");

    if (!reports.length) {
        container.innerHTML = `
            <div class="management-empty">
                <div class="management-empty-icon">
                    <i data-lucide="clipboard-list"></i>
                </div>

                <h3>No reports found</h3>

                <p>Try adjusting your search or filters.</p>
            </div>
        `;

        return;
    }

    const rows = reports.map(report => {
        const location = [
            report.building,
            report.floor,
            report.room
        ].filter(Boolean).join(" · ");

        const aiCategory = report.ai_category_name
            ? `
                <span class="management-ai-label">
                    <i data-lucide="sparkles"></i>
                    Suggested: ${escapeHTML(report.ai_category_name)}
                </span>
            `
            : "";

        const aiPriority = report.ai_priority
            ? `
                <span class="management-subtext">
                    Suggested: ${escapeHTML(report.ai_priority)}
                </span>
            `
            : "";

        return `
            <tr>
                <td>
                    <span class="management-report-number">
                        ${escapeHTML(report.report_number)}
                    </span>

                    <span class="management-report-title">
                        ${escapeHTML(report.title)}
                    </span>

                    ${report.has_photo ? `
                        <span class="management-ai-label">
                            <i data-lucide="image"></i>
                            Photo attached
                        </span>
                    ` : ""}
                </td>

                <td>
                    ${escapeHTML(report.reporter_name || "Unknown Reporter")}
                </td>

                <td>
                    ${escapeHTML(location)}
                </td>

                <td>
                    ${escapeHTML(report.category_name || "Unassigned")}
                    ${aiCategory}
                </td>

                <td>
                    ${priorityBadge(report.priority)}
                    ${aiPriority}
                </td>

                <td>
                    ${statusBadge(report.status)}

                    <span class="management-subtext">
                        ${report.reviewed_at ? "Reviewed" : "Not yet reviewed"}
                    </span>
                </td>

                <td>
                    ${formatReportDate(report.created_at)}
                </td>

                <td>
                    <a
                        class="management-review-button"
                        href="/pages/report-details.html?id=${
                            encodeURIComponent(report.report_id)
                        }&source=all"
                    >
                        <i data-lucide="eye"></i>
                        View
                    </a>
                </td>
            </tr>
        `;
    }).join("");

    container.innerHTML = `
        <div class="management-table-wrapper">
            <table class="management-table">
                <thead>
                    <tr>
                        <th>Report</th>
                        <th>Reporter</th>
                        <th>Location</th>
                        <th>Category</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Date Submitted</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>${rows}</tbody>
            </table>
        </div>
    `;
}

function renderPagination(pagination) {
    const { page, limit, total, totalPages } = pagination;

    const start = total ? (page - 1) * limit + 1 : 0;
    const end = Math.min(page * limit, total);

    $("paginationInfo").textContent =
        `Showing ${start}–${end} of ${total} reports`;

    const container = $("paginationButtons");

    container.textContent = "";

    function addButton(label, targetPage, disabled, active = false) {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "management-page-button";
        button.textContent = label;
        button.disabled = disabled;

        if (active) {
            button.classList.add("active");
            button.setAttribute("aria-current", "page");
        }

        button.addEventListener("click", () => {
            state.page = targetPage;
            loadReports();
        });

        container.appendChild(button);
    }

    addButton("‹", page - 1, page <= 1);

    const first = Math.max(1, page - 2);
    const last = Math.min(totalPages, page + 2);

    for (let number = first; number <= last; number++) {
        addButton(
            String(number),
            number,
            number === page,
            number === page
        );
    }

    addButton("›", page + 1, page >= totalPages);
}
