import {
    UsersAPI,
    apiRequest,
    isAuthenticated,
    clearSession
} from "./api.js";

import {
    initializeLayout,
    escapeHTML,
    refreshIcons
} from "./layout.js";

const $ = id => document.getElementById(id);

const state = {
    page: 1,
    limit: 10,
    role: "",
    status: "",
    search: "",
    sort: "newest"
};

const descriptions = {
    Reporter:
        "Can submit maintenance reports and track their own reports.",
    "Maintenance Staff":
        "Can review and manage maintenance reports, except their own submissions.",
    Admin:
        "Has full administrative access, including user and maintenance management."
};

let currentUser = null;
let selectedUser = null;
let requestVersion = 0;
let modalVersion = 0;
let searchTimer = null;
let saving = false;

document.addEventListener("DOMContentLoaded", initializePage);

// ==========================================
// PAGE INITIALIZATION
// ==========================================

async function initializePage() {
    if (!isAuthenticated()) {
        window.location.replace("/");
        return;
    }

    try {
        const dashboard = await apiRequest("/dashboard", {
            authenticated: true
        });

        currentUser = dashboard.user;

        if (currentUser.role !== "Admin") {
            window.location.replace("/pages/dashboard.html");
            return;
        }

        initializeLayout(
            currentUser,
            "User Management",
            dashboard.statistics?.unreadNotifications || 0
        );

        initializeEvents();

        $("pageLoading").classList.add("hidden");
        $("appLayout").classList.remove("hidden");

        await loadUsers();

        refreshIcons();

    } catch (error) {
        if (handleAccessError(error)) return;

        const loading = $("pageLoading");
        loading.textContent = "";

        const message = document.createElement("p");
        message.textContent = error.message ||
            "Unable to load user management.";

        const retry = document.createElement("button");
        retry.className = "btn btn-primary";
        retry.textContent = "Try Again";
        retry.addEventListener("click", () => location.reload());

        loading.append(message, retry);
    }
}

function handleAccessError(error) {
    if (error.status === 401) {
        clearSession();
        window.location.replace("/");
        return true;
    }

    if (error.status === 403) {
        window.location.replace("/pages/dashboard.html");
        return true;
    }

    return false;
}

// ==========================================
// EVENTS AND FILTERS
// ==========================================

function initializeEvents() {
    document.querySelectorAll(".management-tab")
        .forEach(button => {
            button.addEventListener("click", () => {
                state.status = button.dataset.status || "";
                state.page = 1;
                updateTabs();
                loadUsers();
            });
        });

    $("searchInput").addEventListener("input", event => {
        clearTimeout(searchTimer);

        state.search = event.target.value.trim();
        state.page = 1;

        searchTimer = setTimeout(loadUsers, 350);
    });

    $("roleFilter").addEventListener("change", event => {
        state.role = event.target.value;
        state.page = 1;
        loadUsers();
    });

    $("sortFilter").addEventListener("change", event => {
        state.sort = event.target.value;
        state.page = 1;
        loadUsers();
    });

    $("pageSize").addEventListener("change", event => {
        state.limit = Number(event.target.value);
        state.page = 1;
        loadUsers();
    });

    $("refreshUsers").addEventListener("click", loadUsers);
    $("resetFilters").addEventListener("click", resetFilters);

    $("usersTableContainer").addEventListener("click", event => {
        const button = event.target.closest("[data-user-id]");

        if (button) {
            openUserModal(button.dataset.userId);
        }
    });

    $("paginationButtons").addEventListener("click", event => {
        const button = event.target.closest("[data-page]");

        if (button && !button.disabled) {
            state.page = Number(button.dataset.page);
            loadUsers();
        }
    });

    $("closeModal").addEventListener("click", closeModal);
    $("cancelModal").addEventListener("click", closeModal);

    $("userModal").addEventListener("cancel", event => {
        event.preventDefault();
        closeModal();
    });

    $("modalRole").addEventListener("change", updateModalControls);
    $("saveRole").addEventListener("click", saveRole);
    $("toggleStatus").addEventListener("click", toggleStatus);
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
        limit: 10,
        role: "",
        status: "",
        search: "",
        sort: "newest"
    });

    $("searchInput").value = "";
    $("roleFilter").value = "";
    $("sortFilter").value = "newest";
    $("pageSize").value = "10";

    updateTabs();
    loadUsers();
}

// ==========================================
// LOAD USER LIST
// ==========================================

async function loadUsers() {
    clearTimeout(searchTimer);

    const version = ++requestVersion;

    $("listError").classList.add("hidden");
    $("refreshUsers").disabled = true;

    $("usersTableContainer").innerHTML =
        '<div class="management-empty">Loading users...</div>';

    $("paginationButtons").textContent = "";

    try {
        const result = await UsersAPI.getAllUsers(state);

        if (version !== requestVersion) return;

        const pagination = result.pagination;

        if (
            state.page > 1 &&
            state.page > Math.max(1, pagination.totalPages)
        ) {
            state.page = Math.max(1, pagination.totalPages);
            return loadUsers();
        }

        renderStatistics(result.statistics);
        renderUsers(result.users || []);
        renderPagination(pagination);

    } catch (error) {
        if (version !== requestVersion) return;
        if (handleAccessError(error)) return;

        $("listError").textContent = error.message;
        $("listError").classList.remove("hidden");

        $("usersTableContainer").innerHTML =
            '<div class="management-empty">Unable to load users.</div>';

        $("paginationInfo").textContent = "Users unavailable";

    } finally {
        if (version === requestVersion) {
            $("refreshUsers").disabled = false;
            refreshIcons();
        }
    }
}

// ==========================================
// STATISTICS
// ==========================================

function renderStatistics(stats) {
    const cards = [
        {
            label: "Total Users",
            value: stats.total,
            icon: "users",
            color: "teal",
            note: "All registered accounts"
        },
        {
            label: "Active Users",
            value: stats.active,
            icon: "user-check",
            color: "green",
            note: "Accounts with system access"
        },
        {
            label: "Inactive Users",
            value: stats.inactive,
            icon: "user-x",
            color: "red",
            note: "Accounts with restricted access"
        },
        {
            label: "Administrators",
            value: stats.administrators,
            icon: "shield-check",
            color: "blue",
            note: "Administrative accounts"
        }
    ];

    $("userStats").innerHTML = cards.map(card => `
        <article class="users-stat-card">
            <div class="users-stat-top">
                <span class="users-stat-label">${card.label}</span>
                <div class="users-stat-icon ${card.color}">
                    <i data-lucide="${card.icon}"></i>
                </div>
            </div>
            <strong class="users-stat-value">
                ${Number(card.value || 0)}
            </strong>
            <span class="users-stat-note">${card.note}</span>
        </article>
    `).join("");
}

// ==========================================
// DISPLAY UTILITIES
// ==========================================

function getName(user) {
    return user.full_name ||
        [user.first_name, user.last_name]
            .filter(Boolean).join(" ") ||
        "Unnamed User";
}

function getInitials(user) {
    return (
        (user.first_name?.[0] || "") +
        (user.last_name?.[0] || "")
    ).toUpperCase() || "U";
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila"
    }).format(date);
}

function roleBadge(role) {
    const classes = {
        Admin: "admin",
        "Maintenance Staff": "staff",
        Reporter: "reporter"
    };

    return `
        <span class="users-badge ${classes[role] || "reporter"}">
            ${escapeHTML(role)}
        </span>
    `;
}

function statusBadge(active) {
    return `
        <span class="users-badge ${active ? "active" : "inactive"}">
            <span class="users-dot"></span>
            ${active ? "Active" : "Inactive"}
        </span>
    `;
}

function isSelf(user) {
    return Boolean(
        user.is_self ||
        user.id === currentUser?.id
    );
}

// ==========================================
// USER TABLE
// ==========================================

function renderUsers(users) {
    const container = $("usersTableContainer");

    if (!users.length) {
        container.innerHTML = `
            <div class="management-empty">
                <i data-lucide="users"></i>
                <h3>No users found</h3>
                <p>Try adjusting your search or filters.</p>
            </div>
        `;
        return;
    }

    const rows = users.map(user => `
        <tr>
            <td>
                <div class="users-identity">
                    <div class="users-avatar">
                        ${escapeHTML(getInitials(user))}
                    </div>

                    <div>
                        <span class="users-name">
                            ${escapeHTML(getName(user))}
                            ${isSelf(user)
                                ? '<span class="users-you">You</span>'
                                : ""}
                        </span>

                        <span class="users-email">
                            ${escapeHTML(user.email)}
                        </span>
                    </div>
                </div>
            </td>

            <td>${roleBadge(user.role)}</td>

            <td>${statusBadge(user.is_active)}</td>

            <td>${formatDate(user.created_at)}</td>

            <td class="users-action-cell"></td>
        </tr>
    `).join("");

    container.innerHTML = `
        <div class="users-table-wrap">
            <table class="users-table">
                <thead>
                    <tr>
                        <th scope="col">User</th>
                        <th scope="col">Role</th>
                        <th scope="col">Status</th>
                        <th scope="col">Registered</th>
                        <th scope="col">Actions</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
    `;

    // Assign IDs using DOM properties rather than HTML attributes.

    container.querySelectorAll(".users-action-cell")
        .forEach((cell, index) => {
            const user = users[index];
            const button = document.createElement("button");

            button.type = "button";
            button.className = "users-action-button";
            button.dataset.userId = user.id;

            button.innerHTML = isSelf(user)
                ? '<i data-lucide="eye"></i> View'
                : '<i data-lucide="square-pen"></i> Manage';

            cell.appendChild(button);
        });
}

// ==========================================
// PAGINATION
// ==========================================

function renderPagination(pagination) {
    const total = Number(pagination.total || 0);
    const pages = Number(pagination.totalPages || 0);

    const start = total
        ? (state.page - 1) * state.limit + 1
        : 0;

    const end = Math.min(state.page * state.limit, total);

    $("paginationInfo").textContent =
        `Showing ${start}-${end} of ${total} users`;

    const buttons = $("paginationButtons");
    buttons.textContent = "";

    function addButton(page, text, disabled, current, icon) {
        const button = document.createElement("button");

        button.type = "button";
        button.dataset.page = String(page);
        button.disabled = disabled;

        if (current) {
            button.classList.add("current");
            button.setAttribute("aria-current", "page");
        }

        if (icon) {
            button.setAttribute("aria-label", text);

            const element = document.createElement("i");
            element.dataset.lucide = icon;
            button.appendChild(element);
        } else {
            button.textContent = text;
        }

        buttons.appendChild(button);
    }

    addButton(
        state.page - 1,
        "Previous page",
        state.page <= 1,
        false,
        "chevron-left"
    );

    const first = Math.max(1, state.page - 2);
    const last = Math.min(pages, state.page + 2);

    for (let page = first; page <= last; page++) {
        addButton(
            page,
            String(page),
            false,
            page === state.page
        );
    }

    addButton(
        state.page + 1,
        "Next page",
        state.page >= pages,
        false,
        "chevron-right"
    );
}

// ==========================================
// ACCOUNT MANAGEMENT MODAL
// ==========================================

async function openUserModal(userId) {
    if (saving) return;

    const version = ++modalVersion;

    selectedUser = null;

    $("modalFeedback").classList.add("hidden");
    $("modalContent").classList.add("hidden");
    $("modalLoading").classList.remove("hidden");

    if (!$("userModal").open) {
        $("userModal").showModal();
    }

    refreshIcons();

    try {
        const result = await UsersAPI.getUserDetails(userId);

        if (
            version !== modalVersion ||
            !$("userModal").open
        ) return;

        selectedUser = result.user;

        renderModal();

    } catch (error) {
        if (version !== modalVersion) return;
        if (handleAccessError(error)) return;

        showFeedback("modalFeedback", error.message, true);

    } finally {
        if (version === modalVersion) {
            $("modalLoading").classList.add("hidden");
        }
    }
}

function renderModal() {
    if (!selectedUser) return;

    const user = selectedUser;

    $("modalTitle").textContent = isSelf(user)
        ? "Account Details"
        : "Manage Account";

    $("modalAvatar").textContent = getInitials(user);
    $("modalName").textContent = getName(user);
    $("modalEmail").textContent = user.email || "";
    $("modalCreated").textContent = formatDate(user.created_at);
    $("modalUpdated").textContent = formatDate(user.updated_at);

    $("modalBadges").innerHTML =
        roleBadge(user.role) + statusBadge(user.is_active);

    $("modalRole").value = user.role;

    $("selfNotice").classList.toggle(
        "hidden",
        !isSelf(user)
    );

    $("statusDescription").textContent = user.is_active
        ? "This account currently has access to FIXIT AI. Deactivation blocks further authenticated requests."
        : "This account is inactive. Reactivation restores access according to its assigned role.";

    const button = $("toggleStatus");

    button.className = "users-status-button " +
        (user.is_active ? "deactivate" : "activate");

    button.innerHTML = user.is_active
        ? '<i data-lucide="user-x"></i> Deactivate Account'
        : '<i data-lucide="user-check"></i> Activate Account';

    $("modalContent").classList.remove("hidden");

    updateModalControls();
    refreshIcons();
}

function updateModalControls() {
    if (!selectedUser) return;

    const protectedAccount = isSelf(selectedUser);
    const role = $("modalRole").value;

    $("roleDescription").textContent =
        descriptions[role] || "";

    $("modalRole").disabled =
        protectedAccount || saving;

    $("saveRole").disabled =
        protectedAccount ||
        saving ||
        role === selectedUser.role;

    $("toggleStatus").disabled =
        protectedAccount || saving;

    $("closeModal").disabled = saving;
    $("cancelModal").disabled = saving;
}

function closeModal() {
    if (saving) return;

    modalVersion++;
    selectedUser = null;

    $("userModal").close();
}

function showFeedback(id, message, error = false) {
    const element = $(id);

    element.textContent = message;
    element.classList.toggle("error", error);
    element.classList.remove("hidden");
}

// ==========================================
// ROLE UPDATE
// ==========================================

async function saveRole() {
    if (
        !selectedUser ||
        saving ||
        isSelf(selectedUser)
    ) return;

    const role = $("modalRole").value;

    if (
        !Object.hasOwn(descriptions, role) ||
        role === selectedUser.role
    ) return;

    const confirmed = window.confirm(
        `Change ${getName(selectedUser)}'s role ` +
        `from ${selectedUser.role} to ${role}?`
    );

    if (!confirmed) return;

    await performMutation(
        () => UsersAPI.updateRole(selectedUser.id, role)
    );
}

// ==========================================
// ACCOUNT STATUS UPDATE
// ==========================================

async function toggleStatus() {
    if (
        !selectedUser ||
        saving ||
        isSelf(selectedUser)
    ) return;

    const nextStatus = !selectedUser.is_active;

    const action = nextStatus
        ? "Activate"
        : "Deactivate";

    const confirmed = window.confirm(
        `${action} ${getName(selectedUser)}'s account?` +
        (nextStatus
            ? ""
            : "\n\nThis will block the user's system access.")
    );

    if (!confirmed) return;

    await performMutation(
        () => UsersAPI.updateStatus(
            selectedUser.id,
            nextStatus
        )
    );
}

async function performMutation(operation) {
    saving = true;

    updateModalControls();

    $("modalFeedback").classList.add("hidden");
    $("pageFeedback").classList.add("hidden");

    const userId = selectedUser.id;

    try {
        const result = await operation();

        selectedUser = result.user;

        renderModal();

        showFeedback(
            "modalFeedback",
            result.message || "Account updated successfully."
        );

        showFeedback(
            "pageFeedback",
            result.message || "Account updated successfully."
        );

        await loadUsers();

    } catch (error) {
        if (handleAccessError(error)) return;

        // A request may have succeeded before a network failure.
        // Re-read the account to avoid showing stale information.

        try {
            const latest = await UsersAPI.getUserDetails(userId);
            selectedUser = latest.user;
            renderModal();
        } catch (refreshError) {
            if (handleAccessError(refreshError)) return;
        }

        showFeedback(
            "modalFeedback",
            error.message +
            " Refresh the account before retrying if its status is uncertain.",
            true
        );

        await loadUsers();

    } finally {
        saving = false;
        updateModalControls();
    }
}