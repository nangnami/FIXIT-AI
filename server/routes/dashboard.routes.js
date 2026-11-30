import express from "express";

import {
    getDashboard
} from "../controllers/dashboard.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.get(
    "/",
    authenticate,
    authorize(
        "Reporter",
        "Maintenance Staff",
        "Admin"
    ),
    getDashboard
);

export default router;