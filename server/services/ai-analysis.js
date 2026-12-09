import { validateAIResult } from "./ai-contract.js";
import { analyzeWithOllama } from "./ollama-ai.js";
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

        if (!["mock", "ollama", "hybrid"].includes(mode)) {
            throw new Error("Unsupported AI classification mode.");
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

        // Generate AI recommendations

        let result;

        if (mode === "mock") {

            result = analyzeMaintenanceReport(report);

        } else {

            try {

                result = await analyzeWithOllama(report);

            } catch (aiError) {

                if (mode !== "hybrid") {
                    throw aiError;
                }

                console.warn(
                    "[AI] Ollama unavailable. Using rule-based fallback."
                );

                result = analyzeMaintenanceReport(report);

            }

        }

         // Validate classification output

        result = validateAIResult(result);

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
            `[AI - ${result.provider}] Analysis completed: ${reportId}`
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

            provider: result.provider

        };

    } catch (error) {

        console.error(
            "[AI] Analysis error:",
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