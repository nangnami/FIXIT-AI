CREATE OR REPLACE FUNCTION public.manage_maintenance_report(
    p_report_id uuid,
    p_category_id bigint,
    p_priority public.report_priority,
    p_status public.report_status,
    p_resolution_notes text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_report public.maintenance_reports%ROWTYPE;
BEGIN
    -- Verify role and account access
    IF NOT COALESCE(public.can_manage_reports(), FALSE) THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    -- Validate and lock report
    SELECT *
    INTO v_report
    FROM public.maintenance_reports
    WHERE report_id = p_report_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Maintenance report not found';
    END IF;

    -- Prevent Maintenance Staff from managing own reports
    IF public.get_user_role() = 'Maintenance Staff'
       AND v_report.reported_by = auth.uid()
    THEN
        RAISE EXCEPTION 'You cannot manage your own submitted report'
            USING ERRCODE = '42501';
    END IF;

    -- Validate category
    IF NOT EXISTS (
        SELECT 1
        FROM public.categories
        WHERE category_id = p_category_id
        AND is_active = TRUE
    ) THEN
        RAISE EXCEPTION 'Invalid maintenance category';
    END IF;

    -- Validate priority
    IF p_priority IS NULL THEN
        RAISE EXCEPTION 'Priority is required';
    END IF;

    -- Validate status
    IF p_status IS NULL THEN
        RAISE EXCEPTION 'Status is required';
    END IF;

    -- Require resolution notes
    IF p_status = 'Resolved'
       AND (
           p_resolution_notes IS NULL
           OR TRIM(p_resolution_notes) = ''
       ) THEN
        RAISE EXCEPTION 'Resolution notes are required';
    END IF;

    -- Update maintenance report
    UPDATE public.maintenance_reports
    SET
        category_id = p_category_id,
        priority = p_priority,
        status = p_status,

        reviewed_by = COALESCE(
            reviewed_by,
            auth.uid()
        ),

        reviewed_at = COALESCE(
            reviewed_at,
            NOW()
        ),

        resolution_notes = CASE
            WHEN p_status = 'Resolved'
            THEN TRIM(p_resolution_notes)
            ELSE NULL
        END

    WHERE report_id = p_report_id
    RETURNING * INTO v_report;

    RETURN jsonb_build_object(
        'success', TRUE,
        'message', 'Maintenance report updated successfully',
        'report_id', v_report.report_id,
        'report_number', v_report.report_number,
        'priority', v_report.priority,
        'status', v_report.status,
        'resolved_at', v_report.resolved_at
    );
END;
$function$;
