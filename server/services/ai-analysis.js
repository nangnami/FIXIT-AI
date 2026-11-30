import { supabaseAdmin } from "./supabase.js";

import {
    analyzeMaintenanceReport
} from "./mock-ai.js";

// ===================================
// AUTOMATIC REPORT ANALYSIS
// ===================================

export async function processReportAnalysis(reportId) {

    try {

        const mode = process.env.AI_MODE || "mock";

        if (mode !== "mock") {

            throw new Error(
                "Unsupported AI classification mode."
            );

        }

        // Retrieve saved maintenance report

        const {
            data: report,
            error: reportError
        } = await supabaseAdmin

            .from("maintenance_reports")

            .select(`
                report_id,
                title,
                description,
                ai_status
            `)

            .eq("report_id", reportId)

            .single();

        if (reportError) {

            throw reportError;

        }

        // Prevent duplicate completed analysis

        if (report.ai_status === "Completed") {

            return {
                success: true,
                ai_status: "Completed",
                skipped: true
            };

        }

        // Generate mock recommendations

        const result =
            analyzeMaintenanceReport(report);

        // Validate classification output

        const allowedCategories = [

            "Electrical",
            "Plumbing",
            "Furniture",
            "Structural",
            "Others"

        ];

        const allowedPriorities = [

            "Low",
            "Medium",
            "High"

        ];

        if (
            !allowedCategories.includes(result.category) ||
            !allowedPriorities.includes(result.priority) ||
            typeof result.reason !== "string" ||
            !result.reason.trim() ||
            result.reason.length > 2000
        ) {

            throw new Error(
                "Invalid classification result."
            );

        }

        // Save recommendations using existing RPC

        const {
            data,
            error
        } = await supabaseAdmin.rpc(

            "save_ai_analysis",

            {
                p_report_id: reportId,

                p_category_name: result.category,

                p_priority: result.priority,

                p_reason: result.reason
            }

        );

        if (error) {

            throw error;

        }

        if (!data?.success) {

            throw new Error(
                data?.message ||
                "Unable to save recommendations."
            );

        }

        console.log(
            `[MOCK AI] Analysis completed: ${reportId}`
        );

        console.log(
            `Category: ${result.category}`
        );

        console.log(
            `Priority: ${result.priority}`
        );

        return {

            success: true,

            ai_status: "Completed",

            category: result.category,

            priority: result.priority,

            provider: "mock"

        };

    } catch (error) {

        console.error(
            "[MOCK AI] Analysis error:",
            error.message
        );

        // Mark analysis as failed without deleting report

        try {

            const {
                error: failureError
            } = await supabaseAdmin.rpc(

                "mark_ai_analysis_failed",

                {
                    p_report_id: reportId
                }

            );

            if (failureError) {

                console.error(
                    "Unable to mark analysis as failed:",
                    failureError.message
                );

            }

        } catch (failureError) {

            console.error(
                "AI failure update error:",
                failureError.message
            );

        }

        // Retrieve actual stored status

        try {

            const {
                data: currentReport,
                error: statusError
            } = await supabaseAdmin

                .from("maintenance_reports")

                .select("ai_status")

                .eq("report_id", reportId)

                .single();

            return {

                success: false,

                ai_status: statusError
                    ? "Pending"
                    : currentReport.ai_status

            };

        } catch {

            return {

                success: false,

                ai_status: "Pending"

            };

        }

    }

}