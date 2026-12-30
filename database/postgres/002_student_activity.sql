CREATE TABLE public.placement_students (
  account_id text PRIMARY KEY,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.placement_students (account_id)
SELECT account_id FROM public.placement_workspaces;

ALTER TABLE public.placement_workspaces
  ADD CONSTRAINT placement_workspaces_student_fk
  FOREIGN KEY (account_id) REFERENCES public.placement_students (account_id);

CREATE TABLE public.placement_application_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  account_id text NOT NULL,
  application_id text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('existing', 'created', 'status_changed')),
  previous_status text,
  status text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (account_id, application_id)
    REFERENCES public.placement_applications (account_id, application_id) ON DELETE CASCADE
);

CREATE INDEX placement_events_student_recent
  ON public.placement_application_events (account_id, occurred_at DESC, event_id DESC);

INSERT INTO public.placement_application_events (account_id, application_id, event_type, status, occurred_at)
SELECT account_id, application_id, 'existing', status, updated_at
FROM public.placement_applications;

CREATE FUNCTION public.placement_record_application_event() RETURNS trigger
LANGUAGE plpgsql SET search_path TO pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.placement_application_events (account_id, application_id, event_type, status)
    VALUES (NEW.account_id, NEW.application_id, 'created', NEW.status);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.placement_application_events (account_id, application_id, event_type, previous_status, status)
    VALUES (NEW.account_id, NEW.application_id, 'status_changed', OLD.status, NEW.status);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER placement_log_application_event
AFTER INSERT OR UPDATE ON public.placement_applications
FOR EACH ROW EXECUTE FUNCTION public.placement_record_application_event();

CREATE VIEW public.placement_interview_rounds AS
SELECT a.account_id, a.application_id, a.company, a.role, round_values.ordinal AS round_number,
       round_values.round ->> 'name' AS name,
       NULLIF(round_values.round ->> 'date', '')::date AS scheduled_on,
       round_values.round ->> 'outcome' AS outcome
FROM public.placement_applications AS a
CROSS JOIN LATERAL jsonb_array_elements(a.application -> 'rounds')
  WITH ORDINALITY AS round_values(round, ordinal);

CREATE VIEW public.placement_interview_prep AS
SELECT account_id, application_id, company,
       NULLIF(application -> 'prep', 'null'::jsonb) AS checklist,
       NULLIF(application -> 'research', 'null'::jsonb) AS ai_plan
FROM public.placement_applications
WHERE NULLIF(application -> 'prep', 'null'::jsonb) IS NOT NULL
   OR NULLIF(application -> 'research', 'null'::jsonb) IS NOT NULL;
