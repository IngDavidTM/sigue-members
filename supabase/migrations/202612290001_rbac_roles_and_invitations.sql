-- SIGUE Network RBAC: Custom roles, granular permissions, and admin-managed user invitations.
-- Keeps backwards compatibility with public.profiles.role ('user' | 'admin') and public.is_admin().

-- 1. Custom & system roles ---------------------------------------------------
create table if not exists public.rbac_roles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
    and char_length(slug) between 2 and 60
  ),
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 300),
  category text not null check (category in ('admin', 'staff', 'member')),
  permissions text[] not null default '{}',
  is_system boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists rbac_roles_set_updated_at on public.rbac_roles;
create trigger rbac_roles_set_updated_at
  before update on public.rbac_roles
  for each row execute function public.set_updated_at();

-- Seed canonical system roles.
insert into public.rbac_roles (slug, name, description, category, permissions, is_system)
values
  (
    'super-admin',
    'Super Administrador',
    'Control total de SIGUE Network: usuarios, roles, permisos, contenido, analítica y comunidad.',
    'admin',
    array[
      'admin.access',
      'analytics.view',
      'members.manage',
      'leads.manage',
      'forms.manage',
      'content.manage',
      'events.manage',
      'comments.moderate',
      'users.manage',
      'roles.manage',
      'portal.access'
    ],
    true
  ),
  (
    'admin',
    'Administrador',
    'Administración operativa completa de consola, comunidad, contenido y gestión de usuarios.',
    'admin',
    array[
      'admin.access',
      'analytics.view',
      'members.manage',
      'leads.manage',
      'forms.manage',
      'content.manage',
      'events.manage',
      'comments.moderate',
      'users.manage',
      'roles.manage',
      'portal.access'
    ],
    true
  ),
  (
    'staff-editorial',
    'Staff Editorial',
    'Publicación y gestión de blogs, series, etiquetas, eventos, sedes y moderación de comentarios.',
    'staff',
    array[
      'admin.access',
      'content.manage',
      'events.manage',
      'comments.moderate',
      'portal.access'
    ],
    true
  ),
  (
    'staff-comunidad',
    'Staff Comunidad y Leads',
    'Seguimiento de organizaciones miembro, análisis de red, formularios, respuestas y analítica.',
    'staff',
    array[
      'admin.access',
      'analytics.view',
      'members.manage',
      'leads.manage',
      'forms.manage',
      'portal.access'
    ],
    true
  ),
  (
    'member',
    'Miembro',
    'Acceso al portal de miembros SIGUE: organización, diagnóstico, proyectos, finanzas, recursos y directorio.',
    'member',
    array['portal.access'],
    true
  )
on conflict (slug) do nothing;

-- 2. Link profiles to rbac_roles ---------------------------------------------
alter table public.profiles
  add column if not exists rbac_role_id uuid references public.rbac_roles(id) on delete set null;

create index if not exists profiles_rbac_role_id_idx on public.profiles (rbac_role_id);

-- Backfill existing profiles: current admins become Super Administrador, regular users become Miembro.
update public.profiles
set rbac_role_id = (select id from public.rbac_roles where slug = 'super-admin')
where role = 'admin' and rbac_role_id is null;

update public.profiles
set rbac_role_id = (select id from public.rbac_roles where slug = 'member')
where role = 'user' and rbac_role_id is null;

-- Keep profiles.role synchronized with rbac_roles so existing RLS policies stay accurate.
create or replace function public.sync_profile_role_from_rbac()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_category text;
  v_has_console boolean;
begin
  if new.rbac_role_id is not null then
    select r.category, ('admin.access' = any(r.permissions))
      into v_category, v_has_console
    from public.rbac_roles r
    where r.id = new.rbac_role_id;

    if v_category in ('admin', 'staff') and coalesce(v_has_console, false) then
      new.role := 'admin';
    else
      new.role := 'user';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_sync_role_from_rbac on public.profiles;
create trigger profiles_sync_role_from_rbac
  before insert or update of rbac_role_id on public.profiles
  for each row execute function public.sync_profile_role_from_rbac();

-- When a role's permissions or category change, re-sync all profiles assigned to that role.
create or replace function public.resync_profiles_on_rbac_role_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_app_role public.app_role;
begin
  if new.category in ('admin', 'staff') and ('admin.access' = any(new.permissions)) then
    v_target_app_role := 'admin';
  else
    v_target_app_role := 'user';
  end if;

  update public.profiles
  set role = v_target_app_role
  where rbac_role_id = new.id
    and role is distinct from v_target_app_role;

  return new;
end;
$$;

drop trigger if exists rbac_roles_resync_profiles on public.rbac_roles;
create trigger rbac_roles_resync_profiles
  after update of category, permissions on public.rbac_roles
  for each row execute function public.resync_profiles_on_rbac_role_update();

-- Public sign-ups (email/password or OAuth) ALWAYS start as regular member ('user' + 'member' role).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_role_id uuid;
  v_full_name text;
begin
  select id into v_member_role_id
  from public.rbac_roles
  where slug = 'member'
  limit 1;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(
      trim(
        concat_ws(
          ' ',
          new.raw_user_meta_data ->> 'first_name',
          new.raw_user_meta_data ->> 'last_name'
        )
      ),
      ''
    )
  );

  insert into public.profiles (id, email, full_name, role, rbac_role_id)
  values (
    new.id,
    new.email,
    v_full_name,
    'user',
    v_member_role_id
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name),
        rbac_role_id = coalesce(public.profiles.rbac_role_id, excluded.rbac_role_id);
  return new;
end;
$$;

-- 3. Permission check helper -------------------------------------------------
create or replace function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.rbac_roles r on r.id = p.rbac_role_id
    where p.id = auth.uid()
      and (
        (r.id is not null and p_permission = any(r.permissions))
        or (r.id is null and p.role = 'admin')
      )
  );
$$;

revoke all on function public.has_permission(text) from public;
grant execute on function public.has_permission(text) to authenticated;

-- 4. Admin-managed user invitations ------------------------------------------
create table if not exists public.user_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null check (
    char_length(email) <= 254
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  full_name text check (full_name is null or char_length(trim(full_name)) <= 120),
  rbac_role_id uuid not null references public.rbac_roles(id) on delete restrict,
  token_hash text not null unique,
  custom_message text check (custom_message is null or char_length(custom_message) <= 500),
  invited_by uuid references public.profiles(id) on delete set null,
  delivery_status text not null default 'pending' check (
    delivery_status in ('pending', 'sent', 'manual', 'failed')
  ),
  delivery_error text,
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists user_invitations_email_idx on public.user_invitations (lower(email));
create index if not exists user_invitations_pending_idx
  on public.user_invitations (created_at desc)
  where accepted_at is null and revoked_at is null;

-- 5. Row Level Security & grants ---------------------------------------------
alter table public.rbac_roles enable row level security;
alter table public.user_invitations enable row level security;

revoke all on public.rbac_roles, public.user_invitations from anon, public;
grant select, insert, update, delete on public.rbac_roles, public.user_invitations to authenticated;

drop policy if exists "Authenticated users read assigned or console roles" on public.rbac_roles;
create policy "Authenticated users read assigned or console roles"
on public.rbac_roles for select to authenticated
using (
  public.is_admin()
  or id = (select p.rbac_role_id from public.profiles p where p.id = auth.uid())
);

drop policy if exists "Role managers write rbac roles" on public.rbac_roles;
create policy "Role managers write rbac roles"
on public.rbac_roles for insert to authenticated
with check (public.has_permission('roles.manage'));

drop policy if exists "Role managers update rbac roles" on public.rbac_roles;
create policy "Role managers update rbac roles"
on public.rbac_roles for update to authenticated
using (public.has_permission('roles.manage'))
with check (public.has_permission('roles.manage'));

drop policy if exists "Role managers delete custom rbac roles" on public.rbac_roles;
create policy "Role managers delete custom rbac roles"
on public.rbac_roles for delete to authenticated
using (public.has_permission('roles.manage') and not is_system);

drop policy if exists "User managers manage invitations" on public.user_invitations;
create policy "User managers manage invitations"
on public.user_invitations for all to authenticated
using (public.has_permission('users.manage'))
with check (public.has_permission('users.manage'));
