-- RBAC RPC, content/event/member RLS, and storage policy hardening (2026-12-30).
--
-- Completes end-to-end DB-level permission enforcement so every PostgreSQL RPC,
-- table policy, and storage policy matches the granular Next.js RBAC matrix:
--   - review_organization() + org admin policies -> members.manage
--   - save_dynamic_form()                        -> forms.manage
--   - save_blog_content() + blog tables          -> content.manage
--   - save_event_content() + event tables        -> events.manage
--   - storage.objects ('content-media')          -> content.manage or events.manage

-- 1. review_organization() -> require members.manage -------------------------
create or replace function public.review_organization(
  p_organization_id uuid,
  p_status public.organization_status,
  p_message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('members.manage') then
    raise exception 'Members management permission required' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'changes_requested') then
    raise exception 'Review must approve or request changes' using errcode = '22023';
  end if;
  update public.organizations
  set status = p_status, reviewed_at = now(), reviewed_by = auth.uid(), review_message = nullif(btrim(p_message), '')
  where id = p_organization_id;
  if not found then
    raise exception 'Organization not found' using errcode = 'P0002';
  end if;
end;
$$;

-- 2. save_blog_content() -> require content.manage ---------------------------
create or replace function public.save_blog_content(
  p_id uuid, p_record jsonb, p_translations jsonb, p_expected_updated_at timestamptz,
  p_tag_ids uuid[]
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
  existing public.blog_posts%rowtype;
  incoming public.blog_posts%rowtype;
begin
  if not public.has_permission('content.manage') then
    raise exception 'Content management permission required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_translations) is distinct from 'array'
    or jsonb_array_length(p_translations) <> 2
    or not p_translations @> '[{"locale":"es"},{"locale":"en"}]'::jsonb then
    raise exception 'Both translations are required' using errcode = '23514';
  end if;
  if p_id is not null then
    select * into existing from public.blog_posts where id = p_id for update;
    if not found then raise exception 'Content no longer exists' using errcode = 'P0002'; end if;
    if p_expected_updated_at is null or existing.updated_at <> p_expected_updated_at then
      raise exception 'Content changed since it was opened' using errcode = '40001';
    end if;
  end if;
  incoming := jsonb_populate_record(null::public.blog_posts, p_record);
  if p_id is null then
    insert into public.blog_posts (status, series_id, featured_image_url, author_name, is_featured, allow_comments, reading_time_minutes, published_at, created_by, updated_by)
    values (incoming.status, incoming.series_id, incoming.featured_image_url, incoming.author_name, incoming.is_featured, incoming.allow_comments, incoming.reading_time_minutes, incoming.published_at, auth.uid(), auth.uid()) returning id into saved_id;
  else
    update public.blog_posts set
      status = incoming.status, series_id = incoming.series_id, featured_image_url = incoming.featured_image_url, author_name = incoming.author_name, is_featured = incoming.is_featured, allow_comments = incoming.allow_comments, reading_time_minutes = incoming.reading_time_minutes, published_at = incoming.published_at, updated_by = auth.uid()
    where id = p_id returning id into saved_id;
  end if;
  insert into public.blog_post_translations (post_id, locale, title, slug, excerpt, content_html, image_alt, seo_title, seo_description, focus_keyphrase, canonical_url, og_title, og_description, og_image_url, noindex, nofollow, schema_type)
  select saved_id, t.locale, t.title, t.slug, t.excerpt, t.content_html, t.image_alt, t.seo_title, t.seo_description, t.focus_keyphrase, t.canonical_url, t.og_title, t.og_description, t.og_image_url, t.noindex, t.nofollow, t.schema_type
  from jsonb_populate_recordset(null::public.blog_post_translations, p_translations) as t
  on conflict (post_id, locale) do update set
    title = excluded.title, slug = excluded.slug, excerpt = excluded.excerpt, content_html = excluded.content_html, image_alt = excluded.image_alt, seo_title = excluded.seo_title, seo_description = excluded.seo_description, focus_keyphrase = excluded.focus_keyphrase, canonical_url = excluded.canonical_url, og_title = excluded.og_title, og_description = excluded.og_description, og_image_url = excluded.og_image_url, noindex = excluded.noindex, nofollow = excluded.nofollow, schema_type = excluded.schema_type;
  delete from public.blog_post_tags where post_id = saved_id;
  insert into public.blog_post_tags (post_id, tag_id)
  select saved_id, tag_id from unnest(coalesce(p_tag_ids, array[]::uuid[])) as tag_id;
  return saved_id;
end;
$$;

-- 3. save_event_content() -> require events.manage ---------------------------
create or replace function public.save_event_content(
  p_id uuid, p_record jsonb, p_translations jsonb, p_expected_updated_at timestamptz,
  p_access jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
  existing public.events%rowtype;
  incoming public.events%rowtype;
begin
  if not public.has_permission('events.manage') then
    raise exception 'Events management permission required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_translations) is distinct from 'array'
    or jsonb_array_length(p_translations) <> 2
    or not p_translations @> '[{"locale":"es"},{"locale":"en"}]'::jsonb then
    raise exception 'Both translations are required' using errcode = '23514';
  end if;
  if p_id is not null then
    select * into existing from public.events where id = p_id for update;
    if not found then raise exception 'Content no longer exists' using errcode = 'P0002'; end if;
    if p_expected_updated_at is null or existing.updated_at <> p_expected_updated_at then
      raise exception 'Content changed since it was opened' using errcode = '40001';
    end if;
  end if;
  incoming := jsonb_populate_record(null::public.events, p_record);
  incoming.published_at := coalesce(incoming.published_at, existing.published_at);
  if incoming.status in ('published', 'cancelled') then
    incoming.published_at := coalesce(incoming.published_at, now());
  end if;
  if p_id is null then
    insert into public.events (status, attendance_mode, starts_at, ends_at, timezone, all_day, venue_id, show_virtual_url, registration_url, registration_deadline, capacity, is_free, price_amount, currency, featured_image_url, is_featured, organizer_name, published_at, created_by, updated_by)
    values (incoming.status, incoming.attendance_mode, incoming.starts_at, incoming.ends_at, incoming.timezone, incoming.all_day, incoming.venue_id, incoming.show_virtual_url, incoming.registration_url, incoming.registration_deadline, incoming.capacity, incoming.is_free, incoming.price_amount, incoming.currency, incoming.featured_image_url, incoming.is_featured, incoming.organizer_name, incoming.published_at, auth.uid(), auth.uid()) returning id into saved_id;
  else
    update public.events set
      status = incoming.status, attendance_mode = incoming.attendance_mode, starts_at = incoming.starts_at, ends_at = incoming.ends_at, timezone = incoming.timezone, all_day = incoming.all_day, venue_id = incoming.venue_id, show_virtual_url = incoming.show_virtual_url, registration_url = incoming.registration_url, registration_deadline = incoming.registration_deadline, capacity = incoming.capacity, is_free = incoming.is_free, price_amount = incoming.price_amount, currency = incoming.currency, featured_image_url = incoming.featured_image_url, is_featured = incoming.is_featured, organizer_name = incoming.organizer_name, published_at = incoming.published_at, updated_by = auth.uid()
    where id = p_id returning id into saved_id;
  end if;
  insert into public.event_translations (event_id, locale, title, slug, excerpt, content_html, agenda_html, image_alt, seo_title, seo_description, focus_keyphrase, canonical_url, og_title, og_description, og_image_url, noindex, nofollow)
  select saved_id, t.locale, t.title, t.slug, t.excerpt, t.content_html, t.agenda_html, t.image_alt, t.seo_title, t.seo_description, t.focus_keyphrase, t.canonical_url, t.og_title, t.og_description, t.og_image_url, t.noindex, t.nofollow
  from jsonb_populate_recordset(null::public.event_translations, p_translations) as t
  on conflict (event_id, locale) do update set
    title = excluded.title, slug = excluded.slug, excerpt = excluded.excerpt, content_html = excluded.content_html, agenda_html = excluded.agenda_html, image_alt = excluded.image_alt, seo_title = excluded.seo_title, seo_description = excluded.seo_description, focus_keyphrase = excluded.focus_keyphrase, canonical_url = excluded.canonical_url, og_title = excluded.og_title, og_description = excluded.og_description, og_image_url = excluded.og_image_url, noindex = excluded.noindex, nofollow = excluded.nofollow;
  insert into public.event_private_access (event_id, virtual_url, organizer_email)
  values (saved_id, p_access->>'virtual_url', p_access->>'organizer_email')
  on conflict (event_id) do update set virtual_url = excluded.virtual_url, organizer_email = excluded.organizer_email;
  return saved_id;
end;
$$;

-- 4. save_dynamic_form() -> require forms.manage -----------------------------
create or replace function public.save_dynamic_form(
  p_id uuid,
  p_record jsonb,
  p_fields jsonb,
  p_expected_updated_at timestamptz
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id uuid;
  existing public.dynamic_forms%rowtype;
  incoming public.dynamic_forms%rowtype;
begin
  if not public.has_permission('forms.manage') then
    raise exception 'Forms management permission required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_fields) is distinct from 'array' or jsonb_array_length(p_fields) > 100 then
    raise exception 'Invalid form fields' using errcode = '23514';
  end if;
  if p_id is not null then
    select * into existing from public.dynamic_forms where id = p_id for update;
    if not found then raise exception 'Form no longer exists' using errcode = 'P0002'; end if;
    if p_expected_updated_at is null or existing.updated_at <> p_expected_updated_at then
      raise exception 'Form changed since it was opened' using errcode = '40001';
    end if;
  end if;

  incoming := jsonb_populate_record(null::public.dynamic_forms, p_record);
  if p_id is null then
    insert into public.dynamic_forms (
      slug, name, status, title_es, title_en, description_es, description_en,
      submit_label_es, submit_label_en, success_message_es, success_message_en,
      notification_emails, notification_subject, reply_to_field_key, created_by, updated_by
    ) values (
      incoming.slug, incoming.name, incoming.status, incoming.title_es, incoming.title_en,
      incoming.description_es, incoming.description_en, incoming.submit_label_es,
      incoming.submit_label_en, incoming.success_message_es, incoming.success_message_en,
      incoming.notification_emails, incoming.notification_subject, incoming.reply_to_field_key,
      auth.uid(), auth.uid()
    ) returning id into saved_id;
  else
    update public.dynamic_forms set
      slug = incoming.slug, name = incoming.name, status = incoming.status,
      title_es = incoming.title_es, title_en = incoming.title_en,
      description_es = incoming.description_es, description_en = incoming.description_en,
      submit_label_es = incoming.submit_label_es, submit_label_en = incoming.submit_label_en,
      success_message_es = incoming.success_message_es, success_message_en = incoming.success_message_en,
      notification_emails = incoming.notification_emails,
      notification_subject = incoming.notification_subject,
      reply_to_field_key = incoming.reply_to_field_key,
      updated_by = auth.uid()
    where id = p_id returning id into saved_id;
  end if;

  delete from public.dynamic_form_fields where form_id = saved_id;
  insert into public.dynamic_form_fields (
    form_id, field_key, field_type, label_es, label_en, placeholder_es, placeholder_en,
    help_text_es, help_text_en, required, options, validation, conditional_logic, sort_order, width
  )
  select
    saved_id, f.field_key, f.field_type, f.label_es, f.label_en, f.placeholder_es,
    f.placeholder_en, f.help_text_es, f.help_text_en, f.required, f.options,
    f.validation, f.conditional_logic, f.sort_order, f.width
  from jsonb_populate_recordset(null::public.dynamic_form_fields, p_fields) f;

  if incoming.reply_to_field_key is not null and not exists (
    select 1 from public.dynamic_form_fields
    where form_id = saved_id and field_key = incoming.reply_to_field_key and field_type = 'email'
  ) then
    raise exception 'Reply-to field must be an email field' using errcode = '23514';
  end if;

  return saved_id;
end;
$$;

-- 5. Content & Event table policies ------------------------------------------
drop policy if exists "Admins manage blog series" on public.blog_series;
create policy "Admins manage blog series"
on public.blog_series for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage blog series translations" on public.blog_series_translations;
create policy "Admins manage blog series translations"
on public.blog_series_translations for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage blog posts" on public.blog_posts;
create policy "Admins manage blog posts"
on public.blog_posts for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage blog translations" on public.blog_post_translations;
create policy "Admins manage blog translations"
on public.blog_post_translations for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage blog tags" on public.blog_tags;
create policy "Admins manage blog tags"
on public.blog_tags for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage blog tag translations" on public.blog_tag_translations;
create policy "Admins manage blog tag translations"
on public.blog_tag_translations for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage post tags" on public.blog_post_tags;
create policy "Admins manage post tags"
on public.blog_post_tags for all to authenticated
using (public.has_permission('content.manage'))
with check (public.has_permission('content.manage'));

drop policy if exists "Admins manage event venues" on public.event_venues;
create policy "Admins manage event venues"
on public.event_venues for all to authenticated
using (public.has_permission('events.manage'))
with check (public.has_permission('events.manage'));

drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events"
on public.events for all to authenticated
using (public.has_permission('events.manage'))
with check (public.has_permission('events.manage'));

drop policy if exists "Admins manage private event access" on public.event_private_access;
create policy "Admins manage private event access"
on public.event_private_access for all to authenticated
using (public.has_permission('events.manage'))
with check (public.has_permission('events.manage'));

drop policy if exists "Admins manage event translations" on public.event_translations;
create policy "Admins manage event translations"
on public.event_translations for all to authenticated
using (public.has_permission('events.manage'))
with check (public.has_permission('events.manage'));

drop policy if exists "Admins manage event recordings" on public.event_recordings;
create policy "Admins manage event recordings"
on public.event_recordings for all to authenticated
using (public.has_permission('events.manage'))
with check (public.has_permission('events.manage'));

-- 6. Organization member & invitation admin branches -> members.manage -------
drop policy if exists "Owners and admins remove members" on public.organization_members;
create policy "Owners and admins remove members"
on public.organization_members for delete to authenticated
using (
  (public.organization_role_of(organization_id) = 'owner' and user_id <> auth.uid())
  or public.has_permission('members.manage')
);

drop policy if exists "Owners and admins read invitations" on public.organization_invitations;
create policy "Owners and admins read invitations"
on public.organization_invitations for select to authenticated
using (
  public.organization_role_of(organization_id) = 'owner'
  or public.has_permission('members.manage')
);

drop policy if exists "Owners and admins revoke invitations" on public.organization_invitations;
create policy "Owners and admins revoke invitations"
on public.organization_invitations for delete to authenticated
using (
  public.organization_role_of(organization_id) = 'owner'
  or public.has_permission('members.manage')
);

-- 7. Storage bucket 'content-media' -> content.manage or events.manage -------
drop policy if exists "Admins read content media" on storage.objects;
create policy "Admins read content media"
on storage.objects for select to authenticated
using (
  bucket_id = 'content-media'
  and (public.has_permission('content.manage') or public.has_permission('events.manage'))
);

drop policy if exists "Admins upload content media" on storage.objects;
create policy "Admins upload content media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'content-media'
  and (public.has_permission('content.manage') or public.has_permission('events.manage'))
);

drop policy if exists "Admins update content media" on storage.objects;
create policy "Admins update content media"
on storage.objects for update to authenticated
using (
  bucket_id = 'content-media'
  and (public.has_permission('content.manage') or public.has_permission('events.manage'))
)
with check (
  bucket_id = 'content-media'
  and (public.has_permission('content.manage') or public.has_permission('events.manage'))
);

drop policy if exists "Admins delete content media" on storage.objects;
create policy "Admins delete content media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'content-media'
  and (public.has_permission('content.manage') or public.has_permission('events.manage'))
);
