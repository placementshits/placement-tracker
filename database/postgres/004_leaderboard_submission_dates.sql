CREATE INDEX placement_events_first_submission
  ON public.placement_application_events (account_id, application_id, occurred_at, event_id)
  WHERE status IN ('Applied', 'Assessment', 'Interview', 'Offer', 'Rejected');

CREATE VIEW public.placement_leaderboard_submissions AS
SELECT submitted.account_id, submitted.application_id, submitted.company,
       CASE WHEN first_submission.event_type <> 'existing'
         THEN (first_submission.occurred_at AT TIME ZONE 'Asia/Kolkata')::date
       END AS submitted_on
FROM public.placement_submitted_applications AS submitted
LEFT JOIN LATERAL (
  SELECT event_type, occurred_at
  FROM public.placement_application_events AS event
  WHERE event.account_id = submitted.account_id
    AND event.application_id = submitted.application_id
    AND event.status IN ('Applied', 'Assessment', 'Interview', 'Offer', 'Rejected')
  ORDER BY occurred_at, event_id
  LIMIT 1
) AS first_submission ON true;
