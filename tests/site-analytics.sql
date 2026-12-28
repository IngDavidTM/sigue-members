-- Run only in a disposable database after all migrations:
--   psql -v ON_ERROR_STOP=1 -f tests/site-analytics.sql
-- Verifies admin-only read access and service-role-only page-view recording with dedup.
-- Rolls back at the end.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'admin@test.invalid'),
  ('11111111-1111-4111-8111-111111111111', 'member@test.invalid');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Anon cannot read or call record_page_view.
set local role anon;
do $$
begin
  begin
    perform 1 from public.site_page_views;
    raise exception 'Anon must not read site_page_views';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.record_page_view('/es', 'es', null, null, null, null, 'desktop', 'CO', repeat('a', 64), false);
    raise exception 'Anon must not invoke record_page_view';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- service_role records a view; immediate duplicate within 10s is suppressed.
set local role service_role;
do $$
declare
  v_first boolean;
  v_dup boolean;
begin
  v_first := public.record_page_view('/es/miembros-sigue', 'es', 'google.com', 'newsletter', 'email', 'q4', 'mobile', 'CO', repeat('b', 64), false);
  v_dup := public.record_page_view('/es/miembros-sigue', 'es', 'google.com', 'newsletter', 'email', 'q4', 'mobile', 'CO', repeat('b', 64), false);
  if not v_first then raise exception 'First page view should be recorded'; end if;
  if v_dup then raise exception 'Immediate duplicate within 10s must be suppressed'; end if;
end $$;
reset role;

-- Regular member sees 0 rows and cannot call record_page_view.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
begin
  if (select count(*) from public.site_page_views) <> 0 then
    raise exception 'Regular authenticated user must not read site_page_views';
  end if;
  begin
    perform public.record_page_view('/es', 'es', null, null, null, null, 'desktop', 'CO', repeat('c', 64), false);
    raise exception 'Regular authenticated user must not call record_page_view';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Admin reads the recorded row.
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
do $$
begin
  if (select count(*) from public.site_page_views where path = '/es/miembros-sigue' and country = 'CO') <> 1 then
    raise exception 'Admin must read recorded site_page_views';
  end if;
end $$;
reset role;

rollback;
