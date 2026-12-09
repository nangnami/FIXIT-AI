BEGIN;

CREATE OR REPLACE FUNCTION public.update_my_profile(
    p_first_name text,
    p_last_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id uuid;
    v_first_name text;
    v_last_name text;
    v_profile public.profiles%ROWTYPE;
BEGIN
    v_user_id := auth.uid();

    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required'
            USING ERRCODE = '42501';
    END IF;

    v_first_name := btrim(p_first_name);
    v_last_name := btrim(p_last_name);

    IF v_first_name IS NULL
       OR char_length(v_first_name) NOT BETWEEN 1 AND 100
       OR v_first_name ~ '[[:cntrl:]]'
       OR v_first_name !~ '[^[:space:]]'
    THEN
        RAISE EXCEPTION
            'First name must contain 1 to 100 valid characters'
            USING ERRCODE = '22023';
    END IF;

    IF v_last_name IS NULL
       OR char_length(v_last_name) NOT BETWEEN 1 AND 100
       OR v_last_name ~ '[[:cntrl:]]'
       OR v_last_name !~ '[^[:space:]]'
    THEN
        RAISE EXCEPTION
            'Last name must contain 1 to 100 valid characters'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.profiles
    SET
        first_name = v_first_name,
        last_name = v_last_name
    WHERE id = v_user_id
      AND is_active = true
    RETURNING * INTO v_profile;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Profile not found or account is inactive'
            USING ERRCODE = '42501';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Profile updated successfully',
        'profile', jsonb_build_object(
            'id', v_profile.id,
            'first_name', v_profile.first_name,
            'last_name', v_profile.last_name,
            'email', v_profile.email,
            'role', v_profile.role,
            'is_active', v_profile.is_active,
            'created_at', v_profile.created_at,
            'updated_at', v_profile.updated_at
        )
    );
END;
$$;

REVOKE ALL
ON FUNCTION public.update_my_profile(text, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE
ON FUNCTION public.update_my_profile(text, text)
TO authenticated;

COMMIT;