CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
    'cleanup-auth-rate-limits',
    '0 * * * *',
    'SELECT public.cleanup_rate_limits();'
);