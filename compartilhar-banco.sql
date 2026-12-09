-- KCRC: compartilhar a biblioteca de questões entre todos os usuários autenticados.
-- Execute este script uma única vez no Supabase > SQL Editor.
-- As questões existentes serão preservadas.

alter table public.kcrc_questions enable row level security;

drop policy if exists "kcrc_política" on public.kcrc_questions;
drop policy if exists "KCRC questions: read own" on public.kcrc_questions;

create policy "KCRC questions: read shared bank"
  on public.kcrc_questions
  for select
  to authenticated
  using (true);

drop policy if exists "kcrc_inserir_próprio" on public.kcrc_questions;
create policy "kcrc_inserir_próprio"
  on public.kcrc_questions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "kcrc_update_own" on public.kcrc_questions;
create policy "kcrc_update_own"
  on public.kcrc_questions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "kcrc_delete_own" on public.kcrc_questions;
create policy "kcrc_delete_own"
  on public.kcrc_questions
  for delete
  to authenticated
  using (auth.uid() = user_id);
