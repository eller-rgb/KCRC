-- KCRC: banco pessoal de questões.
-- Execute este arquivo no SQL Editor do Supabase depois de já ter criado a tabela de progresso.

create table if not exists public.kcrc_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  question_text text not null,
  options jsonb not null,
  correct_answer text not null check (correct_answer in ('A','B','C','D','E')),
  explanation text not null default '',
  source_name text not null default '',
  exam_year integer,
  source_type text not null default 'manual' check (source_type in ('manual','pdf')),
  created_at timestamptz not null default now()
);

create index if not exists kcrc_questions_user_subject_idx
  on public.kcrc_questions (user_id, subject);

alter table public.kcrc_questions enable row level security;

drop policy if exists "KCRC questions: read own" on public.kcrc_questions;
create policy "KCRC questions: read own"
  on public.kcrc_questions for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "KCRC questions: insert own" on public.kcrc_questions;
create policy "KCRC questions: insert own"
  on public.kcrc_questions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "KCRC questions: update own" on public.kcrc_questions;
create policy "KCRC questions: update own"
  on public.kcrc_questions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "KCRC questions: delete own" on public.kcrc_questions;
create policy "KCRC questions: delete own"
  on public.kcrc_questions for delete
  to authenticated
  using (auth.uid() = user_id);
