import express from "express";

import {
    getAllUsers,
    getUserDetails,
    updateUserRole,
    updateUserStatus
} from "../controllers/users.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
});

router.use(authenticate, authorize("Admin"));

router.get("/", getAllUsers);
router.get("/:userId", getUserDetails);
router.patch("/:userId/role", updateUserRole);
router.patch("/:userId/status", updateUserStatus);

export default router;