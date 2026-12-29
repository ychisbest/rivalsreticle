-- First-party zero-cookie telemetry table matching site-design-library/review.sql
CREATE TABLE IF NOT EXISTS site_review_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts_utc TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  event TEXT NOT NULL,
  is_bot INTEGER NOT NULL DEFAULT 0,
  is_test INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL DEFAULT 'desktop',
  path TEXT NOT NULL DEFAULT '/',
  meta_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_site_review_events_ts ON site_review_events (ts_utc);

-- Lazy-persisted daily rollup snapshots for completed UTC days (prevents D1 read quota blowup)
CREATE TABLE IF NOT EXISTS analytics_daily_snapshots (
  day_utc TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Read-only funnel view aligned with review.sql (excludes bots, tests, defaults)
CREATE VIEW IF NOT EXISTS v_review_funnel_daily AS
WITH clean AS (
  SELECT substr(ts_utc, 1, 10) AS day_utc, device, visitor_id, event
  FROM site_review_events
  WHERE is_bot = 0 AND is_test = 0 AND is_default = 0
    AND visitor_id IS NOT NULL AND visitor_id <> ''
),
people AS (
  SELECT day_utc, device, visitor_id,
    MAX(event = 'page_view') AS seen,
    MAX(event = 'primary_action') AS acted,
    MAX(event = 'first_result') AS result,
    MAX(event = 'task_complete') AS complete,
    MAX(event = 'repeat_action') AS repeated,
    MAX(event = 'validation_error') AS errors,
    MAX(event = 'recovery_success') AS recovered
  FROM clean
  GROUP BY day_utc, device, visitor_id
)
SELECT day_utc, device,
  COUNT(*) AS users,
  COALESCE(SUM(acted), 0) AS "primary",
  COALESCE(SUM(result), 0) AS result,
  COALESCE(SUM(complete), 0) AS complete,
  COALESCE(SUM(repeated), 0) AS repeat,
  COALESCE(SUM(errors), 0) AS errors,
  COALESCE(SUM(recovered), 0) AS recovered
FROM people
WHERE seen = 1
GROUP BY day_utc, device;
