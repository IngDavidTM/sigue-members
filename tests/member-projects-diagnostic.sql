-- Run only in a disposable database after all migrations:
--   psql -v ON_ERROR_STOP=1 -f tests/member-projects-diagnostic.sql
-- Checks who can read and write projects, finances, expenses and the SIGUE
-- diagnostic, that scores come from the database and that changes are logged.
-- Rolls back at the end.
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'admin@test.invalid'),
  ('11111111-1111-4111-8111-111111111111', 'owner@test.invalid'),
  ('22222222-2222-4222-8222-222222222222', 'viewer@test.invalid'),
  ('33333333-3333-4333-8333-333333333333', 'outsider@test.invalid');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

create temporary table ctx (org uuid, other_org uuid, project uuid, diagnostic uuid) on commit drop;
grant all on ctx to authenticated;
insert into ctx values (null, null, null, null);

-- Two organizations: the owner's, with a viewer, and the outsider's.
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
update ctx set other_org = public.create_organization('Organización ajena');
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
update ctx set org = public.create_organization('Fundación Prueba');
reset role;
insert into public.organization_members (organization_id, user_id, role)
select org, '22222222-2222-4222-8222-222222222222', 'viewer' from ctx;

-- Visitors see nothing ---------------------------------------------------------
set local role anon;
do $$
begin
  begin
    perform 1 from public.organization_projects;
    raise exception 'Anon must not read projects';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.organization_diagnostics;
    raise exception 'Anon must not read diagnostics';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Owner writes -----------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
do $$
declare
  v_org uuid := (select org from ctx);
  v_other uuid := (select other_org from ctx);
  v_project uuid;
  v_diag uuid;
begin
  insert into public.organization_projects (organization_id, name, sigue_axis, budget, indicator_name, indicator_target, indicator_current)
  values (v_org, 'Escuela de tareas', 'impactar', 12000, 'Niños que mejoran notas', 100, 40)
  returning id into v_project;
  update ctx set project = v_project;
  if (select created_by from public.organization_projects where id = v_project) <> '11111111-1111-4111-8111-111111111111' then
    raise exception 'created_by must come from the session';
  end if;

  begin
    insert into public.organization_projects (organization_id, name) values (v_other, 'Intrusa');
    raise exception 'Must not add projects to another organization';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.organization_projects (organization_id, name, start_date, end_date) values (v_org, 'Fechas', '2026-05-01', '2026-01-01');
    raise exception 'End date before start must fail';
  exception when check_violation then null;
  end;

  begin
    insert into public.organization_projects (organization_id, name, created_by) values (v_org, 'Autor', '33333333-3333-4333-8333-333333333333');
    raise exception 'created_by must not be writable';
  exception when insufficient_privilege then null;
  end;

  insert into public.organization_finance_years (organization_id, year, budget_total, income, expense_programs, expense_admin, expense_fundraising, reserves)
  values (v_org, 2026, 50000, '{"individuals": 30000, "churches": 15000}', 30000, 8000, 2000, 9000);
  update public.organization_finance_years set reserves = 12000 where organization_id = v_org and year = 2026;

  insert into public.organization_expenses (organization_id, project_id, spent_on, amount, category, description)
  values (v_org, v_project, '2026-03-10', 250.50, 'programs', 'Útiles escolares');

  begin
    insert into public.organization_expenses (organization_id, spent_on, amount, category) values (v_org, '2026-03-10', 0, 'programs');
    raise exception 'Zero amounts must fail';
  exception when check_violation then null;
  end;

  -- Diagnostic: scores are computed, never written by the member.
  insert into public.organization_diagnostics (organization_id, version, answers)
  values (v_org, 'v1', '{"servir.1": 4, "servir.2": 2}') returning id into v_diag;
  update ctx set diagnostic = v_diag;
  if (select (scores ->> 'servir')::numeric from public.organization_diagnostics where id = v_diag) <> 3 then
    raise exception 'Score per axis must be the average';
  end if;

  begin
    update public.organization_diagnostics set scores = '{"servir": 5}' where id = v_diag;
    raise exception 'Scores must not be writable';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.organization_diagnostics set answers = '{"servir.1": 7}' where id = v_diag;
    raise exception 'Answers out of range must fail';
  exception when invalid_parameter_value then null;
  end;

  begin
    update public.organization_diagnostics set answers = '{"otro.1": 3}' where id = v_diag;
    raise exception 'Unknown axes must fail';
  exception when invalid_parameter_value then null;
  end;

  begin
    update public.organization_diagnostics set completed_at = now() where id = v_diag;
    raise exception 'Finishing with missing axes must fail';
  exception when check_violation then null;
  end;

  begin
    insert into public.organization_diagnostics (organization_id, version) values (v_org, 'v1');
    raise exception 'Only one diagnostic in progress';
  exception when unique_violation then null;
  end;

  update public.organization_diagnostics set
    answers = '{"servir.1": 4, "servir.2": 4, "servir.3": 4, "impactar.1": 2, "impactar.2": 2, "impactar.3": 3,
                "guiar.1": 5, "guiar.2": 5, "guiar.3": 5, "unir.1": 1, "unir.2": 1, "unir.3": 1,
                "equipar.1": 3, "equipar.2": 3, "equipar.3": 3}',
    completed_at = '2000-01-01'
  where id = v_diag;
  if (select completed_at from public.organization_diagnostics where id = v_diag) < now() - interval '1 minute' then
    raise exception 'Completion time must come from the server';
  end if;
  if (select overall from public.organization_diagnostics where id = v_diag) <> 3.07 then
    raise exception 'Overall score wrong: %', (select overall from public.organization_diagnostics where id = v_diag);
  end if;

  begin
    update public.organization_diagnostics set answers = '{"servir.1": 5}' where id = v_diag;
    raise exception 'A completed diagnostic must not change';
  exception when object_not_in_prerequisite_state then null;
  end;

  -- A new one can start once the previous is completed.
  insert into public.organization_diagnostics (organization_id, version) values (v_org, 'v1');

  -- Change log: readable by members, not writable.
  if (select count(*) from public.organization_change_log where organization_id = v_org) < 4 then
    raise exception 'Changes must be logged';
  end if;
  if not exists (select 1 from public.organization_change_log where table_name = 'organization_finance_years' and action = 'update'
                 and changes -> 'reserves' ->> 'to' = '12000.00') then
    raise exception 'Update must log the changed column';
  end if;
  begin
    insert into public.organization_change_log (organization_id, table_name, record_id, action, changes) values (v_org, 'x', 'x', 'insert', '{}');
    raise exception 'Members must not write the log';
  exception when insufficient_privilege then null;
  end;

  -- Deleting a project keeps its expenses, without the project.
  delete from public.organization_projects where id = v_project;
  if (select project_id from public.organization_expenses where organization_id = v_org) is not null then
    raise exception 'Expense should lose its project';
  end if;
end $$;
reset role;

-- Viewer reads but cannot write ------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
do $$
declare
  v_org uuid := (select org from ctx);
  changed integer;
begin
  if (select count(*) from public.organization_finance_years) <> 1 then raise exception 'Viewer should read finances'; end if;
  if (select count(*) from public.organization_diagnostics) <> 2 then raise exception 'Viewer should read diagnostics'; end if;
  begin
    insert into public.organization_expenses (organization_id, spent_on, amount, category) values (v_org, '2026-01-01', 10, 'admin');
    raise exception 'Viewer must not add expenses';
  exception when insufficient_privilege then null;
  end;
  update public.organization_finance_years set reserves = 0 where organization_id = v_org;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Viewer must not edit finances'; end if;
end $$;
reset role;

-- Outsider sees nothing of the other organization --------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
do $$
declare
  v_org uuid := (select org from ctx);
  changed integer;
begin
  if exists (select 1 from public.organization_finance_years where organization_id = v_org) then raise exception 'Outsider read finances'; end if;
  if exists (select 1 from public.organization_expenses where organization_id = v_org) then raise exception 'Outsider read expenses'; end if;
  if exists (select 1 from public.organization_diagnostics where organization_id = v_org) then raise exception 'Outsider read diagnostics'; end if;
  if exists (select 1 from public.organization_change_log where organization_id = v_org) then raise exception 'Outsider read the log'; end if;
  delete from public.organization_expenses where organization_id = v_org;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Outsider must not delete expenses'; end if;
end $$;
reset role;

-- Admin reads everything but does not write ------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
do $$
begin
  if (select count(*) from public.organization_diagnostics) <> 2 then raise exception 'Admin should read diagnostics'; end if;
  if (select count(*) from public.organization_expenses) <> 1 then raise exception 'Admin should read expenses'; end if;
  begin
    insert into public.organization_projects (organization_id, name) values ((select org from ctx), 'Admin');
    raise exception 'Admins do not write member data';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Deleting an organization removes everything, including the log.
delete from public.organizations where id = (select org from ctx);
do $$
begin
  if exists (select 1 from public.organization_change_log where organization_id = (select org from ctx)) then raise exception 'Log should go with the organization'; end if;
  if exists (select 1 from public.organization_expenses) then raise exception 'Expenses should go with the organization'; end if;
end $$;

\echo 'member-projects-diagnostic: all checks passed'
rollback;
