create table public.learning_progress (
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id text not null,
  step smallint not null,
  primary key (account_id, lesson_id),
  check (
    (lesson_id = 'facetime-practice' and step between 0 and 4)
    or (lesson_id in (
      'guide-photos', 'guide-wifi', 'guide-maps', 'guide-text',
      'guide-download', 'guide-qr', 'guide-scams', 'face-help'
    ) and step between 0 and 1)
  )
);
alter table public.learning_progress enable row level security;
revoke all on public.learning_progress from anon, authenticated;
grant select, insert, update on public.learning_progress to authenticated;
create policy "Read own learning progress" on public.learning_progress
  for select to authenticated using ((select auth.uid()) = account_id);
create policy "Start own learning progress" on public.learning_progress
  for insert to authenticated with check ((select auth.uid()) = account_id);
create policy "Update own learning progress" on public.learning_progress
  for update to authenticated
  using ((select auth.uid()) = account_id)
  with check ((select auth.uid()) = account_id);
