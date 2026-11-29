-- Flight Debrief AI — Supabase Postgres Schema (Demo Prototype)
-- Run this in Supabase SQL Editor. All demo tables lock down direct anonymous browser access via RLS;
-- server-side Vercel/Node API routes read and write using SUPABASE_SERVICE_ROLE_KEY exclusively on the server.

create table if not exists public.schools (
  id text primary key,
  name text not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.instructors (
  id text primary key,
  school_id text not null default 'school-demo-1' references public.schools(id) on delete cascade,
  name text not null,
  designation text not null,
  specialty text not null,
  avatar_initials text not null,
  base_aerodrome text not null,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.students (
  id text primary key,
  school_id text not null default 'school-demo-1' references public.schools(id) on delete cascade,
  name text not null,
  callsign_id text not null,
  school_name text not null,
  training_stage text not null,
  preferred_language text not null default 'en-IN',
  assigned_instructor_id text not null references public.instructors(id),
  total_logged_sorties integer not null default 0,
  avatar_initials text not null,
  bio text not null default '',
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.debriefs (
  id text primary key,
  student_id text not null references public.students(id) on delete cascade,
  instructor_id text not null references public.instructors(id),
  flight_date text not null,
  aircraft_type text not null default '',
  exercise text not null,
  language text not null default 'en-IN',
  status text not null check (status in ('DRAFT', 'PENDING_REVIEW', 'RETURNED_FOR_CHANGES', 'APPROVED')),
  main_category text not null,
  categories_mentioned jsonb not null default '[]'::jsonb,
  transcript jsonb not null default '[]'::jsonb,
  report jsonb not null,
  instructor_review jsonb,
  review_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  is_demo boolean not null default true
);

create index if not exists idx_debriefs_student_id on public.debriefs(student_id);
create index if not exists idx_debriefs_instructor_id on public.debriefs(instructor_id);
create index if not exists idx_debriefs_status on public.debriefs(status);

create table if not exists public.study_progress (
  student_id text primary key references public.students(id) on delete cascade,
  reviewed_topic_ids jsonb not null default '[]'::jsonb,
  saved_topic_ids jsonb not null default '[]'::jsonb,
  checklist jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_recommendations (
  student_id text primary key references public.students(id) on delete cascade,
  fingerprint text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security on every table (no public/anon direct browser policies; access mediated via server API)
alter table public.schools enable row level security;
alter table public.instructors enable row level security;
alter table public.students enable row level security;
alter table public.debriefs enable row level security;
alter table public.study_progress enable row level security;
alter table public.ai_recommendations enable row level security;
