BEGIN;

CREATE TABLE public.auth_rate_limits (
    action text NOT NULL,
    identifier_hash text NOT NULL,
    request_count integer NOT NULL DEFAULT 1,
    window_started_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,

    PRIMARY KEY (action, identifier_hash),

    CONSTRAINT valid_rate_limit_action
        CHECK (action IN (
            'login',
            'register',
            'forgot_password',
            'change_password'
        )),

    CONSTRAINT valid_identifier_hash
        CHECK (identifier_hash ~ '^[a-f0-9]{64}$'),

    CONSTRAINT valid_request_count
        CHECK (request_count > 0)
);

CREATE INDEX auth_rate_limits_expires_at_idx
ON public.auth_rate_limits (expires_at);

ALTER TABLE public.auth_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.auth_rate_limits
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.auth_rate_limits
TO service_role;

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
    p_action text,
    p_identifier_hash text,
    p_max_requests integer,
    p_window_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_now timestamptz := clock_timestamp();
    v_count integer;
    v_expires_at timestamptz;
BEGIN

    IF p_action IS NULL
        OR p_action NOT IN (
            'login',
            'register',
            'forgot_password',
            'change_password'
        )
        OR p_identifier_hash IS NULL
        OR p_identifier_hash !~ '^[a-f0-9]{64}$'
        OR p_max_requests IS NULL
        OR p_max_requests NOT BETWEEN 1 AND 1000
        OR p_window_seconds IS NULL
        OR p_window_seconds NOT BETWEEN 1 AND 86400
    THEN
        RAISE EXCEPTION 'Invalid rate limit parameters'
            USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.auth_rate_limits AS rl (
        action,
        identifier_hash,
        request_count,
        window_started_at,
        expires_at
    )
    VALUES (
        p_action,
        p_identifier_hash,
        1,
        v_now,
        v_now + make_interval(secs => p_window_seconds)
    )

    ON CONFLICT (action, identifier_hash)
    DO UPDATE SET
        request_count = CASE
            WHEN rl.expires_at <= v_now THEN 1
            ELSE LEAST(rl.request_count, 1000) + 1
        END,

        window_started_at = CASE
            WHEN rl.expires_at <= v_now THEN v_now
            ELSE rl.window_started_at
        END,

        expires_at = CASE
            WHEN rl.expires_at <= v_now
            THEN v_now + make_interval(
                secs => p_window_seconds
            )
            ELSE rl.expires_at
        END

    RETURNING request_count, expires_at
    INTO v_count, v_expires_at;

    RETURN jsonb_build_object(
        'allowed', v_count <= p_max_requests,
        'remaining', GREATEST(
            p_max_requests - v_count, 0
        ),
        'retry_after', GREATEST(
            CEIL(EXTRACT(
                EPOCH FROM (v_expires_at - clock_timestamp())
            ))::integer,
            0
        )
    );

END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(
    text, text, integer, integer
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.consume_rate_limit(
    text, text, integer, integer
)
TO service_role;

CREATE OR REPLACE FUNCTION public.cleanup_rate_limits()
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_deleted integer;
BEGIN

    DELETE FROM public.auth_rate_limits
    WHERE expires_at <= clock_timestamp();

    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    RETURN v_deleted;

END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_rate_limits()
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.cleanup_rate_limits()
TO service_role;

COMMIT;