const FIELDS = `
    notification_id,
    report_id,
    title,
    message,
    notification_type,
    is_read,
    created_at
`;

const TYPES = [
    "General",
    "Report Submitted",
    "Report Reviewed",
    "Status Updated",
    "Priority Updated",
    "Report Resolved"
];

function fail(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function parseInteger(value, fallback, maximum) {
    if (value === undefined) return fallback;

    if (
        typeof value !== "string" ||
        !/^\d+$/.test(value)
    ) {
        return null;
    }

    const number = Number(value);

    return Number.isSafeInteger(number) &&
        number >= 1 &&
        number <= maximum
        ? number
        : null;
}

function validNotificationId(value) {
    return typeof value === "string" &&
        /^[1-9]\d*$/.test(value) &&
        value.length <= 19 &&
        BigInt(value) <= 9223372036854775807n;
}

// ==========================================
// GET NOTIFICATIONS
// ==========================================

export async function getNotifications(req, res) {
    try {
        const db = req.supabase;
        const userId = req.user.id;

        const page = parseInteger(
            req.query.page, 1, 100000
        );

        const limit = parseInteger(
            req.query.limit, 10, 50
        );

        const status = req.query.status || "";
        const type = req.query.type || "";
        const sort = req.query.sort || "newest";

        if (page === null || limit === null) {
            return fail(
                res, 400,
                "Invalid pagination parameters."
            );
        }

        if (
            status &&
            !["all", "read", "unread"].includes(status)
        ) {
            return fail(
                res, 400,
                "Invalid notification status."
            );
        }

        if (type && !TYPES.includes(type)) {
            return fail(
                res, 400,
                "Invalid notification type."
            );
        }

        if (!["newest", "oldest"].includes(sort)) {
            return fail(
                res, 400,
                "Invalid sorting option."
            );
        }

        if (
            req.query.search !== undefined &&
            typeof req.query.search !== "string"
        ) {
            return fail(res, 400, "Invalid search.");
        }

        const search = (req.query.search || "").trim();

        if (search.length > 100) {
            return fail(res, 400, "Search is too long.");
        }

        // Statistics are always scoped to the current user.

        const count = () => db
            .from("notifications")
            .select("notification_id", {
                count: "exact",
                head: true
            })
            .eq("user_id", userId);

        const results = await Promise.all([
            count(),
            count().eq("is_read", false),
            count().eq("is_read", true)
        ]);

        for (const result of results) {
            if (result.error) throw result.error;
        }

        const statistics = {
            total: results[0].count || 0,
            unread: results[1].count || 0,
            read: results[2].count || 0
        };

        let query = db
            .from("notifications")
            .select(FIELDS, { count: "exact" })
            .eq("user_id", userId);

        if (status === "read") {
            query = query.eq("is_read", true);
        }

        if (status === "unread") {
            query = query.eq("is_read", false);
        }

        if (type) {
            query = query.eq("notification_type", type);
        }

        const safeSearch = search
            .replace(/[(),."\\%_*]/g, " ")
            .trim();

        if (safeSearch) {
            const pattern = `%${safeSearch}%`;

            query = query.or(
                `title.ilike.${pattern},` +
                `message.ilike.${pattern}`
            );
        }

        const ascending = sort === "oldest";

        query = query
            .order("created_at", { ascending })
            .order("notification_id", { ascending });

        const from = (page - 1) * limit;

        const {
            data,
            count: totalCount,
            error
        } = await query.range(
            from,
            from + limit - 1
        );

        if (error) throw error;

        const total = totalCount || 0;

        return res.json({
            success: true,
            statistics,
            notifications: data || [],
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        console.error(
            "Get notifications:",
            error.message
        );

        return fail(
            res, 500,
            "Unable to retrieve notifications."
        );
    }
}

// ==========================================
// GET UNREAD COUNT
// ==========================================

export async function getUnreadCount(req, res) {
    try {
        const { count, error } = await req.supabase
            .from("notifications")
            .select("notification_id", {
                count: "exact",
                head: true
            })
            .eq("user_id", req.user.id)
            .eq("is_read", false);

        if (error) throw error;

        return res.json({
            success: true,
            unreadCount: count || 0
        });

    } catch (error) {
        console.error(
            "Unread notification count:",
            error.message
        );

        return fail(
            res, 500,
            "Unable to retrieve unread count."
        );
    }
}

// ==========================================
// MARK ONE NOTIFICATION AS READ
// ==========================================

export async function markAsRead(req, res) {
    try {
        const { notificationId } = req.params;

        if (!validNotificationId(notificationId)) {
            return fail(
                res, 400,
                "Invalid notification ID."
            );
        }

        const { data, error } = await req.supabase
            .from("notifications")
            .update({
                is_read: true
            })
            .eq("notification_id", notificationId)
            .eq("user_id", req.user.id)
            .select(FIELDS)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return fail(
                res, 404,
                "Notification not found."
            );
        }

        return res.json({
            success: true,
            message: "Notification marked as read.",
            notification: data
        });

    } catch (error) {
        console.error(
            "Mark notification as read:",
            error.message
        );

        return fail(
            res, 500,
            "Unable to update notification."
        );
    }
}

// ==========================================
// MARK ALL NOTIFICATIONS AS READ
// ==========================================

export async function markAllAsRead(req, res) {
    try {
        const { count, error } = await req.supabase
            .from("notifications")
            .update(
                { is_read: true },
                { count: "exact" }
            )
            .eq("user_id", req.user.id)
            .eq("is_read", false);

        if (error) throw error;

        return res.json({
            success: true,
            message: "All notifications marked as read.",
            updatedCount: count || 0
        });

    } catch (error) {
        console.error(
            "Mark all notifications as read:",
            error.message
        );

        return fail(
            res, 500,
            "Unable to update notifications."
        );
    }
}