import express from "express";

import {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead
} from "../controllers/notifications.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
});

router.use(
    authenticate,
    authorize(
        "Reporter",
        "Maintenance Staff",
        "Admin"
    )
);

router.get("/", getNotifications);

router.get(
    "/unread-count",
    getUnreadCount
);

router.patch(
    "/read-all",
    markAllAsRead
);

router.patch(
    "/:notificationId/read",
    markAsRead
);

export default router;