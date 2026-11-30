import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY;

if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    !supabaseServiceRoleKey
) {
    throw new Error("Missing Supabase environment variables.");
}

const options = {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
    }
};

export const supabase = createClient(
    supabaseUrl,
    supabaseAnonKey,
    options
);

export const supabaseAdmin = createClient(
    supabaseUrl,
    supabaseServiceRoleKey,
    options
);

export function createUserClient(accessToken) {
    return createClient(
        supabaseUrl,
        supabaseAnonKey,
        {
            ...options,
            global: {
                headers: {
                    Authorization: `Bearer ${accessToken}`
                }
            }
        }
    );
}
export function createAuthClient() {

    return createClient(
        supabaseUrl,
        supabaseAnonKey,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
                detectSessionInUrl: false
            }
        }
    );

}