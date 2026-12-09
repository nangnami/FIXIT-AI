
import express from "express";

import {
    submitReport,
    getMyReports,
    attachPhoto,
    getReportDetails,
    getAllReports,
    getReportCategories,
    manageReport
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

const managementRoles = [
    "Maintenance Staff",
    "Admin"
];

// Submit maintenance report
router.post(
    "/",
    authenticate,
    authorize(...allowedRoles),
    submitReport
);

// Retrieve personal reports
router.get(
    "/my",
    authenticate,
    authorize(...allowedRoles),
    getMyReports
);

// Retrieve all maintenance reports
router.get(
    "/all",
    authenticate,
    authorize(...managementRoles),
    getAllReports
);

// Retrieve active categories
router.get(
    "/categories",
    authenticate,
    authorize(...managementRoles),
    getReportCategories
);

// Upload report photo
router.post(
    "/:reportId/photo",
    authenticate,
    authorize(...allowedRoles),
    uploadPhoto,
    attachPhoto
);

// Review and manage maintenance report
router.patch(
    "/:reportId/manage",
    authenticate,
    authorize(...managementRoles),
    manageReport
);

// Retrieve report details
router.get(
    "/:reportId",
    authenticate,
    authorize(...allowedRoles),
    getReportDetails
);

export default router;
