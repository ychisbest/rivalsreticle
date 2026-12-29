-- Bind the UTC start/end of the observation window. Map the site's event schema
-- to this interface. Never substitute a page, session or impression for a person.
WITH clean AS (
 SELECT visitor_id, event FROM site_review_events
 WHERE ts_utc >= :start AND ts_utc < :end AND is_bot=0 AND is_test=0
   AND is_default=0 AND visitor_id IS NOT NULL AND visitor_id <> ''
), people AS (
 SELECT visitor_id,
   MAX(event='page_view') AS seen,
   MAX(event='primary_action') AS acted, MAX(event='first_result') AS result,
   MAX(event='task_complete') AS complete, MAX(event='repeat_action') AS repeated,
   MAX(event='validation_error') AS errors, MAX(event='recovery_success') AS recovered
 FROM clean GROUP BY visitor_id
)
SELECT COUNT(*) AS users, COALESCE(SUM(acted),0) AS "primary", COALESCE(SUM(result),0) AS result,
       COALESCE(SUM(complete),0) AS complete, COALESCE(SUM(repeated),0) AS repeat, COALESCE(SUM(errors),0) AS errors,
       COALESCE(SUM(recovered),0) AS recovered
FROM people WHERE seen=1;
