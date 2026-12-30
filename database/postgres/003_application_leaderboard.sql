ALTER TABLE public.placement_students
  ADD COLUMN leaderboard_id uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  ADD COLUMN leaderboard_name text NOT NULL DEFAULT 'Student',
  ADD COLUMN leaderboard_name_checked_at timestamptz;

CREATE INDEX placement_applications_submission_status
  ON public.placement_applications (status, account_id);

CREATE VIEW public.placement_submitted_applications AS
SELECT account_id, application_id, company
FROM public.placement_applications
WHERE status IN ('Applied', 'Assessment', 'Interview', 'Offer', 'Rejected');

CREATE VIEW public.placement_application_leaderboard AS
WITH counts AS (
  SELECT student.leaderboard_id AS id, student.leaderboard_name AS name, count(*)::integer AS applied
  FROM public.placement_students AS student
  JOIN public.placement_submitted_applications AS submitted USING (account_id)
  GROUP BY student.leaderboard_id, student.leaderboard_name
)
SELECT id, name, applied, rank() OVER (ORDER BY applied DESC)::integer AS rank
FROM counts;
