const API_BASE = "/api";
const SESSION_KEY = "fixit_session";

// ===================================
// SESSION MANAGEMENT
// ===================================

export function saveSession(session) {

    sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
            access_token: session.access_token,
            expires_at: session.expires_at
        })
    );

}

export function getSession() {

    try {

        const session = JSON.parse(
            sessionStorage.getItem(SESSION_KEY)
        );

        if (!session?.access_token) {
            return null;
        }

        if (
            session.expires_at &&
            session.expires_at <= Date.now() / 1000
        ) {

            clearSession();

            return null;

        }

        return session;

    } catch {

        clearSession();

        return null;

    }

}

export function clearSession() {

    sessionStorage.removeItem(SESSION_KEY);

}

export function isAuthenticated() {

    return Boolean(getSession());

}

// ===================================
// API REQUEST
// ===================================

export async function apiRequest(
    endpoint,
    options = {}
) {

    const {
        method = "GET",
        body,
        authenticated = false
    } = options;

    const headers = {
        "Content-Type": "application/json"
    };

    if (authenticated) {

        const session = getSession();

        if (!session) {

            clearSession();

            window.location.replace("/");

            throw new Error(
                "Your session has expired."
            );

        }

        headers.Authorization =
            `Bearer ${session.access_token}`;

    }

    let response;

    try {

        response = await fetch(
            `${API_BASE}${endpoint}`,
            {
                method,
                headers,
                body: body === undefined
                    ? undefined
                    : JSON.stringify(body),
                cache: "no-store"
            }
        );

    } catch {

        throw new Error(
            "Unable to connect to the server. Please try again."
        );

    }

    let data;

    try {

        data = await response.json();

    } catch {

        throw new Error(
            "The server returned an invalid response."
        );

    }

    if (!response.ok || data.success === false) {

        if (
            authenticated &&
            response.status === 401
        ) {

            clearSession();

            window.location.replace("/");

        }

        const error = new Error(
            data.message || "Something went wrong."
        );

        error.status = response.status;

        throw error;

    }

    return data;

}

// ===================================
// AUTHENTICATION API
// ===================================

export const AuthAPI = {

    register(userData) {

        return apiRequest("/auth/register", {

            method: "POST",

            body: userData

        });

    },

    async login(email, password) {

        const data = await apiRequest(
            "/auth/login",
            {
                method: "POST",
                body: {
                    email,
                    password
                }
            }
        );

        saveSession(data.session);

        return data;

    },

    getCurrentUser() {

        return apiRequest("/auth/me", {

            authenticated: true

        });

    },

    async logout() {

        try {

            if (getSession()) {

                await apiRequest("/auth/logout", {

                    method: "POST",

                    authenticated: true

                });

            }

        } finally {

            clearSession();

            window.location.replace("/");

        }

    }

};
// ===================================
// REPORTS API
// ===================================

export const ReportsAPI = {

    submit(reportData) {

        return apiRequest("/reports", {

            method: "POST",

            authenticated: true,

            body: reportData

        });

    },

    getMyReports({

        page = 1,

        limit = 10,

        status = "",

        search = ""

    } = {}) {

        const params = new URLSearchParams({

            page: String(page),

            limit: String(limit)

        });

        if (status) {

            params.set("status", status);

        }

        if (search) {

            params.set("search", search);

        }

        return apiRequest(

            `/reports/my?${params.toString()}`,

            {

                authenticated: true

            }

        );

    },

    getDetails(reportId) {

        return apiRequest(

            `/reports/${encodeURIComponent(reportId)}`,

            {

                authenticated: true

            }

        );

    }

};
// ===================================
// PHOTO ATTACHMENT API
// ===================================

export async function uploadReportPhoto(
    reportId,
    photo
) {

    const session = getSession();

    if (!session) {

        const error =
            new Error("Your session has expired.");

        error.status = 401;

        throw error;

    }

    const formData = new FormData();

    formData.append("photo", photo);

    const response = await fetch(

        `/api/reports/${encodeURIComponent(reportId)}/photo`,

        {

            method: "POST",

            headers: {

                Authorization:
                    `Bearer ${session.access_token}`

            },

            body: formData,

            cache: "no-store"

        }

    );

    const data = await response.json();

    if (!response.ok || !data.success) {

        const error = new Error(

            data.message ||
            "Photo upload failed."

        );

        error.status = response.status;

        throw error;

    }

    return data;

}

// ============================================
// MAINTENANCE MANAGEMENT API
// ============================================

export const ManagementAPI = {
    getAllReports({
        page = 1,
        limit = 10,
        status = "",
        priority = "",
        category = "",
        search = "",
        sort = "newest"
    } = {}) {
        const params = new URLSearchParams({
            page: String(page),
            limit: String(limit),
            sort
        });

        if (status) params.set("status", status);
        if (priority) params.set("priority", priority);
        if (category) params.set("category", category);
        if (search) params.set("search", search);

        return apiRequest(
            `/reports/all?${params.toString()}`,
            { authenticated: true }
        );
    },

    getCategories() {
        return apiRequest("/reports/categories", {
            authenticated: true
        });
    },

    manageReport(reportId, reportData) {
        return apiRequest(
            `/reports/${encodeURIComponent(reportId)}/manage`,
            {
                method: "PATCH",
                authenticated: true,
                body: reportData
            }
        );
    }
};

// ==========================================
// USER MANAGEMENT API
// ==========================================

export const UsersAPI = {

    getAllUsers({
        page = 1,
        limit = 10,
        role = "",
        status = "",
        search = "",
        sort = "newest"
    } = {}) {

        const params = new URLSearchParams({
            page: String(page),
            limit: String(limit),
            sort
        });

        if (role) params.set("role", role);
        if (status) params.set("status", status);
        if (search) params.set("search", search);

        return apiRequest(
            `/users?${params.toString()}`,
            { authenticated: true }
        );
    },

    getUserDetails(userId) {
        return apiRequest(
            `/users/${encodeURIComponent(userId)}`,
            { authenticated: true }
        );
    },

    updateRole(userId, role) {
        return apiRequest(
            `/users/${encodeURIComponent(userId)}/role`,
            {
                method: "PATCH",
                authenticated: true,
                body: { role }
            }
        );
    },

    updateStatus(userId, isActive) {
        return apiRequest(
            `/users/${encodeURIComponent(userId)}/status`,
            {
                method: "PATCH",
                authenticated: true,
                body: { isActive }
            }
        );
    }
};


// ==========================================
// NOTIFICATIONS API
// ==========================================

export const NotificationsAPI = {

    getNotifications({
        page = 1,
        limit = 10,
        status = "all",
        type = "",
        search = "",
        sort = "newest"
    } = {}) {

        const params = new URLSearchParams({
            page: String(page),
            limit: String(limit),
            status,
            sort
        });

        if (type) params.set("type", type);
        if (search) params.set("search", search);

        return apiRequest(
            `/notifications?${params.toString()}`,
            { authenticated: true }
        );
    },

    getUnreadCount() {
        return apiRequest(
            "/notifications/unread-count",
            { authenticated: true }
        );
    },

    markAsRead(notificationId) {
        return apiRequest(
            `/notifications/${encodeURIComponent(notificationId)}/read`,
            {
                method: "PATCH",
                authenticated: true
            }
        );
    },

    markAllAsRead() {
        return apiRequest(
            "/notifications/read-all",
            {
                method: "PATCH",
                authenticated: true
            }
        );
    }
};

// ==========================================
// PROFILE API
// ==========================================

export const ProfileAPI = {

    getProfile() {
        return apiRequest("/profile", {
            authenticated: true
        });
    },

    updateProfile(profileData) {
        return apiRequest("/profile", {
            method: "PATCH",
            authenticated: true,
            body: profileData
        });
    },

    changePassword(passwordData) {
        return apiRequest("/profile/password", {
            method: "PATCH",
            authenticated: true,
            body: passwordData
        });
    }
};

export const RecoveryAPI = {

    requestReset(email) {
        return apiRequest("/auth/forgot-password", {
            method: "POST",
            body: { email }
        });
    },

    getConfig() {
        return apiRequest("/auth/recovery-config");
    }

};