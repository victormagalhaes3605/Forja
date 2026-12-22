-- FORJA · Treino & Nutrição — schema Supabase (PostgreSQL) multi-usuário
-- Aplique no SQL Editor do seu projeto Supabase.
--
-- Autenticação: Supabase Auth (e-mail/senha e Google).
-- Cada linha pertence ao usuário autenticado (user_id = auth.uid()) e as
-- políticas de RLS garantem que cada conta só enxerga e altera os próprios dados.
--
-- Se você já aplicou a versão anterior deste schema (single-user, sem user_id),
-- remova as tabelas antigas antes de rodar este arquivo:
--   drop table if exists public.exercise_sets, public.food_entries, public.daily_checkins,
--     public.workout_sessions, public.nutrition_profiles cascade;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  muscle_group text not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint workout_sessions_user_date_group_key unique (user_id, date, muscle_group)
);

create index if not exists workout_sessions_user_date_idx
  on public.workout_sessions (user_id, date);

create table if not exists public.exercise_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise text not null,
  weight numeric(8, 2) not null check (weight >= 0),
  reps integer not null check (reps > 0),
  sets integer not null check (sets > 0),
  rpe numeric(3, 1) check (rpe is null or (rpe >= 0 and rpe <= 10)),
  created_at timestamptz not null default now()
);

create index if not exists exercise_sets_user_session_idx
  on public.exercise_sets (user_id, session_id);
create index if not exists exercise_sets_exercise_idx
  on public.exercise_sets (exercise);

create table if not exists public.nutrition_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  sex text not null default 'male' check (sex in ('male', 'female')),
  age integer not null default 29 check (age > 0 and age < 130),
  height_cm numeric(5, 1) not null default 178 check (height_cm > 0),
  weight_kg numeric(5, 1) not null default 78.8 check (weight_kg > 0),
  activity_level text not null default 'moderate'
    check (activity_level in ('sedentary', 'light', 'moderate', 'high', 'athlete')),
  goal text not null default 'recomposition'
    check (goal in ('cutting', 'recomposition', 'maintenance', 'hypertrophy')),
  custom_min_calories numeric(6, 1) check (custom_min_calories is null or custom_min_calories > 0),
  protein_per_kg numeric(3, 1) check (protein_per_kg is null or protein_per_kg > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  name text not null,
  meal text not null default 'Refeição',
  time text not null default '',
  quantity text not null default '',
  calories numeric(8, 1) not null default 0 check (calories >= 0),
  protein numeric(7, 1) not null default 0 check (protein >= 0),
  carbs numeric(7, 1) not null default 0 check (carbs >= 0),
  fat numeric(7, 1) not null default 0 check (fat >= 0),
  created_at timestamptz not null default now()
);

create index if not exists food_entries_user_date_idx
  on public.food_entries (user_id, date);

create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  date date not null,
  weight_kg numeric(5, 1) check (weight_kg is null or weight_kg > 0),
  sleep_hours numeric(4, 1) check (sleep_hours is null or (sleep_hours >= 0 and sleep_hours <= 24)),
  steps integer check (steps is null or steps >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint daily_checkins_user_date_key unique (user_id, date)
);

create index if not exists daily_checkins_user_date_idx
  on public.daily_checkins (user_id, date);

-- ---------------------------------------------------------------------------
-- Row Level Security (cada usuário só acessa os próprios dados)
-- ---------------------------------------------------------------------------

alter table public.workout_sessions enable row level security;
alter table public.exercise_sets enable row level security;
alter table public.nutrition_profiles enable row level security;
alter table public.food_entries enable row level security;
alter table public.daily_checkins enable row level security;

-- Remove políticas antigas (single-user) e garante as novas.
drop policy if exists "forja_all_workout_sessions" on public.workout_sessions;
drop policy if exists "forja_all_exercise_sets" on public.exercise_sets;
drop policy if exists "forja_all_nutrition_profiles" on public.nutrition_profiles;
drop policy if exists "forja_all_food_entries" on public.food_entries;
drop policy if exists "forja_all_daily_checkins" on public.daily_checkins;

drop policy if exists "forja_own_workout_sessions" on public.workout_sessions;
create policy "forja_own_workout_sessions"
  on public.workout_sessions for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "forja_own_exercise_sets" on public.exercise_sets;
create policy "forja_own_exercise_sets"
  on public.exercise_sets for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "forja_own_nutrition_profiles" on public.nutrition_profiles;
create policy "forja_own_nutrition_profiles"
  on public.nutrition_profiles for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "forja_own_food_entries" on public.food_entries;
create policy "forja_own_food_entries"
  on public.food_entries for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "forja_own_daily_checkins" on public.daily_checkins;
create policy "forja_own_daily_checkins"
  on public.daily_checkins for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Privilégios: somente usuários autenticados; anon não acessa dados diretamente.
revoke all on public.workout_sessions from anon;
revoke all on public.exercise_sets from anon;
revoke all on public.nutrition_profiles from anon;
revoke all on public.food_entries from anon;
revoke all on public.daily_checkins from anon;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
grant select, insert, update, delete on public.exercise_sets to authenticated;
grant select, insert, update, delete on public.nutrition_profiles to authenticated;
grant select, insert, update, delete on public.food_entries to authenticated;
grant select, insert, update, delete on public.daily_checkins to authenticated;
