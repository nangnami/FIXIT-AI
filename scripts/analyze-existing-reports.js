import { supabaseAdmin } from "../server/services/supabase.js";

import {
    processReportAnalysis
} from "../server/services/ai-analysis.js";

async function analyzeExistingReports() {

    console.log("==============================");
    console.log("FIXIT AI - EXISTING REPORT ANALYSIS");
    console.log("==============================");

    let reports = [];
    let offset = 0;
    const pageSize = 100;

    // Retrieve all eligible reports before updating them.

    while (true) {

        const { data, error } = await supabaseAdmin
            .from("maintenance_reports")
            .select(`
                report_id,
                report_number,
                title,
                ai_status
            `)
            .in("ai_status", ["Pending", "Failed"])
            .order("report_id", { ascending: true })
            .range(offset, offset + pageSize - 1);

        if (error) {
            throw error;
        }

        reports.push(...data);

        if (data.length < pageSize) {
            break;
        }

        offset += pageSize;

    }

    if (reports.length === 0) {

        console.log("No reports require analysis.");
        return;

    }

    console.log(`Reports found: ${reports.length}`);

    let completed = 0;
    let failed = 0;
    let skipped = 0;

    for (const report of reports) {

        console.log("------------------------------");
        console.log(`Report: ${report.report_number}`);
        console.log(`Title: ${report.title}`);

        try {

            const result =
                await processReportAnalysis(
                    report.report_id
                );

            if (result.skipped) {

                skipped++;
                console.log("SKIPPED: Already completed.");

            } else if (result.success) {

                completed++;
                console.log("PASS: Analysis completed.");
                console.log(`Category: ${result.category}`);
                console.log(`Priority: ${result.priority}`);

            } else {

                failed++;
                console.log("FAIL: Analysis unsuccessful.");

            }

        } catch (error) {

            failed++;
            console.error(error.message);

        }

    }

    console.log("==============================");
    console.log("ANALYSIS SUMMARY");
    console.log(`Total: ${reports.length}`);
    console.log(`Completed: ${completed}`);
    console.log(`Failed: ${failed}`);
    console.log(`Skipped: ${skipped}`);
    console.log("==============================");

    if (failed > 0) {
        process.exitCode = 1;
    }

}

analyzeExistingReports().catch(error => {

    console.error("Script error:", error.message);
    process.exitCode = 1;

});