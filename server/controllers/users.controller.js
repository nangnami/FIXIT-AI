const ROLES = ["Admin", "Maintenance Staff", "Reporter"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FIELDS = "id,first_name,last_name,email,role,is_active,created_at,updated_at";

function fail(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function formatUser(user, currentId) {
    return {
        ...user,
        full_name: [user.first_name, user.last_name]
            .filter(Boolean).join(" "),
        is_self: user.id === currentId
    };
}

function requireAdmin(req, res) {
    if (!req.user) {
        fail(res, 401, "Authentication required.");
        return false;
    }

    if (req.user.role !== "Admin") {
        fail(res, 403, "Administrator access required.");
        return false;
    }

    return true;
}

function parseInteger(value, fallback, maximum) {
    if (value === undefined) return fallback;

    if (typeof value !== "string" || !/^\d+$/.test(value)) {
        return null;
    }

    const number = Number(value);

    return Number.isSafeInteger(number) &&
        number >= 1 &&
        number <= maximum
        ? number
        : null;
}

// GET ALL USERS

export async function getAllUsers(req, res) {
    if (!requireAdmin(req, res)) return;

    try {
        const db = req.supabase;

        const page = parseInteger(req.query.page, 1, 100000);
        const limit = parseInteger(req.query.limit, 10, 50);

        const role = req.query.role || "";
        const status = req.query.status || "";
        const sort = req.query.sort || "newest";

        if (page === null || limit === null) {
            return fail(res, 400, "Invalid pagination parameters.");
        }

        if (role && !ROLES.includes(role)) {
            return fail(res, 400, "Invalid role filter.");
        }

        if (status && !["active", "inactive"].includes(status)) {
            return fail(res, 400, "Invalid status filter.");
        }

        if (!["newest", "oldest", "name"].includes(sort)) {
            return fail(res, 400, "Invalid sorting option.");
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

        const count = () => db.from("profiles").select("id", {
            count: "exact",
            head: true
        });

        const results = await Promise.all([
            count(),
            count().eq("is_active", true),
            count().eq("is_active", false),
            count().eq("role", "Admin"),
            count().eq("role", "Maintenance Staff"),
            count().eq("role", "Reporter")
        ]);

        for (const result of results) {
            if (result.error) throw result.error;
        }

        const statistics = {
            total: results[0].count || 0,
            active: results[1].count || 0,
            inactive: results[2].count || 0,
            administrators: results[3].count || 0,
            maintenanceStaff: results[4].count || 0,
            reporters: results[5].count || 0
        };

        let query = db.from("profiles")
            .select(FIELDS, { count: "exact" });

        if (role) query = query.eq("role", role);

        if (status) {
            query = query.eq("is_active", status === "active");
        }

        const safeSearch = search
            .replace(/[(),."\\%_*]/g, " ")
            .trim();

        if (safeSearch) {
            const pattern = `%${safeSearch}%`;

            query = query.or(
                `first_name.ilike.${pattern},` +
                `last_name.ilike.${pattern},` +
                `email.ilike.${pattern}`
            );
        }

        if (sort === "name") {
            query = query
                .order("first_name", { ascending: true })
                .order("last_name", { ascending: true });
        } else {
            query = query.order("created_at", {
                ascending: sort === "oldest"
            });
        }

        query = query.order("id", { ascending: true });

        const from = (page - 1) * limit;

        const { data, count: totalCount, error } =
            await query.range(from, from + limit - 1);

        if (error) throw error;

        const total = totalCount || 0;

        return res.json({
            success: true,
            statistics,
            users: (data || []).map(
                user => formatUser(user, req.user.id)
            ),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        console.error("Get users:", error.message);
        return fail(res, 500, "Unable to retrieve users.");
    }
}

// GET USER DETAILS

export async function getUserDetails(req, res) {
    if (!requireAdmin(req, res)) return;

    try {
        const { userId } = req.params;

        if (!UUID.test(userId)) {
            return fail(res, 400, "Invalid user ID.");
        }

        const { data, error } = await req.supabase
            .from("profiles")
            .select(FIELDS)
            .eq("id", userId)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return fail(res, 404, "User not found.");
        }

        return res.json({
            success: true,
            user: formatUser(data, req.user.id)
        });

    } catch (error) {
        console.error("Get user details:", error.message);
        return fail(res, 500, "Unable to retrieve user details.");
    }
}

// SHARED ACCOUNT UPDATE

async function updateAccount(req, res, type) {
    if (!requireAdmin(req, res)) return;

    try {
        const { userId } = req.params;

        if (!UUID.test(userId)) {
            return fail(res, 400, "Invalid user ID.");
        }

        const isRole = type === "role";

        const value = isRole
            ? req.body?.role
            : req.body?.isActive;

        if (isRole && !ROLES.includes(value)) {
            return fail(res, 400, "Invalid user role.");
        }

        if (!isRole && typeof value !== "boolean") {
            return fail(res, 400, "Account status must be true or false.");
        }

        if (userId.toLowerCase() === req.user.id.toLowerCase()) {
            return fail(res, 403, isRole
                ? "You cannot change your own role."
                : "You cannot change your own account status."
            );
        }

        const db = req.supabase;

        const target = await db.from("profiles")
            .select("id,role,is_active")
            .eq("id", userId)
            .maybeSingle();

        if (target.error) throw target.error;

        if (!target.data) {
            return fail(res, 404, "User not found.");
        }

        const rpc = isRole
            ? "admin_update_user_role"
            : "admin_set_user_status";

        const params = isRole
            ? { p_user_id: userId, p_role: value }
            : { p_user_id: userId, p_is_active: value };

        const result = await db.rpc(rpc, params);

        if (result.error) throw result.error;

        if (
            result.data === false ||
            result.data?.success === false
        ) {
            return fail(res, 400, "Account update rejected.");
        }

        const updated = await db.from("profiles")
            .select(FIELDS)
            .eq("id", userId)
            .single();

        if (updated.error) throw updated.error;

        const actual = isRole
            ? updated.data.role
            : updated.data.is_active;

        if (actual !== value) {
            return fail(res, 409, "Account update could not be verified.");
        }

        return res.json({
            success: true,
            message: isRole
                ? "User role updated successfully."
                : value
                    ? "Account activated successfully."
                    : "Account deactivated successfully.",
            user: formatUser(updated.data, req.user.id)
        });

    } catch (error) {
        console.error("Update account:", error.message);
        return fail(res, 500, "Unable to update account.");
    }
}

export async function updateUserRole(req, res) {
    return updateAccount(req, res, "role");
}

export async function updateUserStatus(req, res) {
    return updateAccount(req, res, "status");
}