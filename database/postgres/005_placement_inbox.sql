ALTER TABLE public.placement_students ADD COLUMN inbox_next_scan_at timestamptz;

-- Give existing students one connection check, including those who connected before background sync.
UPDATE public.placement_students SET inbox_next_scan_at = now();

CREATE INDEX placement_students_inbox_due ON public.placement_students (inbox_next_scan_at, account_id)
  WHERE inbox_next_scan_at IS NOT NULL;

CREATE TABLE public.placement_inbox_notices (
  account_id text NOT NULL REFERENCES public.placement_students (account_id) ON DELETE CASCADE,
  notice_id text NOT NULL,
  review jsonb CHECK (jsonb_typeof(review) = 'object'),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, notice_id),
  CHECK (notice_id ~ '^mail:[0-9a-f]{64}$')
);

CREATE INDEX placement_inbox_reviews ON public.placement_inbox_notices (account_id, received_at DESC)
  WHERE review IS NOT NULL;

-- A handled email keeps its ID even if the student later deletes the application.
INSERT INTO public.placement_inbox_notices (account_id, notice_id)
SELECT account_id, application_id
FROM public.placement_applications
WHERE application_id ~ '^mail:[0-9a-f]{64}$';
