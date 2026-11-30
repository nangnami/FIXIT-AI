import express from "express";

import {
    submitReport,
    getMyReports,
    attachPhoto
} from "../controllers/reports.controller.js";

import {
    authenticate,
    authorize
} from "../middleware/auth.middleware.js";

import {
    uploadPhoto
} from "../middleware/upload.middleware.js";

const router = express.Router();

const allowedRoles = [
    "Reporter",
    "Maintenance Staff",
    "Admin"
];

router.post(
    "/",
    authenticate,
    authorize(...allowedRoles),
    submitReport
);

router.get(
    "/my",
    authenticate,
    authorize(...allowedRoles),
    getMyReports
);

router.post(
    "/:reportId/photo",
    authenticate,
    authorize(...allowedRoles),
    uploadPhoto,
    attachPhoto
);

export default router;