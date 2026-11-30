import express from "express";

import {

    submitReport,

    getMyReports,

    attachPhoto,

    getReportDetails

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

// Attach supporting photo

router.post(

    "/:reportId/photo",

    authenticate,

    authorize(...allowedRoles),

    uploadPhoto,

    attachPhoto

);

// Retrieve individual report details

router.get(

    "/:reportId",

    authenticate,

    authorize(...allowedRoles),

    getReportDetails

);

export default router;