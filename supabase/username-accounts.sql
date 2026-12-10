create schema if not exists private;
grant usage on schema private to service_role;

create table private.username_accounts (
  username text primary key check (username ~ '^[a-z0-9_]{3,24}$'),
  account_id uuid not null unique references auth.users(id) on delete cascade,
  login_address text not null unique
);
alter table private.username_accounts enable row level security;
grant select on private.username_accounts to service_role;

create function private.register_username_account()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_app_meta_data ? 'pace_username' then
    insert into private.username_accounts(username, account_id, login_address)
    values (new.raw_app_meta_data->>'pace_username', new.id, new.email)
    on conflict (account_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.register_username_account() from public;
create trigger register_username_account
after insert or update of raw_app_meta_data on auth.users
for each row execute function private.register_username_account();

create function public.username_login_address(p_username text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('email', login_address, 'id', account_id)
    from private.username_accounts where username = p_username;
$$;
revoke all on function public.username_login_address(text) from public, anon, authenticated;
grant execute on function public.username_login_address(text) to service_role;

create table private.username_request_counts (
  action text not null,
  bucket bigint not null,
  requests int not null,
  primary key (action, bucket)
);
alter table private.username_request_counts enable row level security;
grant select, insert, update, delete on private.username_request_counts to service_role;

create function public.limit_username_request(p_action text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  current_bucket bigint := floor(extract(epoch from now()) / 900);
  request_limit integer := case p_action when 'create' then 20 when 'recover' then 40 when 'signin' then 300 end;
  accepted boolean;
begin
  if request_limit is null then return false; end if;
  delete from private.username_request_counts where bucket < current_bucket - 4;
  insert into private.username_request_counts as counter(action, bucket, requests)
    values (p_action, current_bucket, 1)
    on conflict (action, bucket) do update set requests = counter.requests + 1
      where counter.requests < request_limit
    returning true into accepted;
  return coalesce(accepted, false);
end;
$$;
revoke all on function public.limit_username_request(text) from public, anon, authenticated;
grant execute on function public.limit_username_request(text) to service_role;
