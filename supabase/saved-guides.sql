begin;

create table public.saved_guides (
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  guide_id text not null check (guide_id in (
    'guide-photos', 'guide-wifi', 'guide-maps', 'guide-text',
    'guide-download', 'guide-qr', 'guide-scams', 'face-help'
  )),
  primary key (account_id, guide_id)
);

alter table public.saved_guides enable row level security;
revoke all on public.saved_guides from anon, authenticated;
grant select, insert, delete on public.saved_guides to authenticated;

create policy "Read own saved guides" on public.saved_guides
  for select to authenticated using ((select auth.uid()) = account_id);
create policy "Save guides to own account" on public.saved_guides
  for insert to authenticated with check ((select auth.uid()) = account_id);
create policy "Remove own saved guides" on public.saved_guides
  for delete to authenticated using ((select auth.uid()) = account_id);

commit;
