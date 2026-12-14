import { getMaintenanceIntelligence } from "../services/maintenance-intelligence.js";
﻿import { randomUUID } from "node:crypto";

import {
    supabaseAdmin
} from "../services/supabase.js";

import {
    processReportAnalysis
} from "../services/ai-analysis.js";

// ===================================
// INPUT VALIDATION
// ===================================

function normalizeText(value) {
    return typeof value === "string"
        ? value.trim()
        : "";
}

function validOptionalText(value, maxLength) {

    return value === undefined ||
        value === null ||
        (
            typeof value === "string" &&
            value.trim().length <= maxLength
        );

}

// ===================================
// SUBMIT MAINTENANCE REPORT
// ===================================

export async function submitReport(req, res) {

    try {

        const {
            title,
            description,
            building,
            floor,
            room,
            locationDetails
        } = req.body || {};

        const cleanTitle = normalizeText(title);

        const cleanDescription =
            normalizeText(description);

        const cleanBuilding =
            normalizeText(building);

        // Validate title

        if (
            cleanTitle.length < 3 ||
            cleanTitle.length > 150
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Report title must contain 3 to 150 characters."
            });

        }

        // Validate description

        if (
            cleanDescription.length < 10 ||
            cleanDescription.length > 5000
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Description must contain 10 to 5000 characters."
            });

        }

        // Validate building

        if (
            !cleanBuilding ||
            cleanBuilding.length > 150
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Please provide a valid building or location."
            });

        }

        // Validate optional location fields

        if (
            !validOptionalText(floor, 100) ||
            !validOptionalText(room, 100) ||
            !validOptionalText(locationDetails, 1000)
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Additional location information is invalid or too long."
            });

        }

        // ===================================
        // SUBMIT THROUGH SUPABASE RPC
        // ===================================

        const { data, error } =
            await req.supabase.rpc(
                "submit_maintenance_report",
                {
                    p_title: cleanTitle,

                    p_description: cleanDescription,

                    p_building: cleanBuilding,

                    p_floor:
                        normalizeText(floor) || null,

                    p_room:
                        normalizeText(room) || null,

                    p_location_details:
                        normalizeText(locationDetails) || null
                }
            );

        if (error) {

            console.error(
                "Report submission error:",
                error.message
            );

            return res.status(500).json({
                success: false,
                message:
                    "Unable to submit your maintenance report."
            });

        }

        if (!data?.success) {

            return res.status(400).json({
                success: false,
                message:
                    data?.message ||
                    "Report submission failed."
            });

        }

        // ===================================
        // AUTOMATIC AI ANALYSIS
        // ===================================

        let analysisResult = {

            success: false,

            ai_status: data.ai_status || "Pending"

        };

        try {

            analysisResult =
                await processReportAnalysis(
                    data.report_id
                );

        } catch (analysisError) {

            console.error(

                "Automatic analysis error:",

                analysisError.message

            );

        }

        res.set("Cache-Control", "no-store");

        return res.status(201).json({

            success: true,

            message:
                "Maintenance report submitted successfully.",

            report: {

                report_id: data.report_id,

                report_number: data.report_number,

                status: data.status,

                ai_status: analysisResult.ai_status

            }

        });

    } catch (error) {

        console.error(
            "Unexpected submission error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message:
                "An unexpected error occurred while submitting the report."
        });

    }

}

// ===================================
// GET MY REPORTS
// ===================================

export async function getMyReports(req, res) {

    try {

        const requestedPage =
            Number(req.query.page || 1);

        const requestedLimit =
            Number(req.query.limit || 10);

        const page =
            Number.isSafeInteger(requestedPage) &&
            requestedPage > 0 &&
            requestedPage <= 100000
                ? requestedPage
                : 1;

        const limit =
            Number.isSafeInteger(requestedLimit) &&
            requestedLimit > 0
                ? Math.min(requestedLimit, 50)
                : 10;

        const status =
            normalizeText(req.query.status);

        const search =
            normalizeText(req.query.search);

        const allowedStatuses = [
            "Pending",
            "In Progress",
            "Resolved"
        ];

        if (
            status &&
            !allowedStatuses.includes(status)
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid report status."
            });

        }

        if (search.length > 100) {

            return res.status(400).json({
                success: false,
                message: "Search must not exceed 100 characters."
            });

        }

        const from = (page - 1) * limit;

        const to = from + limit - 1;

        const db = req.supabase;

        // ===================================
        // PERSONAL REPORT STATISTICS
        // ===================================

        function countReports(reportStatus = null) {

            let query = db
                .from("maintenance_reports")
                .select("report_id", {
                    count: "exact",
                    head: true
                })
                .eq("reported_by", req.user.id);

            if (reportStatus) {

                query = query.eq(
                    "status",
                    reportStatus
                );

            }

            return query;

        }

        const [
            totalResult,
            pendingResult,
            progressResult,
            resolvedResult
        ] = await Promise.all([

            countReports(),

            countReports("Pending"),

            countReports("In Progress"),

            countReports("Resolved")

        ]);

        const statisticsError = [

            totalResult,
            pendingResult,
            progressResult,
            resolvedResult

        ].find(result => result.error);

        if (statisticsError) {

            throw statisticsError.error;

        }

        // ===================================
        // REPORT LIST
        // ===================================

        let query = db

            .from("maintenance_reports")

            .select(`
                report_id,
                report_number,
                title,
                building,
                floor,
                room,
                status,
                priority,
                ai_priority,
                ai_status,
                photo_path,
                created_at,
                updated_at
            `, {
                count: "exact"
            })

            .eq("reported_by", req.user.id);

        // Status filter

        if (status) {

            query = query.eq("status", status);

        }

        // Search filter

        if (search) {

            // Remove PostgREST filter delimiters
            // and wildcard characters.

            const safeSearch = search

                .replace(/[(),."\\%_*]/g, " ")

                .replace(/\s+/g, " ")

                .trim();

            if (safeSearch) {

                query = query.or(
                    `report_number.ilike.%${safeSearch}%,` +
                    `title.ilike.%${safeSearch}%,` +
                    `building.ilike.%${safeSearch}%`
                );

            }

        }

        const { data, error, count } =
            await query

                .order("created_at", {
                    ascending: false
                })

                .order("report_id", {
                    ascending: false
                })

                .range(from, to);

        if (error) {

            throw error;

        }

        // Return photo indicator instead of
        // exposing storage paths in the list.

        const reports = (data || []).map(report => {

            const {
                photo_path,
                ...reportData
            } = report;

            return {

                ...reportData,

                has_photo: Boolean(photo_path)

            };

        });

        res.set("Cache-Control", "no-store");

        return res.status(200).json({

            success: true,

            statistics: {

                total: totalResult.count ?? 0,

                pending: pendingResult.count ?? 0,

                inProgress: progressResult.count ?? 0,

                resolved: resolvedResult.count ?? 0

            },

            reports,

            pagination: {

                page,

                limit,

                total: count ?? 0,

                totalPages:
                    Math.ceil((count ?? 0) / limit)

            }

        });

    } catch (error) {

        console.error(
            "My Reports error:",
            error.message
        );

        return res.status(500).json({

            success: false,

            message: "Unable to retrieve reports."

        });

    }

}
// ===================================
// VERIFY IMAGE SIGNATURE
// ===================================

function detectImageType(buffer) {

    if (buffer.length < 12) return null;

    // JPEG

    if (
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    ) {

        return {
            extension: "jpg",
            mime: "image/jpeg"
        };

    }

    // PNG

    const pngSignature =
        Buffer.from([
            137, 80, 78, 71,
            13, 10, 26, 10
        ]);

    if (
        buffer.subarray(0, 8)
            .equals(pngSignature)
    ) {

        return {
            extension: "png",
            mime: "image/png"
        };

    }

    // WebP

    if (
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP"
    ) {

        return {
            extension: "webp",
            mime: "image/webp"
        };

    }

    return null;

}

// ===================================
// ATTACH REPORT PHOTO
// ===================================

export async function attachPhoto(req, res) {

    let uploadedPath = null;

    try {

        const reportId = req.params.reportId;

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidPattern.test(reportId)) {

            return res.status(400).json({

                success: false,

                message: "Invalid report ID."

            });

        }

        const imageType =
            detectImageType(req.file.buffer);

        if (
            !imageType ||
            imageType.mime !== req.file.mimetype
        ) {

            return res.status(400).json({

                success: false,

                message: "Invalid image file."

            });

        }

        // Verify report ownership

        const { data: report, error: reportError } =
            await req.supabase

                .from("maintenance_reports")

                .select(`
                    report_id,
                    reported_by,
                    status,
                    photo_path,
                    reviewed_at
                `)

                .eq("report_id", reportId)

                .eq("reported_by", req.user.id)

                .maybeSingle();

        if (reportError) {

            throw reportError;

        }

        if (!report) {

            return res.status(404).json({

                success: false,

                message: "Report not found."

            });

        }

        if (
            report.status !== "Pending" ||
            report.reviewed_at ||
            report.photo_path
        ) {

            return res.status(409).json({

                success: false,

                message:
                    "This report cannot accept another photo."

            });

        }

        // Generate unique private storage path

        const filePath =
            `${req.user.id}/${reportId}/${randomUUID()}.${imageType.extension}`;

        // Upload using authenticated user permissions

        const { error: uploadError } =
            await req.supabase.storage

                .from("maintenance-photos")

                .upload(filePath, req.file.buffer, {

                    contentType: imageType.mime,

                    upsert: false

                });

        if (uploadError) {

            throw uploadError;

        }

        uploadedPath = filePath;

        // Link photo to report

        const { data, error: attachError } =
            await req.supabase.rpc(

                "attach_report_photo",

                {

                    p_report_id: reportId,

                    p_photo_path: filePath

                }

            );

        if (attachError || !data?.success) {

            throw new Error(
                attachError?.message ||
                data?.message ||
                "Unable to attach photo."
            );

        }

        uploadedPath = null;

        return res.status(200).json({

            success: true,

            message: "Photo attached successfully."

        });

    } catch (error) {

        console.error(
            "Photo attachment error:",
            error.message
        );

        // Clean up unlinked uploads

        if (uploadedPath) {

            const { data: linked, error: checkError } =
                await supabaseAdmin
                    .from("maintenance_reports")
                    .select("report_id")
                    .eq("photo_path", uploadedPath)
                    .maybeSingle();

            if (!checkError && !linked) {

                const { error: cleanupError } =
                    await supabaseAdmin.storage

                        .from("maintenance-photos")

                        .remove([uploadedPath]);

                if (cleanupError) {

                    console.error(
                        "Photo cleanup failed:",
                        cleanupError.message
                    );

                }

            }

        }

        return res.status(500).json({

            success: false,

            message: "Unable to attach the photo."

        });

    }

}

// ===================================
// GET INDIVIDUAL REPORT DETAILS
// ===================================

export async function getReportDetails(req, res) {

    try {

        const reportId = req.params.reportId;

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidPattern.test(reportId)) {

            return res.status(400).json({
                success: false,
                message: "Invalid report ID."
            });

        }

        const db = req.supabase;

        const canManageReports = [
            "Admin",
            "Maintenance Staff"
        ].includes(req.user.role);

        // ===================================
        // RETRIEVE REPORT
        // ===================================

        let query = db

            .from("maintenance_reports")

            .select(`
                report_id,
                report_number,
                reported_by,
                title,
                description,
                building,
                floor,
                room,
                location_details,
                photo_path,
                category_id,
                ai_category_id,
                ai_priority,
                ai_reason,
                ai_status,
                priority,
                status,
                assigned_to,
                reviewed_by,
                reviewed_at,
                resolution_notes,
                resolved_at,
                created_at,
                updated_at
            `)

            .eq("report_id", reportId);

        // Reporters may only view their own reports.

        if (!canManageReports) {

            query = query.eq(
                "reported_by",
                req.user.id
            );

        }

        const {
            data: report,
            error: reportError
        } = await query.maybeSingle();

        if (reportError) {

            throw reportError;

        }

        if (!report) {

            return res.status(404).json({
                success: false,
                message: "Report not found."
            });

        }

        // ===================================
        // RETRIEVE REPORT HISTORY
        // ===================================

        const {
            data: history,
            error: historyError
        } = await db

            .from("report_history")

            .select(`
                history_id,
                action,
                old_status,
                new_status,
                old_priority,
                new_priority,
                old_category_id,
                new_category_id,
                remarks,
                created_at
            `)

            .eq("report_id", reportId)

            .order("created_at", {
                ascending: false
            })

            .order("history_id", {
                ascending: false
            });

        if (historyError) {

            throw historyError;

        }

        // ===================================
        // RETRIEVE CATEGORY NAMES
        // ===================================

        const categoryIds = [

            report.category_id,

            report.ai_category_id,

            ...(history || []).flatMap(item => [
                item.old_category_id,
                item.new_category_id
            ])

        ].filter(id => id !== null && id !== undefined);

        const uniqueCategoryIds = [
            ...new Set(categoryIds)
        ];

        const categoryMap = new Map();

        if (uniqueCategoryIds.length > 0) {

            const {
                data: categories,
                error: categoryError
            } = await db

                .from("categories")

                .select("category_id, category_name")

                .in("category_id", uniqueCategoryIds);

            if (categoryError) {

                throw categoryError;

            }

            for (const category of categories || []) {

                categoryMap.set(
                    category.category_id,
                    category.category_name
                );

            }

        }

        // ===================================
        // SECURE PHOTO URL
        // ===================================

        let photoUrl = null;

        let photoUnavailable = false;

        if (report.photo_path) {

            const {
                data: signedPhoto,
                error: photoError
            } = await db.storage

                .from("maintenance-photos")

                .createSignedUrl(
                    report.photo_path,
                    300
                );

            if (photoError) {

                console.error(
                    "Photo URL error:",
                    photoError.message
                );

                photoUnavailable = true;

            } else {

                photoUrl = signedPhoto.signedUrl;

            }

        }

        // ===================================
        // FORMAT RESPONSE
        // ===================================

        const {
            photo_path,
            ...reportData
        } = report;

        
let intelligence = null;

        if (canManageReports) {
            try {
                intelligence =
                    await getMaintenanceIntelligence(
                        db, report
                    );
            } catch (error) {
                console.error(
                    "Maintenance intelligence unavailable."
                );

                intelligence = {
                    status: "Unavailable",
                    requires_human_verification: true,
                    duplicate_candidates: [],
                    similar_cases: []
                };
            }
        }

        const formattedHistory = (history || [])
            .map(item => ({

                ...item,

                old_category:
                    categoryMap.get(
                        item.old_category_id
                    ) || null,

                new_category:
                    categoryMap.get(
                        item.new_category_id
                    ) || null

            }));

        res.set("Cache-Control", "no-store");

        return res.status(200).json({

            success: true,

            report: {

                ...reportData,

                category_name:
                    categoryMap.get(
                        report.category_id
                    ) || null,

                ai_category_name:
                    categoryMap.get(
                        report.ai_category_id
                    ) || null,

                has_photo: Boolean(photo_path),

                photo_url: photoUrl,

                photo_unavailable: photoUnavailable

            },

            history: formattedHistory,

            ...(canManageReports ? { intelligence } : {}),

            permissions: {

                is_owner:
                    report.reported_by === req.user.id,

                can_manage:
                    canManageReports &&
                    (
                        req.user.role === "Admin" ||
                        report.reported_by !== req.user.id
                    )

            }

        });

    } catch (error) {

        console.error(
            "Report details error:",
            error.message
        );

        return res.status(500).json({

            success: false,

            message: "Unable to retrieve report details."

        });

    }

}

// ============================================
// ALL MAINTENANCE REPORTS
// ============================================


export async function getAllReports(req, res) {
    try {
        const db = req.supabase;

        const page = Math.min(
            100000,
            Math.max(1, parseInt(req.query.page, 10) || 1)
        );

        const limit = Math.min(
            50,
            Math.max(1, parseInt(req.query.limit, 10) || 10)
        );

        const status = String(req.query.status || "").trim();
        const priority = String(req.query.priority || "").trim();
        const category = String(req.query.category || "").trim();
        const search = String(req.query.search || "").trim().slice(0, 100);
        const sort = String(req.query.sort || "newest");

        const validStatuses = [
            "Pending",
            "In Progress",
            "Resolved"
        ];

        const validPriorities = [
            "Low",
            "Medium",
            "High",
            "Unassigned"
        ];

        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report status."
            });
        }

        if (priority && !validPriorities.includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Invalid priority."
            });
        }

        if (
            category &&
            (!/^\d+$/.test(category) ||
             !Number.isSafeInteger(Number(category)) ||
             Number(category) < 1)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid category."
            });
        }

        if (!["newest", "oldest"].includes(sort)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sorting option."
            });
        }

        // Overall report statistics
        const countQuery = () =>
            db.from("maintenance_reports")
                .select("report_id", {
                    count: "exact",
                    head: true
                });

        const [
            totalResult,
            pendingResult,
            progressResult,
            resolvedResult
        ] = await Promise.all([
            countQuery(),
            countQuery().eq("status", "Pending"),
            countQuery().eq("status", "In Progress"),
            countQuery().eq("status", "Resolved")
        ]);

        for (const result of [
            totalResult,
            pendingResult,
            progressResult,
            resolvedResult
        ]) {
            if (result.error) throw result.error;
        }

        // Retrieve report records
        let query = db
            .from("maintenance_reports")
            .select(`
                report_id,
                report_number,
                reported_by,
                title,
                building,
                floor,
                room,
                category_id,
                ai_category_id,
                priority,
                ai_priority,
                ai_status,
                status,
                photo_path,
                reviewed_at,
                created_at,
                updated_at
            `, { count: "exact" });

        // Status filter
        if (status) {
            query = query.eq("status", status);
        }

        // Official priority filter
        if (priority === "Unassigned") {
            query = query.is("priority", null);
        } else if (priority) {
            query = query.eq("priority", priority);
        }

        // Official category filter
        if (category) {
            query = query.eq("category_id", Number(category));
        }

        // Search filter
        const safeSearch = search
            .replace(/[(),."\\%_*]/g, " ")
            .trim();

        if (safeSearch) {
            query = query.or(
                `report_number.ilike.%${safeSearch}%,` +
                `title.ilike.%${safeSearch}%,` +
                `building.ilike.%${safeSearch}%`
            );
        }

        // Sorting and pagination
        const ascending = sort === "oldest";
        const from = (page - 1) * limit;
        const to = from + limit - 1;

        query = query
            .order("created_at", { ascending })
            .order("report_id", { ascending })
            .range(from, to);

        const {
            data: reports,
            error: reportsError,
            count
        } = await query;

        if (reportsError) throw reportsError;

        // Retrieve category names
        const categoryIds = [
            ...new Set(
                (reports || [])
                    .flatMap(report => [
                        report.category_id,
                        report.ai_category_id
                    ])
                    .filter(id => id !== null)
            )
        ];

        const categoryMap = new Map();

        if (categoryIds.length > 0) {
            const { data, error } = await db
                .from("categories")
                .select("category_id, category_name")
                .in("category_id", categoryIds);

            if (error) throw error;

            for (const item of data || []) {
                categoryMap.set(
                    item.category_id,
                    item.category_name
                );
            }
        }

        // Retrieve only necessary reporter information.
        // Report IDs originate from the authorized query above.
        const reporterIds = [
            ...new Set(
                (reports || []).map(report => report.reported_by)
            )
        ];

        const reporterMap = new Map();

        if (reporterIds.length > 0) {
            const { data, error } = await supabaseAdmin
                .from("profiles")
                .select("id, first_name, last_name")
                .in("id", reporterIds);

            if (error) throw error;

            for (const profile of data || []) {
                reporterMap.set(
                    profile.id,
                    `${profile.first_name} ${profile.last_name}`.trim()
                );
            }
        }

        // Format response without exposing storage paths
        const formattedReports = (reports || []).map(report => {
            const { photo_path, ...reportData } = report;

            return {
                ...reportData,
                reporter_name:
                    reporterMap.get(report.reported_by) ||
                    "Unknown Reporter",

                category_name:
                    categoryMap.get(report.category_id) || null,

                ai_category_name:
                    categoryMap.get(report.ai_category_id) || null,

                has_photo: Boolean(photo_path)
            };
        });

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,

            statistics: {
                total: totalResult.count || 0,
                pending: pendingResult.count || 0,
                inProgress: progressResult.count || 0,
                resolved: resolvedResult.count || 0
            },

            reports: formattedReports,

            pagination: {
                page,
                limit,
                total: count || 0,
                totalPages: Math.ceil((count || 0) / limit)
            }
        });

    } catch (error) {
        console.error("All reports error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve maintenance reports."
        });
    }
}


// ============================================
// ACTIVE MAINTENANCE CATEGORIES
// ============================================

export async function getReportCategories(req, res) {
    try {
        const { data, error } = await req.supabase
            .from("categories")
            .select("category_id, category_name, description")
            .eq("is_active", true)
            .order("category_name", { ascending: true });

        if (error) throw error;

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            categories: data || []
        });

    } catch (error) {
        console.error("Categories error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve categories."
        });
    }
}


// ============================================
// MANAGE MAINTENANCE REPORT
// ============================================

export async function manageReport(req, res) {
    try {
        const { reportId } = req.params;

        const {
            categoryId,
            priority,
            status,
            resolutionNotes
        } = req.body || {};

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidPattern.test(reportId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report ID."
            });
        }

        const validCategoryType =
            typeof categoryId === "number" ||
            (
                typeof categoryId === "string" &&
                /^\d+$/.test(categoryId)
            );

        const parsedCategory = Number(categoryId);

        if (
            !validCategoryType ||
            !Number.isSafeInteger(parsedCategory) ||
            parsedCategory < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid category."
            });
        }

        if (!["Low", "Medium", "High"].includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid priority."
            });
        }

        if (!["Pending", "In Progress", "Resolved"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid status."
            });
        }

        if (
            resolutionNotes !== undefined &&
            resolutionNotes !== null &&
            typeof resolutionNotes !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid resolution notes."
            });
        }

        const notes = typeof resolutionNotes === "string"
            ? resolutionNotes.trim()
            : "";

        if (notes.length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Resolution notes cannot exceed 5000 characters."
            });
        }

        if (status === "Resolved" && !notes) {
            return res.status(400).json({
                success: false,
                message: "Resolution notes are required."
            });
        }

        // Execute existing secure database function
        const { data, error } = await req.supabase.rpc(
            "manage_maintenance_report",
            {
                p_report_id: reportId,
                p_category_id: parsedCategory,
                p_priority: priority,
                p_status: status,
                p_resolution_notes:
                    status === "Resolved" ? notes : null
            }
        );

        if (error) {
            console.error("Manage report RPC error:", error.message);

            const knownErrors = {
                "Access denied": 403,
                "You cannot manage your own submitted report": 403,
                "Maintenance report not found": 404,
                "Invalid maintenance category": 400,
                "Priority is required": 400,
                "Status is required": 400,
                "Resolution notes are required": 400
            };

            const errorStatus = knownErrors[error.message] || 500;

            return res.status(errorStatus).json({
                success: false,
                message: errorStatus === 500
                    ? "Unable to update maintenance report."
                    : error.message
            });
        }

        if (!data?.success) {
            return res.status(400).json({
                success: false,
                message: "Report update failed."
            });
        }

        res.set("Cache-Control", "no-store");

        return res.status(200).json({
            success: true,
            message: "Maintenance report updated successfully.",
            report: data
        });

    } catch (error) {
        console.error("Manage report error:", error.message);

        return res.status(500).json({
            success: false,
            message: "An unexpected error occurred."
        });
    }
}

