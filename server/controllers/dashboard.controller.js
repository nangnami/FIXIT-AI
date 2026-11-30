export async function getDashboard(req, res) {

    try {

        const db = req.supabase;
        const user = req.user;

        const canManageReports = [
            "Admin",
            "Maintenance Staff"
        ].includes(user.role);

        // ===================================
        // REPORT QUERY
        // ===================================

        function reportQuery(columns = "*", options = {}) {

            let query = db
                .from("maintenance_reports")
                .select(columns, options);

            if (!canManageReports) {

                query = query.eq(
                    "reported_by",
                    user.id
                );

            }

            return query;

        }

        // ===================================
        // DASHBOARD STATISTICS
        // ===================================

        const [
            total,
            pending,
            inProgress,
            resolved,
            recentReports,
            unreadNotifications
        ] = await Promise.all([

            reportQuery("report_id", {
                count: "exact",
                head: true
            }),

            reportQuery("report_id", {
                count: "exact",
                head: true
            }).eq("status", "Pending"),

            reportQuery("report_id", {
                count: "exact",
                head: true
            }).eq("status", "In Progress"),

            reportQuery("report_id", {
                count: "exact",
                head: true
            }).eq("status", "Resolved"),

            reportQuery(`
                report_id,
                report_number,
                title,
                building,
                status,
                priority,
                ai_priority,
                ai_status,
                created_at
            `)
                .order("created_at", {
                    ascending: false
                })
                .limit(5),

            db
                .from("notifications")
                .select("notification_id", {
                    count: "exact",
                    head: true
                })
                .eq("user_id", user.id)
                .eq("is_read", false)

        ]);

        const results = [
            total,
            pending,
            inProgress,
            resolved,
            recentReports,
            unreadNotifications
        ];

        const failed = results.find(
            result => result.error
        );

        if (failed) {

            console.error(
                "Dashboard query failed:",
                failed.error.message
            );

            return res.status(500).json({
                success: false,
                message: "Unable to retrieve dashboard data."
            });

        }

        // ===================================
        // ADMIN STATISTICS
        // ===================================

        let userStatistics = null;

        if (user.role === "Admin") {

            const [
                totalUsers,
                activeUsers,
                inactiveUsers
            ] = await Promise.all([

                db
                    .from("profiles")
                    .select("id", {
                        count: "exact",
                        head: true
                    }),

                db
                    .from("profiles")
                    .select("id", {
                        count: "exact",
                        head: true
                    })
                    .eq("is_active", true),

                db
                    .from("profiles")
                    .select("id", {
                        count: "exact",
                        head: true
                    })
                    .eq("is_active", false)

            ]);

            const userError = [
                totalUsers,
                activeUsers,
                inactiveUsers
            ].find(result => result.error);

            if (userError) {

                console.error(
                    "User statistics error:",
                    userError.error.message
                );

                return res.status(500).json({
                    success: false,
                    message: "Unable to retrieve user statistics."
                });

            }

            userStatistics = {

                total: totalUsers.count ?? 0,

                active: activeUsers.count ?? 0,

                inactive: inactiveUsers.count ?? 0

            };

        }

        // ===================================
        // RESPONSE
        // ===================================

        res.set("Cache-Control", "no-store");

        return res.status(200).json({

            success: true,

            user: user.profile,

            scope: canManageReports
                ? "all"
                : "own",

            statistics: {

                total: total.count ?? 0,

                pending: pending.count ?? 0,

                inProgress: inProgress.count ?? 0,

                resolved: resolved.count ?? 0,

                unreadNotifications:
                    unreadNotifications.count ?? 0

            },

            userStatistics,

            recentReports:
                recentReports.data ?? []

        });

    } catch (error) {

        console.error(
            "Dashboard error:",
            error.message
        );

        return res.status(500).json({

            success: false,

            message: "An unexpected dashboard error occurred."

        });

    }

}