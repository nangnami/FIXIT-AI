import { AuthAPI, NotificationsAPI, isAuthenticated } from "./api.js";

// ===================================
// NAVIGATION CONFIGURATION
// ===================================

const navigation = [
    {
        section: "WORKSPACE",
        items: [
            {
                name: "Dashboard",
                icon: "layout-dashboard",
                page: "dashboard.html",
                ready: true
            },
            {
    name: "Submit Report",
    icon: "square-plus",
    page: "submit-report.html",
    ready: true
},
            {
                name: "My Reports",
                icon: "clipboard-list",
                page: "my-reports.html",
                ready: true
            },
            {
                name: "All Reports",
                icon: "files",
                page: "all-reports.html",
                roles: ["Admin", "Maintenance Staff"],
                ready: true
            },
            {
                name: "Notifications",
                icon: "bell",
                page: "notifications.html",
                ready: true
            }
        ]
    },
    {
        section: "ADMINISTRATION",
        roles: ["Admin"],
        items: [
            {
                name: "User Management",
                icon: "users",
                page: "users.html",
                ready: true
            }
        ]
    },
    {
        section: "ACCOUNT",
        items: [
            {
                name: "My Profile",
                icon: "circle-user",
                page: "profile.html",
                ready: true
            }
        ]
    }
];

// ===================================
// UTILITIES
// ===================================

export function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

export function escapeHTML(value) {
    const element = document.createElement("div");

    element.textContent = String(value ?? "");

    return element.innerHTML;
}

export function formatDate(value) {
    if (!value) return "â€”";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila"
    }).format(new Date(value));
}

function getInitials(user) {
    return (
        (user.first_name?.[0] || "") +
        (user.last_name?.[0] || "")
    ).toUpperCase() || "U";
}

function hasAccess(roles, userRole) {
    return !roles || roles.includes(userRole);
}

// ===================================
// RENDER SIDEBAR
// ===================================

export function renderSidebar(user, unread = 0) {

    const sidebar = document.getElementById("appSidebar");

    if (!sidebar) return;

    const actualPage =
        window.location.pathname.split("/").pop();

    const source = new URLSearchParams(
    window.location.search
).get("source");

const currentPage =
    actualPage === "report-details.html"
        ? source === "notifications"
            ? "notifications.html"
            : source === "all" &&
              ["Admin", "Maintenance Staff"].includes(user.role)
                ? "all-reports.html"
                : "my-reports.html"
        : actualPage;

    const sections = navigation
        .filter(section =>
            hasAccess(section.roles, user.role)
        )
        .map(section => {

            const items = section.items
                .filter(item =>
                    hasAccess(item.roles, user.role)
                )
                .map(item => {

                    const active =
                        currentPage === item.page;

                    const notificationCount =
    item.name === "Notifications"
        ? `<span id="sidebarNotificationCount"
            class="nav-count"
            ${unread > 0 ? "" : "hidden"}>
            ${Number(unread)}
           </span>`
        : "";

                    return `
                        <a
                            href="${item.ready
                                ? `/pages/${item.page}`
                                : "#"}"
                            class="nav-link
                                ${active ? "active" : ""}
                                ${!item.ready ? "disabled" : ""}"
                            ${!item.ready
                                ? 'aria-disabled="true" tabindex="-1"'
                                : ""}
                            ${active
                                ? 'aria-current="page"'
                                : ""}
                            title="${item.ready
                                ? item.name
                                : "Coming soon"}"
                        >
                            <i data-lucide="${item.icon}"></i>
                            <span>${item.name}</span>
                            ${notificationCount}
                        </a>
                    `;

                }).join("");

            return `
                <div class="nav-section-label">
                    ${section.section}
                </div>
                ${items}
            `;

        }).join("");

    sidebar.innerHTML = `
        <div class="sidebar-brand">
            <div class="sidebar-logo">
                <i data-lucide="wrench"></i>
            </div>

            <div>
                <h2>FIXIT AI</h2>
                <p>Campus Maintenance</p>
            </div>
        </div>

        <nav class="sidebar-nav">
            ${sections}
        </nav>

        <div class="sidebar-footer">

            <div class="sidebar-profile">

                <div class="user-avatar">
                    ${escapeHTML(getInitials(user))}
                </div>

                <div class="sidebar-user-info">
                    <strong>
                        ${escapeHTML(user.first_name)}
                        ${escapeHTML(user.last_name)}
                    </strong>

                    <span>
                        ${escapeHTML(user.role)}
                    </span>
                </div>

            </div>

            <button
                type="button"
                id="sidebarLogout"
                class="sidebar-logout"
            >
                <i data-lucide="log-out"></i>
                Sign out
            </button>

        </div>
    `;

    sidebar.querySelectorAll(".nav-link.disabled")
        .forEach(link => {
            link.addEventListener("click", event => {
                event.preventDefault();
            });
        });

    document.getElementById("sidebarLogout")
        .addEventListener("click", async event => {

            event.currentTarget.disabled = true;

            try {
                await AuthAPI.logout();
            } catch {
                window.location.replace("/");
            }

        });

    refreshIcons();
}

// ===================================
// RENDER HEADER
// ===================================

export function renderHeader(
    user,
    title = "Dashboard",
    unread = 0
) {

    const header = document.getElementById("appHeader");

    if (!header) return;

    const today = new Intl.DateTimeFormat("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila"
    }).format(new Date());

    header.innerHTML = `
        <div class="header-left">

            <button
                class="header-icon menu-toggle"
                id="menuToggle"
                aria-label="Open navigation"
                aria-expanded="false"
            >
                <i data-lucide="menu"></i>
            </button>

            <h1 class="header-title">
                ${escapeHTML(title)}
            </h1>

        </div>

        <div class="header-actions">

            <span class="header-date">
                ${escapeHTML(today)}
            </span>

            <a href="/pages/notifications.html"
    id="headerNotificationBell"
    class="header-icon fixit-notification-bell"
    title="Notifications"
    aria-label="Notifications">

    <i data-lucide="bell"></i>

    <span id="headerNotificationCount"
        class="fixit-notification-count"
        ${unread > 0 ? "" : "hidden"}>
        ${unread > 99 ? "99+" : Number(unread)}
    </span>

</a>

            <div
                class="user-avatar"
                title="${escapeHTML(user.role)}"
            >
                ${escapeHTML(getInitials(user))}
            </div>

        </div>
    `;

    const menuToggle =
        document.getElementById("menuToggle");

    const sidebar =
        document.getElementById("appSidebar");

    const overlay =
        document.getElementById("sidebarOverlay");

    function closeSidebar() {
        sidebar?.classList.remove("open");
        overlay?.classList.remove("open");
        menuToggle?.setAttribute("aria-expanded", "false");
    }

    menuToggle?.addEventListener("click", () => {

        const open = sidebar?.classList.toggle("open");

        overlay?.classList.toggle("open", Boolean(open));

        menuToggle.setAttribute(
            "aria-expanded",
            String(Boolean(open))
        );

    });

    overlay?.addEventListener("click", closeSidebar);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();
        }
    });

    refreshIcons();
}

// ===================================
// INITIALIZE SHARED LAYOUT
// ===================================

export function initializeLayout(
    user,
    title,
    unread = 0
) {

    renderSidebar(user, unread);

    renderHeader(user, title, unread);
    startNotificationPolling();

    refreshIcons();

}

// ==========================================
// NOTIFICATION COUNTER
// ==========================================

let notificationTimer = null;
let notificationRequestVersion = 0;

export function updateNotificationBadges(count) {

    notificationRequestVersion++;

    const unread = Math.max(0, Number(count) || 0);

    const sidebar = document.getElementById(
        "sidebarNotificationCount"
    );

    const header = document.getElementById(
        "headerNotificationCount"
    );

    const bell = document.getElementById(
        "headerNotificationBell"
    );

    if (sidebar) {
        sidebar.textContent = String(unread);
        sidebar.hidden = unread === 0;
    }

    if (header) {
        header.textContent =
            unread > 99 ? "99+" : String(unread);

        header.hidden = unread === 0;
    }

    if (bell) {
        bell.setAttribute(
            "aria-label",
            `Notifications, ${unread} unread`
        );

        bell.title =
            unread > 0
                ? `Notifications (${unread} unread)`
                : "Notifications";
    }
}

async function refreshNotificationCount() {

    if (!isAuthenticated() || document.hidden) return;

    const version = ++notificationRequestVersion;

    try {

        const data =
            await NotificationsAPI.getUnreadCount();

        if (version === notificationRequestVersion) {
            updateNotificationBadges(data.unreadCount);
        }

    } catch (error) {

        if (error.status === 403) {
            window.location.replace("/");
        }

        // Preserve the last known count on network errors.
    }
}

function startNotificationPolling() {

    if (notificationTimer !== null) return;

    refreshNotificationCount();

    notificationTimer = window.setInterval(
        refreshNotificationCount,
        30000
    );

    window.addEventListener(
        "focus",
        refreshNotificationCount
    );

    document.addEventListener(
        "visibilitychange",
        () => {
            if (!document.hidden) {
                refreshNotificationCount();
            }
        }
    );
}