import {
    NotificationsAPI,
    apiRequest,
    isAuthenticated,
    clearSession
} from "./api.js";

import {
    initializeLayout,
    escapeHTML,
    refreshIcons,
    updateNotificationBadges
} from "./layout.js";

const $ = id => document.getElementById(id);

const state = {
    page: 1,
    limit: 10,
    status: "all",
    type: "",
    search: "",
    sort: "newest"
};

let statistics = {
    total: 0,
    unread: 0,
    read: 0
};

let pagination = {
    page: 1,
    total: 0,
    totalPages: 0
};

let notifications = [];
let requestVersion = 0;
let searchTimer;
let busy = false;

const notificationStyles = {
    "General": ["bell", ""],
    "Report Submitted": ["file-check", "submitted"],
    "Report Reviewed": ["clipboard-check", "reviewed"],
    "Status Updated": ["wrench", "status"],
    "Priority Updated": ["flag", "priority"],
    "Report Resolved": ["check-circle", "resolved"]
};

function formatTimestamp(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Unknown date";
    }

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Manila"
    }).format(date);
}

function showFeedback(message, error = false) {
    const feedback = $("notificationFeedback");

    feedback.textContent = message;
    feedback.classList.toggle("error", error);
    feedback.classList.remove("hidden");
}

function handleError(error) {
    if (error.status === 401 || error.status === 403) {
        clearSession();
        window.location.replace("/");
        return;
    }

    $("notificationError").textContent = error.message;
    $("notificationError").classList.remove("hidden");
}

function renderStatistics() {

    const cards = [
        ["Total Notifications", statistics.total, "bell", ""],
        ["Unread Notifications", statistics.unread, "mail", "blue"],
        ["Read Notifications", statistics.read, "mail-open", "green"]
    ];

    $("notificationStats").innerHTML = cards.map(
        ([label, count, icon, color]) => `
            <article class="nt-stat-card">
                <div class="nt-stat-icon ${color}">
                    <i data-lucide="${icon}"></i>
                </div>
                <div>
                    <span>${label}</span>
                    <strong>${Number(count)}</strong>
                </div>
            </article>
        `
    ).join("");

    $("allCount").textContent = `(${statistics.total})`;
    $("unreadCount").textContent = `(${statistics.unread})`;
    $("readCount").textContent = `(${statistics.read})`;

    $("markAllRead").disabled =
        busy || statistics.unread === 0;

    updateNotificationBadges(statistics.unread);
    refreshIcons();
}

function renderNotifications() {

    const list = $("notificationList");

    if (!notifications.length) {

        const filtered = state.status !== "all" ||
            state.search || state.type;

        list.innerHTML = `
            <div class="nt-empty">
                <i data-lucide="bell-off"></i>
                <h3>No notifications found</h3>
                <p>${filtered
                    ? "Try changing your search or filters."
                    : "Your maintenance report updates will appear here."
                }</p>
            </div>
        `;

        refreshIcons();
        return;
    }

    list.innerHTML = notifications.map(item => {

        const [icon, style] =
            notificationStyles[item.notification_type] ||
            notificationStyles.General;

        const id = String(item.notification_id);

        if (!/^[1-9]\d*$/.test(id)) return "";

        return `
            <article class="nt-item ${item.is_read ? "" : "unread"}">

                <div class="nt-item-icon ${style}">
                    <i data-lucide="${icon}"></i>
                </div>

                <div class="nt-item-body">

                    <div class="nt-item-heading">
                        <h3>${escapeHTML(item.title)}</h3>
                        ${!item.is_read
                            ? '<span class="nt-type">New</span>'
                            : ""}
                    </div>

                    <p>${escapeHTML(item.message)}</p>

                    <div class="nt-item-meta">
                        <span class="nt-type">
                            ${escapeHTML(item.notification_type)}
                        </span>

                        <span>
                            ${escapeHTML(formatTimestamp(item.created_at))}
                        </span>
                    </div>

                    <div class="nt-item-actions">

                        ${!item.is_read ? `
                            <button type="button"
                                class="nt-text-button"
                                data-action="read"
                                data-id="${id}"
                                ${busy ? "disabled" : ""}>
                                <i data-lucide="check"></i>
                                Mark as read
                            </button>
                        ` : ""}

                        ${item.report_id ? `
                            <button type="button"
                                class="nt-text-button"
                                data-action="open"
                                data-id="${id}"
                                ${busy ? "disabled" : ""}>
                                View report
                                <i data-lucide="arrow-right"></i>
                            </button>
                        ` : ""}

                    </div>
                </div>

                ${!item.is_read
                    ? '<span class="nt-unread-dot" aria-label="Unread"></span>'
                    : ""}

            </article>
        `;

    }).join("");

    refreshIcons();
}

function renderPagination() {

    const total = Number(pagination.total) || 0;
    const pages = Math.max(1, pagination.totalPages || 0);

    const first = total
        ? (state.page - 1) * state.limit + 1
        : 0;

    const last = Math.min(
        state.page * state.limit,
        total
    );

    $("paginationInfo").textContent =
        `Showing ${first}-${last} of ${total} notifications`;

    $("pageNumber").textContent =
        `${state.page} / ${pages}`;

    $("previousPage").disabled = busy || state.page <= 1;
    $("nextPage").disabled = busy || state.page >= pages;
}

function syncTabs() {

    document.querySelectorAll(".management-tab[data-status]")
        .forEach(button => {

            const active =
                button.dataset.status === state.status;

            button.classList.toggle("active", active);

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });
}

async function loadNotifications() {

    const version = ++requestVersion;

    $("notificationError").classList.add("hidden");

    $("notificationList").innerHTML = `
        <div class="management-empty">
            Loading notifications...
        </div>
    `;

    $("previousPage").disabled = true;
    $("nextPage").disabled = true;
    $("markAllRead").disabled = true;

    try {

        const data =
            await NotificationsAPI.getNotifications(state);

        if (version !== requestVersion) return;

        statistics = data.statistics;
        pagination = data.pagination;

        const lastPage = Math.max(
            1,
            pagination.totalPages || 0
        );

        if (state.page > lastPage) {
            state.page = lastPage;
            return loadNotifications();
        }

        notifications = data.notifications || [];

        renderStatistics();
        renderNotifications();
        renderPagination();

    } catch (error) {

        if (version !== requestVersion) return;

        notifications = [];

        $("notificationList").innerHTML = `
            <div class="nt-empty">
                <i data-lucide="alert-circle"></i>
                <h3>Unable to load notifications</h3>
                <p>Use the Refresh button to try again.</p>
            </div>
        `;

        handleError(error);
        refreshIcons();
    }
}

function setBusy(value) {

    busy = value;

    $("markAllRead").disabled =
        value || statistics.unread === 0;

    $("refreshNotifications").disabled = value;

    document.querySelectorAll(".nt-text-button")
        .forEach(button => {
            button.disabled = value;
        });

    renderPagination();
}

async function markIndividual(item, openReport = false) {

    if (busy) return;

    setBusy(true);

    try {

        if (!item.is_read) {

            await NotificationsAPI.markAsRead(
                item.notification_id
            );

            showFeedback("Notification marked as read.");
        }

        if (openReport && item.report_id) {

            window.location.assign(
                `/pages/report-details.html?id=${encodeURIComponent(item.report_id)}&source=notifications`
            );

            return;
        }

    } catch (error) {

        showFeedback(error.message, true);
        handleError(error);

    } finally {

        setBusy(false);
        await loadNotifications();
    }
}

async function markAll() {

    if (busy || statistics.unread === 0) return;

    if (!window.confirm(
        "Mark all your notifications as read?"
    )) return;

    setBusy(true);

    try {

        const data =
            await NotificationsAPI.markAllAsRead();

        showFeedback(
            `${data.updatedCount} notification(s) marked as read.`
        );

    } catch (error) {

        showFeedback(error.message, true);
        handleError(error);

    } finally {

        setBusy(false);
        await loadNotifications();
    }
}

function resetPageAndLoad() {

    state.page = 1;

    $("notificationFeedback").classList.add("hidden");

    loadNotifications();
}

function bindEvents() {

    document.querySelectorAll(".management-tab[data-status]")
        .forEach(button => {

            button.addEventListener("click", () => {

                if (busy) return;

                state.status = button.dataset.status;

                syncTabs();
                resetPageAndLoad();
            });
        });

    $("searchInput").addEventListener("input", event => {

        clearTimeout(searchTimer);

        state.search = event.target.value.trim();

        requestVersion++;

        searchTimer = setTimeout(
            resetPageAndLoad,
            350
        );
    });

    $("typeFilter").addEventListener("change", event => {
        state.type = event.target.value;
        resetPageAndLoad();
    });

    $("sortFilter").addEventListener("change", event => {
        state.sort = event.target.value;
        resetPageAndLoad();
    });

    $("pageSize").addEventListener("change", event => {
        state.limit = Number(event.target.value);
        resetPageAndLoad();
    });

    $("resetFilters").addEventListener("click", () => {

        clearTimeout(searchTimer);

        Object.assign(state, {
            page: 1,
            limit: 10,
            status: "all",
            type: "",
            search: "",
            sort: "newest"
        });

        $("searchInput").value = "";
        $("typeFilter").value = "";
        $("sortFilter").value = "newest";
        $("pageSize").value = "10";

        syncTabs();
        resetPageAndLoad();
    });

    $("refreshNotifications").addEventListener(
        "click",
        () => loadNotifications()
    );

    $("previousPage").addEventListener("click", () => {

        if (busy || state.page <= 1) return;

        state.page--;
        loadNotifications();
    });

    $("nextPage").addEventListener("click", () => {

        if (busy || state.page >= pagination.totalPages) return;

        state.page++;
        loadNotifications();
    });

    $("markAllRead").addEventListener(
        "click",
        markAll
    );

    $("notificationList").addEventListener("click", event => {

        const button =
            event.target.closest("button[data-action]");

        if (!button || busy) return;

        const item = notifications.find(
            notification =>
                String(notification.notification_id) ===
                button.dataset.id
        );

        if (!item) return;

        markIndividual(
            item,
            button.dataset.action === "open"
        );
    });
}

async function initialize() {

    if (!isAuthenticated()) {
        window.location.replace("/");
        return;
    }

    try {

        const dashboard = await apiRequest(
            "/dashboard",
            { authenticated: true }
        );

        initializeLayout(
            dashboard.user,
            "Notifications",
            dashboard.statistics?.unreadNotifications || 0
        );

        $("pageLoading").classList.add("hidden");
        $("appLayout").classList.remove("hidden");

        bindEvents();

        await loadNotifications();

    } catch (error) {

        if (error.status === 401 || error.status === 403) {
            clearSession();
            window.location.replace("/");
            return;
        }

        $("pageLoading").textContent =
            "Unable to load Notifications. Please refresh the page.";
    }
}

initialize();