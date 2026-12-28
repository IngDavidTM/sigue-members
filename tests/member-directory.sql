-- Run only in a disposable database after all migrations:
--   psql -v ON_ERROR_STOP=1 -f tests/member-directory.sql
-- Verifies opt-in member directory visibility, contact privacy and RLS isolation.
-- Rolls back at the end.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'admin@test.invalid'),
  ('11111111-1111-4111-8111-111111111111', 'org1@test.invalid'),
  ('22222222-2222-4222-8222-222222222222', 'org2@test.invalid'),
  ('33333333-3333-4333-8333-333333333333', 'viewer@test.invalid');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

create temporary table ctx (org1 uuid, org2 uuid) on commit drop;
grant all on ctx to authenticated;
insert into ctx values (null, null);

-- Anonymous visitors cannot query the member directory.
set local role anon;
do $$
begin
  begin
    perform * from public.list_member_directory();
    raise exception 'Anon must not call list_member_directory';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Org 1 creates, opts in (without contact), submits.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  v_org uuid;
begin
  v_org := public.create_organization('Red Horizonte');
  update ctx set org1 = v_org;
  update public.organizations set
    entity_type = 'ngo', country = 'Ecuador', city = 'Quito',
    mission = 'Acompañamiento comunitario', causes = array['children'],
    contact_name = 'Belinda', contact_email = 'belinda@test.invalid',
    annual_budget_range = '10k_50k',
    directory_visible = true,
    directory_axis = 'servir',
    directory_summary = 'Acompañamiento comunitario y voluntariado.',
    directory_collaboration = 'Intercambiar experiencias de medición.',
    directory_show_contact = false
  where id = v_org;
  perform public.submit_organization(v_org);

  -- Still not approved: must not appear in directory.
  if exists (select 1 from public.list_member_directory() where id = v_org) then
    raise exception 'Unapproved org must not appear in directory';
  end if;
end $$;

-- Org 2 creates, stays private, submits.
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$
declare
  v_org uuid;
begin
  v_org := public.create_organization('Fundación Privada');
  update ctx set org2 = v_org;
  update public.organizations set
    entity_type = 'foundation', country = 'Colombia',
    mission = 'Trabajo reservado', causes = array['education'],
    contact_name = 'Carlos', contact_email = 'carlos@test.invalid',
    annual_budget_range = '50k_250k',
    directory_visible = false
  where id = v_org;
  perform public.submit_organization(v_org);
end $$;

-- Admin approves both organizations.
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
do $$
declare
  v_org1 uuid := (select org1 from ctx);
  v_org2 uuid := (select org2 from ctx);
begin
  perform public.review_organization(v_org1, 'approved', null);
  perform public.review_organization(v_org2, 'approved', null);
end $$;

-- Another authenticated user sees ONLY Org 1, with contact hidden, and cannot read organizations directly.
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
do $$
declare
  v_org1 uuid := (select org1 from ctx);
  v_org2 uuid := (select org2 from ctx);
  v_email text;
begin
  if (select count(*) from public.list_member_directory()) <> 1 then
    raise exception 'Directory must return only approved opted-in organizations';
  end if;
  if exists (select 1 from public.list_member_directory() where id = v_org2) then
    raise exception 'Private organization must not appear in directory';
  end if;
  select contact_email into v_email from public.list_member_directory() where id = v_org1;
  if v_email is not null then
    raise exception 'Contact email must stay null when directory_show_contact is false';
  end if;
  if exists (select 1 from public.organizations where id = v_org1) then
    raise exception 'Outsider must still not read public.organizations directly';
  end if;
end $$;

-- Org 1 enables directory_show_contact; now email appears.
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  v_org1 uuid := (select org1 from ctx);
begin
  update public.organizations set directory_show_contact = true where id = v_org1;
end $$;

select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
do $$
declare
  v_org1 uuid := (select org1 from ctx);
  v_email text;
begin
  select contact_email into v_email from public.list_member_directory() where id = v_org1;
  if v_email <> 'belinda@test.invalid' then
    raise exception 'Expected contact email when directory_show_contact is true';
  end if;
end $$;
reset role;

rollback;
