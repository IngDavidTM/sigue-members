export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AppRole = 'user' | 'admin';
export type ContentStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type CommentStatus = 'pending' | 'approved' | 'spam' | 'rejected';
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'archived';
export type EventAttendanceMode = 'in_person' | 'virtual' | 'hybrid';
export type ContentLocale = 'es' | 'en';
export type DynamicFormStatus = 'draft' | 'published' | 'archived';
export type DynamicFormFieldType =
  | 'short_text' | 'long_text' | 'email' | 'phone' | 'number' | 'date' | 'url'
  | 'select' | 'multiselect' | 'radio' | 'checkbox' | 'consent';
export type DynamicFormSubmissionStatus = 'new' | 'read' | 'archived' | 'spam';
export type DynamicFormNotificationStatus = 'pending' | 'sent' | 'failed';

type TableDefinition<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type RbacRoleCategory = 'admin' | 'staff' | 'member';
export type UserInvitationDeliveryStatus = 'pending' | 'sent' | 'manual' | 'failed';

export type RbacRoleRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: RbacRoleCategory;
  permissions: string[];
  is_system: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type UserInvitationRow = {
  id: string;
  email: string;
  full_name: string | null;
  rbac_role_id: string;
  token_hash: string;
  custom_message: string | null;
  invited_by: string | null;
  delivery_status: UserInvitationDeliveryStatus;
  delivery_error: string | null;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: AppRole;
  rbac_role_id: string | null;
  created_at: string;
  updated_at: string;
};

export type BlogSeriesRow = {
  id: string;
  parent_id: string | null;
  code: string;
  sort_order: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type BlogSeriesTranslationRow = {
  series_id: string;
  locale: ContentLocale;
  name: string;
  slug: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
};

export type BlogPostRow = {
  id: string;
  series_id: string | null;
  status: ContentStatus;
  featured_image_url: string | null;
  author_name: string;
  is_featured: boolean;
  allow_comments: boolean;
  reading_time_minutes: number;
  published_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type BlogPostTranslationRow = {
  post_id: string;
  locale: ContentLocale;
  title: string;
  slug: string;
  excerpt: string | null;
  content_html: string;
  image_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  focus_keyphrase: string | null;
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  noindex: boolean;
  nofollow: boolean;
  schema_type: 'Article' | 'BlogPosting' | 'NewsArticle';
};

export type BlogTagRow = {
  id: string;
  code: string;
  created_at: string;
};

export type BlogTagTranslationRow = {
  tag_id: string;
  locale: ContentLocale;
  name: string;
  slug: string;
};

export type BlogPostTagRow = {
  post_id: string;
  tag_id: string;
};

export type BlogCommentRow = {
  id: string;
  post_id: string;
  parent_id: string | null;
  locale: ContentLocale;
  author_name: string;
  author_email: string;
  author_website: string | null;
  content: string;
  status: CommentStatus;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ApprovedBlogCommentRow = Pick<
  BlogCommentRow,
  'id' | 'post_id' | 'parent_id' | 'locale' | 'author_name' | 'author_website' | 'content' | 'created_at'
>;

export type EventVenueRow = {
  id: string;
  name: string;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
  map_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EventRow = {
  id: string;
  status: EventStatus;
  attendance_mode: EventAttendanceMode;
  starts_at: string;
  ends_at: string;
  timezone: string;
  all_day: boolean;
  venue_id: string | null;
  show_virtual_url: boolean;
  registration_url: string | null;
  registration_deadline: string | null;
  capacity: number | null;
  is_free: boolean;
  price_amount: number | null;
  currency: string;
  featured_image_url: string | null;
  is_featured: boolean;
  organizer_name: string | null;
  published_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EventPrivateAccessRow = {
  event_id: string;
  virtual_url: string | null;
  organizer_email: string | null;
  updated_at: string;
};

export type PublicEventAccessRow = Pick<EventPrivateAccessRow, 'event_id' | 'virtual_url'>;

export type SigueAxis = 'servir' | 'impactar' | 'guiar' | 'unir' | 'equipar';

export type RecordingMaterial = { label: string; url: string };

export type EventRecordingRow = {
  event_id: string;
  video_url: string;
  sigue_axis: SigueAxis | null;
  summary_es_html: string;
  summary_en_html: string;
  materials: RecordingMaterial[];
  is_published: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type PublicEventRecordingRow = Pick<EventRecordingRow, 'event_id' | 'sigue_axis'>;

export type OrganizationStatus = 'draft' | 'submitted' | 'changes_requested' | 'approved';
export type OrganizationRole = 'owner' | 'editor' | 'viewer';

export type OrganizationRow = {
  id: string;
  name: string;
  legal_name: string | null;
  entity_type: string | null;
  country: string | null;
  city: string | null;
  founded_year: number | null;
  tax_id: string | null;
  website: string | null;
  social_url: string | null;
  mission: string | null;
  vision: string | null;
  causes: string[];
  populations: string | null;
  regions: string | null;
  beneficiaries_range: string | null;
  paid_staff_range: string | null;
  volunteers_range: string | null;
  has_board: boolean | null;
  board_size: number | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  annual_budget_range: string | null;
  budget_currency: string;
  income_mix: Record<string, number>;
  expense_programs_pct: number | null;
  expense_admin_pct: number | null;
  expense_fundraising_pct: number | null;
  has_financial_statements: boolean | null;
  has_external_audit: boolean | null;
  directory_visible?: boolean;
  directory_axis?: SigueAxis | null;
  directory_summary?: string | null;
  directory_collaboration?: string | null;
  directory_show_contact?: boolean;
  status: OrganizationStatus;
  data_consent_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  review_message: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type DirectoryOrganizationRow = {
  id: string;
  name: string;
  entity_type: string | null;
  country: string | null;
  city: string | null;
  website: string | null;
  social_url: string | null;
  mission: string | null;
  causes: string[];
  populations: string | null;
  regions: string | null;
  directory_axis: SigueAxis | null;
  directory_summary: string | null;
  directory_collaboration: string | null;
  contact_name: string | null;
  contact_email: string | null;
};

export type OrganizationEditableFields = Partial<Omit<OrganizationRow,
  'id' | 'status' | 'data_consent_at' | 'submitted_at' | 'reviewed_at' | 'reviewed_by' | 'review_message' | 'created_by' | 'created_at' | 'updated_at'>>;

export type OrganizationMemberRow = {
  organization_id: string;
  user_id: string;
  role: OrganizationRole;
  created_at: string;
};

export type OrganizationInvitationRow = {
  id: string;
  organization_id: string;
  email: string;
  role: OrganizationRole;
  invited_by: string | null;
  expires_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  created_at: string;
};

export type OrganizationNoteRow = {
  id: string;
  organization_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
};

export type ProjectStatus = 'idea' | 'active' | 'paused' | 'completed';
export type ExpenseCategory = 'programs' | 'admin' | 'fundraising';

export type OrganizationProjectRow = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  sigue_axis: SigueAxis | null;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  budget: number | null;
  beneficiaries_target: number | null;
  beneficiaries_actual: number | null;
  indicator_name: string | null;
  indicator_unit: string | null;
  indicator_baseline: number | null;
  indicator_target: number | null;
  indicator_current: number | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
export type OrganizationProjectFields = Omit<OrganizationProjectRow, 'id' | 'organization_id' | 'created_by' | 'created_at' | 'updated_at'>;

export type OrganizationFinanceYearRow = {
  organization_id: string;
  year: number;
  budget_total: number | null;
  income: Record<string, number>;
  expense_programs: number | null;
  expense_admin: number | null;
  expense_fundraising: number | null;
  reserves: number | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
export type OrganizationFinanceYearFields = Omit<OrganizationFinanceYearRow, 'organization_id' | 'year' | 'created_by' | 'created_at' | 'updated_at'>;

export type OrganizationExpenseRow = {
  id: string;
  organization_id: string;
  project_id: string | null;
  spent_on: string;
  amount: number;
  category: ExpenseCategory;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};
export type OrganizationExpenseFields = Pick<OrganizationExpenseRow, 'project_id' | 'spent_on' | 'amount' | 'category' | 'description'>;

export type OrganizationDiagnosticRow = {
  id: string;
  organization_id: string;
  version: string;
  answers: Record<string, number>;
  scores: Partial<Record<SigueAxis, number>>;
  overall: number | null;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type OrganizationChangeLogRow = {
  id: number;
  organization_id: string;
  table_name: string;
  record_id: string;
  action: 'insert' | 'update' | 'delete';
  changes: Json;
  changed_by: string | null;
  changed_at: string;
};

export type EventTranslationRow = {
  event_id: string;
  locale: ContentLocale;
  title: string;
  slug: string;
  excerpt: string | null;
  content_html: string;
  agenda_html: string | null;
  image_alt: string | null;
  seo_title: string | null;
  seo_description: string | null;
  focus_keyphrase: string | null;
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image_url: string | null;
  noindex: boolean;
  nofollow: boolean;
};

export type DynamicFormRow = {
  id: string;
  slug: string;
  name: string;
  status: DynamicFormStatus;
  title_es: string;
  title_en: string;
  description_es: string | null;
  description_en: string | null;
  submit_label_es: string;
  submit_label_en: string;
  success_message_es: string;
  success_message_en: string;
  notification_emails: string[];
  notification_subject: string | null;
  reply_to_field_key: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

// A published form as public pages receive it: only visitor-facing columns.
export type PublishedDynamicForm = PublicDynamicForm;

export type PublicDynamicForm = {
  form: Pick<DynamicFormRow, 'id' | 'slug' | 'title_es' | 'title_en' | 'description_es' | 'description_en' | 'submit_label_es' | 'submit_label_en'>;
  fields: DynamicFormFieldRow[];
};

export type DynamicFormFieldRow = {
  id: string;
  form_id: string;
  field_key: string;
  field_type: DynamicFormFieldType;
  label_es: string;
  label_en: string;
  placeholder_es: string | null;
  placeholder_en: string | null;
  help_text_es: string | null;
  help_text_en: string | null;
  required: boolean;
  options: Json;
  validation: Json;
  conditional_logic: Json | null;
  sort_order: number;
  width: 25 | 50 | 75 | 100;
  created_at: string;
  updated_at: string;
};

export type DynamicFormSubmissionRow = {
  id: string;
  form_id: string;
  locale: ContentLocale;
  status: DynamicFormSubmissionStatus;
  answers: Json;
  source_path: string | null;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type LegacyContentSourceRow = {
  id: string;
  source_system: string;
  source_kind: 'blog' | 'event' | 'media' | 'tag' | 'comment';
  source_id: string;
  source_url: string;
  target_table: 'blog_posts' | 'events' | 'storage.objects' | 'blog_tags' | 'blog_comments';
  target_id: string;
  checksum: string;
  source_payload: Json | null;
  imported_at: string;
};

export type DynamicFormNotificationRow = {
  id: string;
  submission_id: string;
  recipients: string[];
  subject: string;
  status: DynamicFormNotificationStatus;
  attempts: number;
  provider_id: string | null;
  last_error: string | null;
  attempted_at: string | null;
  sent_at: string | null;
  created_at: string;
};

export type DynamicFormSubmissionAttemptRow = {
  id: number;
  form_id: string;
  request_fingerprint: string;
  created_at: string;
};

export type SitePageViewRow = {
  id: number;
  viewed_at: string;
  path: string;
  locale: ContentLocale | null;
  referrer_host: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device_type: 'desktop' | 'mobile' | 'tablet';
  country: string | null;
  visitor_hash: string;
  is_member: boolean;
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<ProfileRow, {
        id: string;
        email?: string | null;
        full_name?: string | null;
        role?: AppRole;
        rbac_role_id?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      rbac_roles: TableDefinition<RbacRoleRow, {
        id?: string;
        slug: string;
        name: string;
        description?: string;
        category: RbacRoleCategory;
        permissions?: string[];
        is_system?: boolean;
        created_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      user_invitations: TableDefinition<UserInvitationRow, {
        id?: string;
        email: string;
        full_name?: string | null;
        rbac_role_id: string;
        token_hash: string;
        custom_message?: string | null;
        invited_by?: string | null;
        delivery_status?: UserInvitationDeliveryStatus;
        delivery_error?: string | null;
        expires_at?: string;
        accepted_at?: string | null;
        accepted_by?: string | null;
        revoked_at?: string | null;
        created_at?: string;
      }>;
      blog_series: TableDefinition<BlogSeriesRow, {
        id?: string;
        parent_id?: string | null;
        code: string;
        sort_order?: number;
        created_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      blog_series_translations: TableDefinition<BlogSeriesTranslationRow, {
        series_id: string;
        locale: ContentLocale;
        name: string;
        slug: string;
        description?: string | null;
        seo_title?: string | null;
        seo_description?: string | null;
      }>;
      blog_posts: TableDefinition<BlogPostRow, {
        id?: string;
        series_id?: string | null;
        status?: ContentStatus;
        featured_image_url?: string | null;
        author_name?: string;
        is_featured?: boolean;
        allow_comments?: boolean;
        reading_time_minutes?: number;
        published_at?: string | null;
        created_by?: string | null;
        updated_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      blog_post_translations: TableDefinition<BlogPostTranslationRow, {
        post_id: string;
        locale: ContentLocale;
        title: string;
        slug: string;
        excerpt?: string | null;
        content_html?: string;
        image_alt?: string | null;
        seo_title?: string | null;
        seo_description?: string | null;
        focus_keyphrase?: string | null;
        canonical_url?: string | null;
        og_title?: string | null;
        og_description?: string | null;
        og_image_url?: string | null;
        noindex?: boolean;
        nofollow?: boolean;
        schema_type?: 'Article' | 'BlogPosting' | 'NewsArticle';
      }>;
      blog_tags: TableDefinition<BlogTagRow, {
        id?: string;
        code: string;
        created_at?: string;
      }>;
      blog_tag_translations: TableDefinition<BlogTagTranslationRow, {
        tag_id: string;
        locale: ContentLocale;
        name: string;
        slug: string;
      }>;
      blog_post_tags: TableDefinition<BlogPostTagRow, BlogPostTagRow>;
      blog_comments: TableDefinition<BlogCommentRow, {
        id?: string;
        post_id: string;
        parent_id?: string | null;
        locale?: ContentLocale;
        author_name: string;
        author_email: string;
        author_website?: string | null;
        content: string;
        status?: CommentStatus;
        moderated_by?: string | null;
        moderated_at?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      event_venues: TableDefinition<EventVenueRow, {
        id?: string;
        name: string;
        address_line_1?: string | null;
        address_line_2?: string | null;
        city?: string | null;
        region?: string | null;
        country?: string | null;
        postal_code?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        map_url?: string | null;
        created_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      events: TableDefinition<EventRow, {
        id?: string;
        status?: EventStatus;
        attendance_mode?: EventAttendanceMode;
        starts_at: string;
        ends_at: string;
        timezone?: string;
        all_day?: boolean;
        venue_id?: string | null;
        show_virtual_url?: boolean;
        registration_url?: string | null;
        registration_deadline?: string | null;
        capacity?: number | null;
        is_free?: boolean;
        price_amount?: number | null;
        currency?: string;
        featured_image_url?: string | null;
        is_featured?: boolean;
        organizer_name?: string | null;
        published_at?: string | null;
        created_by?: string | null;
        updated_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      event_private_access: TableDefinition<EventPrivateAccessRow, {
        event_id: string;
        virtual_url?: string | null;
        organizer_email?: string | null;
        updated_at?: string;
      }>;
      event_recordings: TableDefinition<EventRecordingRow, {
        event_id: string;
        video_url: string;
        sigue_axis?: SigueAxis | null;
        summary_es_html?: string;
        summary_en_html?: string;
        materials?: RecordingMaterial[];
        is_published?: boolean;
        created_by?: string | null;
        updated_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      organizations: TableDefinition<OrganizationRow, OrganizationEditableFields & { name: string }, OrganizationEditableFields>;
      organization_members: TableDefinition<OrganizationMemberRow, OrganizationMemberRow>;
      organization_invitations: TableDefinition<OrganizationInvitationRow, never>;
      organization_notes: TableDefinition<OrganizationNoteRow, { organization_id: string; author_id?: string | null; body: string }>;
      organization_projects: TableDefinition<OrganizationProjectRow, Partial<OrganizationProjectFields> & { organization_id: string; name: string }, Partial<OrganizationProjectFields>>;
      organization_finance_years: TableDefinition<OrganizationFinanceYearRow, Partial<OrganizationFinanceYearFields> & { organization_id: string; year: number }, Partial<OrganizationFinanceYearFields>>;
      organization_expenses: TableDefinition<OrganizationExpenseRow, OrganizationExpenseFields & { organization_id: string }, Partial<OrganizationExpenseFields>>;
      organization_diagnostics: TableDefinition<OrganizationDiagnosticRow, { organization_id: string; version: string; answers?: Record<string, number>; completed_at?: string | null }, { answers?: Record<string, number>; completed_at?: string | null }>;
      organization_change_log: TableDefinition<OrganizationChangeLogRow, never>;
      event_translations: TableDefinition<EventTranslationRow, {
        event_id: string;
        locale: ContentLocale;
        title: string;
        slug: string;
        excerpt?: string | null;
        content_html?: string;
        agenda_html?: string | null;
        image_alt?: string | null;
        seo_title?: string | null;
        seo_description?: string | null;
        focus_keyphrase?: string | null;
        canonical_url?: string | null;
        og_title?: string | null;
        og_description?: string | null;
        og_image_url?: string | null;
        noindex?: boolean;
        nofollow?: boolean;
      }>;
      dynamic_forms: TableDefinition<DynamicFormRow, {
        id?: string;
        slug: string;
        name: string;
        status?: DynamicFormStatus;
        title_es: string;
        title_en: string;
        description_es?: string | null;
        description_en?: string | null;
        submit_label_es?: string;
        submit_label_en?: string;
        success_message_es?: string;
        success_message_en?: string;
        notification_emails?: string[];
        notification_subject?: string | null;
        reply_to_field_key?: string | null;
        created_by?: string | null;
        updated_by?: string | null;
        created_at?: string;
        updated_at?: string;
      }>;
      dynamic_form_fields: TableDefinition<DynamicFormFieldRow, {
        id?: string;
        form_id: string;
        field_key: string;
        field_type: DynamicFormFieldType;
        label_es: string;
        label_en: string;
        placeholder_es?: string | null;
        placeholder_en?: string | null;
        help_text_es?: string | null;
        help_text_en?: string | null;
        required?: boolean;
        options?: Json;
        validation?: Json;
        conditional_logic?: Json | null;
        sort_order?: number;
        width?: 25 | 50 | 75 | 100;
        created_at?: string;
        updated_at?: string;
      }>;
      dynamic_form_submissions: TableDefinition<DynamicFormSubmissionRow, {
        id?: string;
        form_id: string;
        locale: ContentLocale;
        status?: DynamicFormSubmissionStatus;
        answers: Json;
        source_path?: string | null;
        admin_notes?: string | null;
        reviewed_by?: string | null;
        reviewed_at?: string | null;
        created_at?: string;
      }>;
      legacy_content_sources: TableDefinition<LegacyContentSourceRow, {
        id?: string;
        source_system?: string;
        source_kind: 'blog' | 'event' | 'media' | 'tag' | 'comment';
        source_id: string;
        source_url: string;
        target_table: 'blog_posts' | 'events' | 'storage.objects' | 'blog_tags' | 'blog_comments';
        target_id: string;
        checksum: string;
        source_payload?: Json | null;
        imported_at?: string;
      }>;
      dynamic_form_notifications: TableDefinition<DynamicFormNotificationRow, {
        id?: string;
        submission_id: string;
        recipients: string[];
        subject: string;
        status?: DynamicFormNotificationStatus;
        attempts?: number;
        provider_id?: string | null;
        last_error?: string | null;
        attempted_at?: string | null;
        sent_at?: string | null;
        created_at?: string;
      }>;
      dynamic_form_submission_attempts: TableDefinition<DynamicFormSubmissionAttemptRow, {
        id?: number;
        form_id: string;
        request_fingerprint: string;
        created_at?: string;
      }>;
      site_page_views: TableDefinition<SitePageViewRow, never, never>;
    };
    Views: {
      approved_blog_comments: {
        Row: ApprovedBlogCommentRow;
        Relationships: [];
      };
      public_event_access: {
        Row: PublicEventAccessRow;
        Relationships: [];
      };
      public_event_recordings: {
        Row: PublicEventRecordingRow;
        Relationships: [];
      };
    };
    Functions: {
      save_blog_content: {
        Args: { p_id: string | null; p_record: Json; p_translations: Json; p_expected_updated_at: string | null; p_tag_ids: string[] };
        Returns: string;
      };
      create_organization: { Args: { p_name: string }; Returns: string };
      submit_organization: { Args: { p_organization_id: string }; Returns: undefined };
      review_organization: { Args: { p_organization_id: string; p_status: OrganizationStatus; p_message: string | null }; Returns: undefined };
      create_organization_invitation: { Args: { p_organization_id: string; p_email: string; p_role: OrganizationRole }; Returns: string };
      accept_organization_invitation: { Args: { p_token: string }; Returns: string };
      list_member_directory: { Args: Record<PropertyKey, never>; Returns: DirectoryOrganizationRow[] };
      save_event_content: {
        Args: { p_id: string | null; p_record: Json; p_translations: Json; p_expected_updated_at: string | null; p_access: Json };
        Returns: string;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      has_permission: {
        Args: { p_permission: string };
        Returns: boolean;
      };
      submit_blog_comment: {
        Args: {
          p_post_id: string;
          p_parent_id: string | null;
          p_locale: string;
          p_author_name: string;
          p_author_email: string;
          p_author_website: string | null;
          p_content: string;
        };
        Returns: string;
      };
      submit_dynamic_form: {
        Args: { p_slug: string; p_locale: string; p_answers: Json; p_source_path: string | null; p_request_fingerprint: string };
        Returns: string;
      };
      save_dynamic_form: {
        Args: { p_id: string | null; p_record: Json; p_fields: Json; p_expected_updated_at: string | null };
        Returns: string;
      };
      record_page_view: {
        Args: {
          p_path: string;
          p_locale: string | null;
          p_referrer_host: string | null;
          p_utm_source: string | null;
          p_utm_medium: string | null;
          p_utm_campaign: string | null;
          p_device_type: string;
          p_country: string | null;
          p_visitor_hash: string;
          p_is_member?: boolean;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: AppRole;
      content_status: ContentStatus;
      comment_status: CommentStatus;
      event_status: EventStatus;
      event_attendance_mode: EventAttendanceMode;
      organization_status: OrganizationStatus;
      organization_role: OrganizationRole;
    };
    CompositeTypes: Record<PropertyKey, never>;
  };
}
