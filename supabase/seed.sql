-- Idempotent sample seed script for Skyward Sample Flying Academy (Demo)
-- Safe to run multiple times: uses ON CONFLICT DO NOTHING so existing records are never duplicated.
-- Note: The backend API also seeds all demo debriefs and study progress automatically on first boot if tables are empty.

insert into public.schools (id, name, is_demo)
values ('school-demo-1', 'Skyward Sample Flying Academy (Demo)', true)
on conflict (id) do nothing;

insert into public.instructors (id, school_id, name, designation, specialty, avatar_initials, base_aerodrome, is_demo)
values
  ('inst-1', 'school-demo-1', 'Capt. Vikram Malhotra', 'Senior Flight Instructor (Sample)', 'Cross-Country Navigation & Procedures', 'VM', 'Sample Training Aerodrome (VOSX)', true),
  ('inst-2', 'school-demo-1', 'Capt. Ananya Deshmukh', 'Flight Instructor (Sample)', 'Circuit Operations & Crosswind Handling', 'AD', 'Sample Training Aerodrome (VOSX)', true),
  ('inst-3', 'school-demo-1', 'Capt. Rajesh Kulkarni', 'Flight Instructor (Sample)', 'Upper-Air Manoeuvres & Emergency Flows', 'RK', 'Sample Training Aerodrome (VOSX)', true)
on conflict (id) do nothing;

insert into public.students (id, school_id, name, callsign_id, school_name, training_stage, preferred_language, assigned_instructor_id, total_logged_sorties, avatar_initials, bio, is_demo)
values
  ('stu-1', 'school-demo-1', 'Aarav Sharma', 'STD-104', 'Skyward Sample Flying Academy (Demo)', 'Cross-Country Navigation Phase', 'en-IN', 'inst-1', 38, 'AS', 'Student pilot practising dual cross-country navigation, VOR tracking, and circuit consolidation in single-engine trainers.', true),
  ('stu-2', 'school-demo-1', 'Priya Nair', 'STD-108', 'Skyward Sample Flying Academy (Demo)', 'Circuit Consolidation & Crosswind Phase', 'ta-IN', 'inst-2', 19, 'PN', 'Student pilot refining stabilized final approaches, downwind checks, and concise aerodrome R/T calls.', true),
  ('stu-3', 'school-demo-1', 'Karthik Reddy', 'STD-112', 'Skyward Sample Flying Academy (Demo)', 'Upper-Air Handling & Forced Landings', 'te-IN', 'inst-1', 26, 'KR', 'Student pilot building consistency in steep turns, stall recognition, HASELL checks, and simulated forced landings.', true)
on conflict (id) do nothing;
