-- Member directory opt-in (2026-12-28).
--
-- Lets approved organizations voluntarily publish a lightweight profile in the
-- members-only directory without ever opening direct SELECT access on the
-- organizations table (which also holds private financial ranges, tax IDs and
-- internal review feedback).
--
-- Additive only, so it deploys cleanly alongside the previous app version.

alter table public.organizations
  add column if not exists directory_visible boolean not null default false,
  add column if not exists directory_axis text check (directory_axis is null or directory_axis in ('servir', 'impactar', 'guiar', 'unir', 'equipar')),
  add column if not exists directory_summary text check (directory_summary is null or length(directory_summary) <= 400),
  add column if not exists directory_collaboration text check (directory_collaboration is null or length(directory_collaboration) <= 400),
  add column if not exists directory_show_contact boolean not null default false;

create index if not exists organizations_directory_visible_idx
  on public.organizations (updated_at desc)
  where status = 'approved' and directory_visible = true;

-- Owners and editors can manage their own directory preferences via the
-- existing UPDATE RLS policy on public.organizations.
grant update (
  directory_visible,
  directory_axis,
  directory_summary,
  directory_collaboration,
  directory_show_contact
) on public.organizations to authenticated;

-- Exposes only whitelisted public-within-members fields for approved
-- organizations that opted into the directory. Contact fields are returned
-- only when the organization also opted into directory_show_contact.
create or replace function public.list_member_directory()
returns table (
  id uuid,
  name text,
  entity_type text,
  country text,
  city text,
  website text,
  social_url text,
  mission text,
  causes text[],
  populations text,
  regions text,
  directory_axis text,
  directory_summary text,
  directory_collaboration text,
  contact_name text,
  contact_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
  select
    o.id,
    o.name,
    o.entity_type,
    o.country,
    o.city,
    o.website,
    o.social_url,
    o.mission,
    o.causes,
    o.populations,
    o.regions,
    o.directory_axis,
    o.directory_summary,
    o.directory_collaboration,
    case when o.directory_show_contact then o.contact_name else null end as contact_name,
    case when o.directory_show_contact then o.contact_email else null end as contact_email
  from public.organizations o
  where o.status = 'approved'
    and o.directory_visible = true
  order by o.name asc;
end;
$$;

revoke all on function public.list_member_directory() from public, anon;
grant execute on function public.list_member_directory() to authenticated;
