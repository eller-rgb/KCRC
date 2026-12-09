-- KCRC: tabela de progresso pessoal. Execute no SQL Editor do seu projeto Supabase.
create table if not exists public.kcrc_user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  progress jsonb not null default '{"total":0,"correct":0,"wrong":0,"bySubject":{},"attempts":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.kcrc_user_data enable row level security;

-- Cada usuário só pode consultar e alterar o próprio registro.
drop policy if exists "KCRC: read own progress" on public.kcrc_user_data;
create policy "KCRC: read own progress"
  on public.kcrc_user_data for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "KCRC: insert own progress" on public.kcrc_user_data;
create policy "KCRC: insert own progress"
  on public.kcrc_user_data for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "KCRC: update own progress" on public.kcrc_user_data;
create policy "KCRC: update own progress"
  on public.kcrc_user_data for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
