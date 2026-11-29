-- Member projects, finances and SIGUE diagnostic (2026-11-29).
--
-- Phase 3: each member organization keeps its projects (with a main
-- indicator), a yearly financial summary and a simple expense log. Amounts
-- are in the organization's working currency (organizations.budget_currency).
-- This is not accounting software: it is enough to see trends and compute
-- the usual nonprofit indicators.
--
-- Phase 4: the SIGUE diagnostic. Answers are stored as {"servir.1": 4, ...};
-- a trigger validates them and computes the score per axis, so members
-- cannot write their own scores.
--
-- Owners and editors write; viewers and SIGUE admins read. Every change to
-- projects, finances and expenses is recorded in organization_change_log.
--
-- Adds objects only, so it works with the previous and the new app version.

-- Projects -------------------------------------------------------------------
create table public.organization_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 160),
  description text check (description is null or length(description) <= 2000),
  sigue_axis text check (sigue_axis in ('servir', 'impactar', 'guiar', 'unir', 'equipar')),
  status text not null default 'active' check (status in ('idea', 'active', 'paused', 'completed')),
  start_date date,
  end_date date,
  budget numeric(14, 2) check (budget is null or budget >= 0),
  beneficiaries_target integer check (beneficiaries_target is null or beneficiaries_target >= 0),
  beneficiaries_actual integer check (beneficiaries_actual is null or beneficiaries_actual >= 0),
  indicator_name text check (indicator_name is null or length(indicator_name) <= 160),
  indicator_unit text check (indicator_unit is null or length(indicator_unit) <= 40),
  indicator_baseline numeric(14, 2),
  indicator_target numeric(14, 2),
  indicator_current numeric(14, 2),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_dates_in_order check (start_date is null or end_date is null or end_date >= start_date),
  -- Lets expenses point to a project of the same organization only.
  unique (id, organization_id)
);

-- Yearly financial summary ---------------------------------------------------
create table public.organization_finance_years (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  year smallint not null check (year between 2000 and 2100),
  budget_total numeric(14, 2) check (budget_total is null or budget_total >= 0),
  -- {"individuals": 12000, "churches": 8000, ...}: income amounts by source.
  income jsonb not null default '{}'::jsonb check (jsonb_typeof(income) = 'object'),
  expense_programs numeric(14, 2) check (expense_programs is null or expense_programs >= 0),
  expense_admin numeric(14, 2) check (expense_admin is null or expense_admin >= 0),
  expense_fundraising numeric(14, 2) check (expense_fundraising is null or expense_fundraising >= 0),
  -- Cash the organization can freely use at year end (operating reserves).
  reserves numeric(14, 2) check (reserves is null or reserves >= 0),
  notes text check (notes is null or length(notes) <= 1000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, year)
);

-- Expense log ----------------------------------------------------------------
create table public.organization_expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid,
  spent_on date not null check (spent_on between date '2000-01-01' and date '2100-12-31'),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null check (category in ('programs', 'admin', 'fundraising')),
  description text check (description is null or length(description) <= 300),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, organization_id)
    references public.organization_projects(id, organization_id) on delete set null (project_id)
);

-- SIGUE diagnostic -----------------------------------------------------------
create table public.organization_diagnostics (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Question set version; the questions themselves live in the app.
  version text not null check (version ~ '^[a-z0-9.-]{1,20}$'),
  answers jsonb not null default '{}'::jsonb,
  -- Computed by the trigger: {"servir": 3.5, ...} and their average.
  scores jsonb not null default '{}'::jsonb,
  overall numeric(3, 2),
  completed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Change log -----------------------------------------------------------------
create table public.organization_change_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  table_name text not null,
  record_id text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  -- Changed columns: {"column": {"from": ..., "to": ...}}, or the whole row on insert/delete.
  changes jsonb not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index organization_projects_org_idx on public.organization_projects(organization_id, status);
create index organization_expenses_org_idx on public.organization_expenses(organization_id, spent_on desc);
create index organization_expenses_project_idx on public.organization_expenses(project_id) where project_id is not null;
create index organization_diagnostics_org_idx on public.organization_diagnostics(organization_id, completed_at desc);
-- At most one diagnostic in progress per organization.
create unique index organization_diagnostics_one_draft on public.organization_diagnostics(organization_id) where completed_at is null;
create index organization_change_log_org_idx on public.organization_change_log(organization_id, changed_at desc);

create trigger organization_projects_set_updated_at before update on public.organization_projects
for each row execute function public.set_updated_at();
create trigger organization_finance_years_set_updated_at before update on public.organization_finance_years
for each row execute function public.set_updated_at();
create trigger organization_expenses_set_updated_at before update on public.organization_expenses
for each row execute function public.set_updated_at();
create trigger organization_diagnostics_set_updated_at before update on public.organization_diagnostics
for each row execute function public.set_updated_at();

-- created_by always comes from the session, never from the request.
create or replace function public.set_created_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_by := auth.uid();
  return new;
end;
$$;

create trigger organization_projects_set_created_by before insert on public.organization_projects
for each row execute function public.set_created_by();
create trigger organization_finance_years_set_created_by before insert on public.organization_finance_years
for each row execute function public.set_created_by();
create trigger organization_expenses_set_created_by before insert on public.organization_expenses
for each row execute function public.set_created_by();
create trigger organization_diagnostics_set_created_by before insert on public.organization_diagnostics
for each row execute function public.set_created_by();

-- Change log trigger: SECURITY DEFINER because members cannot insert into the log.
create or replace function public.log_organization_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
begin
  -- Deleting the whole organization cascades here: nothing left to log against.
  if not exists (select 1 from public.organizations where id = (v_row ->> 'organization_id')::uuid) then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('from', v_old -> n.key, 'to', n.value)), '{}'::jsonb)
    into v_changes
    from jsonb_each(v_new) n
    where n.key not in ('updated_at', 'created_at', 'created_by') and (v_old -> n.key) is distinct from n.value;
    if v_changes = '{}'::jsonb then
      return new;
    end if;
  else
    v_changes := v_row - 'created_at' - 'updated_at';
  end if;
  insert into public.organization_change_log (organization_id, table_name, record_id, action, changes, changed_by)
  values (
    (v_row ->> 'organization_id')::uuid,
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'year'),
    lower(tg_op),
    v_changes,
    auth.uid()
  );
  return coalesce(new, old);
end;
$$;
revoke all on function public.log_organization_change() from public, anon, authenticated;

create trigger organization_projects_log after insert or update or delete on public.organization_projects
for each row execute function public.log_organization_change();
create trigger organization_finance_years_log after insert or update or delete on public.organization_finance_years
for each row execute function public.log_organization_change();
create trigger organization_expenses_log after insert or update or delete on public.organization_expenses
for each row execute function public.log_organization_change();

-- Diagnostic answers: validated and scored by the database.
create or replace function public.score_organization_diagnostic()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_bad integer;
  v_axes integer;
begin
  if tg_op = 'UPDATE' and old.completed_at is not null then
    raise exception 'A completed diagnostic cannot change' using errcode = '55000';
  end if;
  if jsonb_typeof(new.answers) <> 'object' then
    raise exception 'Answers must be an object' using errcode = '22023';
  end if;
  select count(*) into v_bad
  from jsonb_each(new.answers) a
  where a.key !~ '^(servir|impactar|guiar|unir|equipar)\.[0-9]{1,2}$'
     or jsonb_typeof(a.value) <> 'number'
     or a.value::text !~ '^[1-5]$';
  if v_bad > 0 or (select count(*) from jsonb_object_keys(new.answers)) > 100 then
    raise exception 'Answers must be whole numbers from 1 to 5 by question' using errcode = '22023';
  end if;

  select coalesce(jsonb_object_agg(axis, score), '{}'::jsonb), count(*)
  into new.scores, v_axes
  from (
    select split_part(a.key, '.', 1) as axis, round(avg(a.value::text::numeric), 2) as score
    from jsonb_each(new.answers) a
    group by 1
  ) s;
  new.overall := (select round(avg(value::text::numeric), 2) from jsonb_each(new.scores));

  -- Finishing: every axis needs at least three answers. The time comes from the server.
  if new.completed_at is not null then
    if (select count(*) from (
          select split_part(key, '.', 1) from jsonb_object_keys(new.answers) key group by 1 having count(*) >= 3
        ) full_axes) < 5 then
      raise exception 'Answer every axis before finishing' using errcode = '23514';
    end if;
    new.completed_at := now();
  end if;
  return new;
end;
$$;

create trigger organization_diagnostics_score before insert or update on public.organization_diagnostics
for each row execute function public.score_organization_diagnostic();

-- Row level security -------------------------------------------------------
alter table public.organization_projects enable row level security;
alter table public.organization_finance_years enable row level security;
alter table public.organization_expenses enable row level security;
alter table public.organization_diagnostics enable row level security;
alter table public.organization_change_log enable row level security;

create policy "Members and admins read projects"
on public.organization_projects for select to authenticated
using (public.is_organization_member(organization_id) or public.is_admin());
create policy "Owners and editors add projects"
on public.organization_projects for insert to authenticated
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors update projects"
on public.organization_projects for update to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'))
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors delete projects"
on public.organization_projects for delete to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'));

create policy "Members and admins read finances"
on public.organization_finance_years for select to authenticated
using (public.is_organization_member(organization_id) or public.is_admin());
create policy "Owners and editors add finances"
on public.organization_finance_years for insert to authenticated
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors update finances"
on public.organization_finance_years for update to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'))
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors delete finances"
on public.organization_finance_years for delete to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'));

create policy "Members and admins read expenses"
on public.organization_expenses for select to authenticated
using (public.is_organization_member(organization_id) or public.is_admin());
create policy "Owners and editors add expenses"
on public.organization_expenses for insert to authenticated
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors update expenses"
on public.organization_expenses for update to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'))
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors delete expenses"
on public.organization_expenses for delete to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'));

create policy "Members and admins read diagnostics"
on public.organization_diagnostics for select to authenticated
using (public.is_organization_member(organization_id) or public.is_admin());
create policy "Owners and editors start diagnostics"
on public.organization_diagnostics for insert to authenticated
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors answer diagnostics"
on public.organization_diagnostics for update to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor'))
with check (public.organization_role_of(organization_id) in ('owner', 'editor'));
create policy "Owners and editors discard diagnostics in progress"
on public.organization_diagnostics for delete to authenticated
using (public.organization_role_of(organization_id) in ('owner', 'editor') and completed_at is null);

create policy "Members and admins read the change log"
on public.organization_change_log for select to authenticated
using (public.is_organization_member(organization_id) or public.is_admin());

-- Privileges -----------------------------------------------------------------
revoke all on public.organization_projects, public.organization_finance_years, public.organization_expenses,
  public.organization_diagnostics, public.organization_change_log from anon, authenticated;

grant select, delete on public.organization_projects to authenticated;
grant insert (
  organization_id, name, description, sigue_axis, status, start_date, end_date, budget,
  beneficiaries_target, beneficiaries_actual, indicator_name, indicator_unit,
  indicator_baseline, indicator_target, indicator_current
) on public.organization_projects to authenticated;
grant update (
  name, description, sigue_axis, status, start_date, end_date, budget,
  beneficiaries_target, beneficiaries_actual, indicator_name, indicator_unit,
  indicator_baseline, indicator_target, indicator_current
) on public.organization_projects to authenticated;

grant select, delete on public.organization_finance_years to authenticated;
grant insert (
  organization_id, year, budget_total, income, expense_programs, expense_admin, expense_fundraising, reserves, notes
) on public.organization_finance_years to authenticated;
grant update (
  budget_total, income, expense_programs, expense_admin, expense_fundraising, reserves, notes
) on public.organization_finance_years to authenticated;

grant select, delete on public.organization_expenses to authenticated;
grant insert (organization_id, project_id, spent_on, amount, category, description) on public.organization_expenses to authenticated;
grant update (project_id, spent_on, amount, category, description) on public.organization_expenses to authenticated;

grant select, delete on public.organization_diagnostics to authenticated;
grant insert (organization_id, version, answers, completed_at) on public.organization_diagnostics to authenticated;
grant update (answers, completed_at) on public.organization_diagnostics to authenticated;

grant select on public.organization_change_log to authenticated;
