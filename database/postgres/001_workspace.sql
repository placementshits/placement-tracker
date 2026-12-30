CREATE TABLE IF NOT EXISTS public.placement_workspaces (
  account_id text PRIMARY KEY,
  revision integer NOT NULL CHECK (revision > 0),
  profile jsonb NOT NULL CHECK (jsonb_typeof(profile) = 'object')
);

CREATE TABLE IF NOT EXISTS public.placement_applications (
  account_id text NOT NULL REFERENCES public.placement_workspaces (account_id) ON DELETE CASCADE,
  application_id text NOT NULL,
  position integer NOT NULL CHECK (position > 0),
  application jsonb NOT NULL CHECK (jsonb_typeof(application) = 'object'),
  company text GENERATED ALWAYS AS (application ->> 'company') STORED NOT NULL,
  role text GENERATED ALWAYS AS (application ->> 'role') STORED NOT NULL,
  status text GENERATED ALWAYS AS (application ->> 'status') STORED,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, application_id),
  CHECK (application ->> 'id' IS NOT DISTINCT FROM application_id)
);
