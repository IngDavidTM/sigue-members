-- RBAC Row-Level Security & privilege-escalation hardening (2026-12-30).
--
-- Closes direct PostgREST RLS bypasses for staff roles:
-- 1. Replaces broad "Admins manage profiles" (FOR ALL using is_admin()) with
--    read-only SELECT for console staff and INSERT/UPDATE/DELETE strictly gated
--    to users with 'users.manage'.
-- 2. Adds a BEFORE UPDATE trigger on public.profiles so no authenticated user
--    without 'users.manage' can ever mutate role or rbac_role_id, even via
--    direct Supabase REST calls.
-- 3. Aligns analytics, leads/submissions, forms, comments, and member-admin
--    RLS policies with granular public.has_permission(...) checks.

-- 1. Profiles: split read vs write & block unauthorized role mutation ---------
drop policy if exists "Admins manage profiles" on public.profiles;

drop policy if exists "Console users read profiles" on public.profiles;
create policy "Console users read profiles"
on public.profiles for select to authenticated
using (public.is_admin());

drop policy if exists "User managers insert profiles" on public.profiles;
create policy "User managers insert profiles"
on public.profiles for insert to authenticated
with check (public.has_permission('users.manage'));

drop policy if exists "User managers update profiles" on public.profiles;
create policy "User managers update profiles"
on public.profiles for update to authenticated
using (public.has_permission('users.manage'))
with check (public.has_permission('users.manage'));

drop policy if exists "User managers delete profiles" on public.profiles;
create policy "User managers delete profiles"
on public.profiles for delete to authenticated
using (public.has_permission('users.manage'));

create or replace function public.prevent_unauthorized_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Allow service_role, SQL migrations, and internal SECURITY DEFINER triggers
  -- (where auth.uid() is null or role is service_role).
  if auth.uid() is null or current_setting('request.jwt.claim.role', true) = 'service_role' then
    return new;
  end if;

  if (new.role is distinct from old.role or new.rbac_role_id is distinct from old.rbac_role_id)
     and not public.has_permission('users.manage') then
    raise exception 'Insufficient privileges to change user role'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_role_mutation on public.profiles;
create trigger profiles_guard_role_mutation
  before update of role, rbac_role_id on public.profiles
  for each row execute function public.prevent_unauthorized_profile_role_change();

-- 2. Site analytics: require analytics.view ----------------------------------
drop policy if exists "Admins read site page views" on public.site_page_views;
create policy "Admins read site page views"
on public.site_page_views for select to authenticated
using (public.has_permission('analytics.view'));

-- 3. Dynamic form submissions & notifications: require leads.manage ----------
drop policy if exists "Admins read submissions" on public.dynamic_form_submissions;
create policy "Admins read submissions"
on public.dynamic_form_submissions for select to authenticated
using (
  public.has_permission('leads.manage')
  or public.has_permission('analytics.view')
);

drop policy if exists "Admins update submissions" on public.dynamic_form_submissions;
create policy "Admins update submissions"
on public.dynamic_form_submissions for update to authenticated
using (public.has_permission('leads.manage'))
with check (public.has_permission('leads.manage'));

drop policy if exists "Admins read form notifications" on public.dynamic_form_notifications;
create policy "Admins read form notifications"
on public.dynamic_form_notifications for select to authenticated
using (public.has_permission('leads.manage'));

drop policy if exists "Admins update form notifications" on public.dynamic_form_notifications;
create policy "Admins update form notifications"
on public.dynamic_form_notifications for update to authenticated
using (public.has_permission('leads.manage'))
with check (public.has_permission('leads.manage'));

-- 4. Dynamic forms & fields: require forms.manage for writes -----------------
drop policy if exists "Admins manage forms" on public.dynamic_forms;
drop policy if exists "Admins read all forms" on public.dynamic_forms;
create policy "Admins read all forms"
on public.dynamic_forms for select to authenticated
using (
  public.has_permission('forms.manage')
  or public.has_permission('leads.manage')
  or public.has_permission('analytics.view')
);
create policy "Admins manage forms"
on public.dynamic_forms for all to authenticated
using (public.has_permission('forms.manage'))
with check (public.has_permission('forms.manage'));

drop policy if exists "Admins manage form fields" on public.dynamic_form_fields;
drop policy if exists "Admins read all form fields" on public.dynamic_form_fields;
create policy "Admins read all form fields"
on public.dynamic_form_fields for select to authenticated
using (
  public.has_permission('forms.manage')
  or public.has_permission('leads.manage')
);
create policy "Admins manage form fields"
on public.dynamic_form_fields for all to authenticated
using (public.has_permission('forms.manage'))
with check (public.has_permission('forms.manage'));

-- 5. Blog comments: require comments.moderate --------------------------------
drop policy if exists "Admins manage comments" on public.blog_comments;
create policy "Admins manage comments"
on public.blog_comments for all to authenticated
using (public.has_permission('comments.moderate'))
with check (public.has_permission('comments.moderate'));

-- 6. Member organizations admin writes: require members.manage ---------------
drop policy if exists "Admins delete organizations" on public.organizations;
create policy "Admins delete organizations"
on public.organizations for delete to authenticated
using (public.has_permission('members.manage'));

drop policy if exists "Admins manage internal notes" on public.organization_notes;
create policy "Admins manage internal notes"
on public.organization_notes for all to authenticated
using (public.has_permission('members.manage'))
with check (public.has_permission('members.manage'));
