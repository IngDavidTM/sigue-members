-- Privacy-first site analytics (2026-12-28).
--
-- Records aggregated page views without cookies or raw IP addresses.
-- visitor_hash is a daily-rotating HMAC computed on the server so we can
-- measure daily unique visitors without cross-day tracking.
--
-- Only SIGUE admins can read analytics rows; writes go exclusively through
-- the service-role RPC public.record_page_view() invoked by /api/public/track.
-- Additive only for zero-downtime deployment.

create table if not exists public.site_page_views (
  id bigint generated always as identity primary key,
  viewed_at timestamptz not null default now(),
  path text not null check (path ~ '^/[a-zA-Z0-9/_-]{0,200}$'),
  locale text check (locale is null or locale in ('es', 'en')),
  referrer_host text check (referrer_host is null or length(referrer_host) <= 120),
  utm_source text check (utm_source is null or length(utm_source) <= 60),
  utm_medium text check (utm_medium is null or length(utm_medium) <= 60),
  utm_campaign text check (utm_campaign is null or length(utm_campaign) <= 80),
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet')),
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  visitor_hash text not null check (visitor_hash ~ '^[a-f0-9]{64}$'),
  is_member boolean not null default false
);

create index if not exists site_page_views_viewed_at_idx
  on public.site_page_views (viewed_at desc);

create index if not exists site_page_views_path_viewed_idx
  on public.site_page_views (path, viewed_at desc);

create index if not exists site_page_views_visitor_recent_idx
  on public.site_page_views (visitor_hash, viewed_at desc);

alter table public.site_page_views enable row level security;

revoke all on public.site_page_views from anon, authenticated;
grant select on public.site_page_views to authenticated;

create policy "Admins read site page views"
on public.site_page_views for select to authenticated
using (public.is_admin());

-- Writes are strictly gated behind service_role with built-in flood protection
-- (max 120 views/hour per daily visitor hash) and 10-second duplicate suppression.
create or replace function public.record_page_view(
  p_path text,
  p_locale text,
  p_referrer_host text,
  p_utm_source text,
  p_utm_medium text,
  p_utm_campaign text,
  p_device_type text,
  p_country text,
  p_visitor_hash text,
  p_is_member boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent_total integer;
begin
  if p_path is null or p_path !~ '^/[a-zA-Z0-9/_-]{0,200}$' then
    return false;
  end if;
  if p_visitor_hash is null or p_visitor_hash !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  -- Suppress accidental duplicate beacons within 10 seconds for the same path.
  if exists (
    select 1 from public.site_page_views
    where visitor_hash = p_visitor_hash
      and path = p_path
      and viewed_at > now() - interval '10 seconds'
  ) then
    return false;
  end if;

  -- Per-visitor flood guard (120 page views per hour).
  select count(*) into v_recent_total
  from public.site_page_views
  where visitor_hash = p_visitor_hash
    and viewed_at > now() - interval '1 hour';

  if v_recent_total >= 120 then
    return false;
  end if;

  insert into public.site_page_views (
    path,
    locale,
    referrer_host,
    utm_source,
    utm_medium,
    utm_campaign,
    device_type,
    country,
    visitor_hash,
    is_member
  ) values (
    p_path,
    case when p_locale in ('es', 'en') then p_locale else null end,
    nullif(left(btrim(coalesce(p_referrer_host, '')), 120), ''),
    nullif(left(btrim(coalesce(p_utm_source, '')), 60), ''),
    nullif(left(btrim(coalesce(p_utm_medium, '')), 60), ''),
    nullif(left(btrim(coalesce(p_utm_campaign, '')), 80), ''),
    case when p_device_type in ('desktop', 'mobile', 'tablet') then p_device_type else 'desktop' end,
    case when p_country ~ '^[A-Z]{2}$' then p_country else null end,
    p_visitor_hash,
    coalesce(p_is_member, false)
  );

  return true;
end;
$$;

revoke all on function public.record_page_view(text, text, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.record_page_view(text, text, text, text, text, text, text, text, text, boolean) to service_role;
