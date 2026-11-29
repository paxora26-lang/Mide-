/**
 * Complete Supabase PostgreSQL Entity Relationship Types (22 Tables)
 * for Davi Arraes / LUMEN Photography Portfolio, CRM, Email Automation, Live Chat & CMS
 */

export type ProjectCategory = string;

export type PublicationStatus = 'draft' | 'published' | 'archived';

export type PhotographyInterest =
  | 'Commercial'
  | 'Product'
  | 'Products'
  | 'Fashion'
  | 'Wedding'
  | 'Weddings'
  | 'Portrait'
  | 'Portraits'
  | 'Event'
  | 'Events'
  | 'Lifestyle'
  | 'Custom'
  | 'General'
  | 'Wedding Photography'
  | 'Portrait Photography'
  | 'Event Photography'
  | 'Fashion Photography'
  | 'Commercial Photography'
  | 'Product Photography'
  | 'Food & Gastronomy'
  | 'Architecture'
  | 'Not Sure Yet';

export type CRMLeadStatus =
  | 'New'
  | 'Contacted'
  | 'Interested'
  | 'Quoted'
  | 'Booked'
  | 'Completed'
  | 'Closed';

// 1. site_settings (100% CMS-editable public & automation settings)
export interface SiteSettings {
  id: string;
  brand_name: string;
  tagline?: string;
  creator_name: string;
  creator_role: string;
  location: string;
  coordinates?: string;
  availability_status: string;
  logo_url?: string;
  logo_light_url?: string;
  logo_dark_url?: string;
  favicon_url?: string;
  // Header / Navbar editable fields
  navbar_cta_label?: string;
  navbar_guide_label?: string;
  navbar_show_guide_button?: boolean;
  navbar_show_availability?: boolean;
  // Hero text, image & picture overlay cards
  hero_headline_prefix: string;
  hero_headline_highlight: string;
  hero_headline_suffix?: string;
  hero_subtitle: string;
  hero_image_url: string;
  hero_mobile_image_url?: string;
  hero_cta_primary_label?: string;
  hero_cta_secondary_label?: string;
  hero_primary_cta_text?: string;
  hero_primary_cta_url?: string;
  hero_secondary_cta_text?: string;
  hero_secondary_cta_url?: string;
  hero_show_stamp?: boolean;
  hero_stamp_text?: string;
  hero_show_floating_cards?: boolean;
  hero_show_card_1?: boolean;
  hero_card_1_title?: string;
  hero_card_1_subtitle?: string;
  hero_card_2_title?: string;
  hero_card_2_subtitle?: string;
  hero_card_3_title?: string;
  hero_card_3_subtitle?: string;
  hero_show_featured_case?: boolean;
  hero_featured_badge_label?: string;
  marquee_items?: string[];
  // About text, image & picture overlay cards
  studio_image_url: string;
  about_image_url?: string;
  about_headline: string;
  about_bio: string;
  about_experience_years: number;
  about_completed_projects: number;
  about_satisfaction_rate: number;
  about_packaging_count?: number;
  about_awards_count: number;
  about_show_image_cards?: boolean;
  about_show_stats?: boolean;
  about_image_badge_text?: string;
  about_card_subtitle?: string;
  about_signature_role?: string;
  // FAQ section heading fields
  faq_headline_prefix?: string;
  faq_headline_highlight?: string;
  faq_subtitle?: string;
  cta_banner_badge?: string;
  cta_banner_headline?: string;
  cta_banner_subtext?: string;
  cta_banner_subheadline?: string;
  cta_banner_button_label?: string;
  cta_banner_button_text?: string;
  announcement_banner_enabled?: boolean;
  announcement_banner_text?: string;
  announcement_enabled?: boolean;
  announcement_text?: string;
  contact_email: string;
  contact_phone?: string;
  contact_whatsapp: string;
  contact_instagram: string;
  contact_location_text: string;
  // Footer editable fields
  footer_logo_url?: string;
  footer_watermark_text?: string;
  footer_tagline?: string;
  footer_copyright_text?: string;
  footer_credit_text?: string;
  footer_show_watermark?: boolean;
  footer_show_guide_button?: boolean;
  social_links?: Record<string, string>;
  currency_symbol: string;
  seo_title: string;
  seo_description: string;
  seo_og_image: string;
  og_image?: string;
  section_order: string[];
  // First-Visit Email Capture & Welcome Email Template Settings
  email_capture_enabled?: boolean;
  email_capture_headline?: string;
  email_capture_subtext?: string;
  email_capture_delay_seconds?: number;
  welcome_email_subject?: string;
  welcome_email_heading?: string;
  welcome_email_body?: string;
  welcome_email_cta_label?: string;
  welcome_email_cta_text?: string;
  welcome_email_cta_url?: string;
  // WhatsApp Click-to-Chat Settings (CMS-editable number & default prefilled message)
  whatsapp_button_enabled?: boolean;
  whatsapp_number?: string;
  whatsapp_default_message?: string;
  chat_widget_enabled?: boolean;
  chat_welcome_message?: string;
  chat_offline_message?: string;
  chat_owner_name?: string;
  chat_business_hours?: string;
  chat_owner_whatsapp?: string;
  // Interactive 3D Character Scroll Animations (CMS-managed & persisted in Supabase)
  character_animations?: CharacterAnimationsSettings;
  updated_at: string;
}

export type CharacterPageId =
  | 'all'
  | 'home'
  | 'about'
  | 'portfolio'
  | 'services'
  | 'packages'
  | 'contact';

export type CharacterSectionId =
  | 'hero'
  | 'about'
  | 'services'
  | 'portfolio_featured'
  | 'portfolio_edge'
  | 'pricing'
  | 'cta_banner'
  | 'contact';

export type CharacterHidingPosition =
  | 'top'
  | 'top-left'
  | 'top-right'
  | 'left'
  | 'right'
  | 'bottom-right';

export type CharacterRevealDirection = 'up' | 'down' | 'left' | 'right';

export type CharacterAnimationType =
  | 'peek-top'
  | 'slide-side'
  | 'tilt-observe'
  | 'gentle-bounce'
  | 'upper-reveal'
  | 'hover-glide';

export type CharacterAnimationSpeed = 'slow' | 'normal' | 'snappy';

export interface CharacterMascotConfig {
  id: string;
  name: string;
  image_url: string;
  fallback_image_url?: string;
  page: CharacterPageId;
  section: CharacterSectionId;
  hiding_position: CharacterHidingPosition;
  reveal_direction: CharacterRevealDirection;
  animation_type: CharacterAnimationType;
  size: number;
  mobile_size?: number;
  speed: CharacterAnimationSpeed;
  duration: number;
  delay: number;
  reveal_distance: number;
  rotation: number;
  viewport_threshold: number;
  enabled: boolean;
  desktop_visible: boolean;
  mobile_visible: boolean;
}

export interface CharacterAnimationsSettings {
  global_enabled: boolean;
  characters: CharacterMascotConfig[];
}

// 2. theme_settings (includes CMS Motion Settings)
export type MotionIntensity = 'subtle' | 'standard' | 'cinematic';
export type SectionRevealPreset = 'fade-up' | 'mask-reveal' | 'spring';
export type HeroEntrancePreset = 'cinematic' | 'editorial' | 'minimal';
export type PortfolioTransitionPreset = 'shared-layout' | 'crossfade' | 'zoom';

export interface ThemeSettings {
  id: string;
  background_primary: string;   // #090A08
  background_secondary: string; // #151813
  card_surface: string;         // #20231E
  text_primary: string;         // #F6F7F3
  text_muted: string;           // #A0A49B
  accent_primary: string;       // #C5FF3D
  bg_primary?: string;
  bg_secondary?: string;
  accent_color?: string;
  font_display: string;         // Syne
  font_body: string;            // Plus Jakarta Sans
  font_sans?: string;
  button_style: 'pill' | 'rounded' | 'sharp';
  button_radius?: string;
  card_radius: string;          // 1.5rem
  spacing_preset: 'editorial-comfortable' | 'compact' | 'spacious';
  motion_enabled?: boolean;
  motion_intensity?: MotionIntensity;
  section_reveal_preset?: SectionRevealPreset;
  hero_entrance_preset?: HeroEntrancePreset;
  portfolio_transition_preset?: PortfolioTransitionPreset;
  marquee_enabled?: boolean;
  parallax_enabled?: boolean;
  updated_at: string;
}

// 3. navigation_items
export interface NavigationItem {
  id: string;
  label: string;
  url: string;
  position: number;
  visibility: boolean;
  is_cta?: boolean;
  created_at: string;
  updated_at?: string;
}

// 4. pages
export interface PageRecord {
  id: string;
  title: string;
  slug: string;
  seo_title: string;
  seo_description: string;
  seo_og_image?: string;
  publication_status: PublicationStatus;
  created_at: string;
  updated_at: string;
}

// 5. page_sections
export interface PageSectionRecord {
  id: string;
  page_id: string;
  section_type: string;
  position: number;
  enabled: boolean;
  content_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// 6. media_assets
export interface MediaAsset {
  id: string;
  storage_path: string;
  url: string;
  alt_text: string;
  width: number;
  height: number;
  file_size_bytes: number;
  mime_type?: string;
  tags: string[];
  folder: string;
  is_private?: boolean;
  created_at: string;
}

// 7. portfolio_categories
export interface PortfolioCategoryRecord {
  id: string;
  name: string;
  slug: string;
  description?: string;
  cover_image?: string;
  sort_order: number;
  visibility: boolean;
  created_at: string;
  updated_at?: string;
}

// 8. portfolio_projects
export interface PortfolioItem {
  id: string;
  slug: string;
  title: string;
  category_id?: string;
  category: ProjectCategory;
  client: string;
  year: number;
  project_date?: string;
  cover_image: string;
  gallery_images: string[];
  summary: string;
  description: string;
  deliverables: string[];
  metrics_badge?: string;
  camera_gear?: string;
  status?: PublicationStatus;
  featured: boolean;
  seo_title?: string;
  seo_description?: string;
  order_index: number;
  published: boolean;
  created_at: string;
  updated_at?: string;
}

// 9. portfolio_project_images
export interface PortfolioProjectImage {
  id: string;
  project_id: string;
  asset_id?: string;
  image_url: string;
  caption: string;
  alt_text: string;
  sort_order: number;
  created_at: string;
}

// 10. services
export interface ServiceItem {
  id: string;
  number_code: string;
  title: string;
  description: string;
  deliverables_summary: string;
  icon?: string;
  image_url?: string;
  features?: string[];
  tags: string[];
  turnaround_weeks: string;
  starting_price: number;
  order_index: number;
  visibility?: boolean;
  published: boolean;
  created_at: string;
}

// 11. packages
export interface PackageItem {
  id: string;
  name: string;
  category?: string;
  subtitle?: string;
  timeframe_label: string;
  duration?: string;
  price: number;
  currency?: string;
  installments_label: string;
  cash_discount_label?: string;
  features: string[];
  is_popular: boolean;
  highlight?: boolean;
  cta_text: string;
  order_index: number;
  published: boolean;
  created_at: string;
}

// 12. testimonials
export interface TestimonialItem {
  id: string;
  quote: string;
  client_name: string;
  client_role: string;
  client_company: string;
  photo_url?: string;
  rating: number;
  category_tag: string;
  avatar_initials: string;
  consent_status?: boolean;
  order_index: number;
  visibility?: boolean;
  published: boolean;
  created_at: string;
}

// 13. faqs
export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  order_index: number;
  visibility?: boolean;
  published: boolean;
  created_at: string;
}

// 14. inquiries
export interface ProjectEnquiry {
  id: string;
  client_name: string;
  client_email: string;
  phone?: string;
  session_type?: string;
  project_type: string;
  date_preference?: string;
  budget_range: string;
  message: string;
  status: 'new' | 'contacted' | 'booked' | 'archived';
  created_at: string;
}

// 15. bookings
export interface BookingRecord {
  id: string;
  client_reference: string;
  client_email: string;
  service_id?: string;
  service_name: string;
  package_name?: string;
  requested_date: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  notes: string;
  created_at: string;
  updated_at?: string;
}

// 16. site_statistics
export interface SiteStatistic {
  id: string;
  label: string;
  value: string;
  prefix?: string;
  suffix?: string;
  highlight_suffix?: boolean;
  order_index: number;
  visibility: boolean;
  created_at: string;
}

// 17. admin_audit_logs
export interface AdminAuditLog {
  id: string;
  actor: string;
  action: string;
  table_name: string;
  record_id: string;
  details?: Record<string, unknown>;
  created_at: string;
}

// 18. content_revisions
export interface ContentRevision {
  id: string;
  entity: string;
  record_id: string;
  snapshot: unknown;
  editor: string;
  summary: string;
  created_at: string;
}

// 19. email_subscribers (Phase 6 & 7: First-Visit Email Capture & Consent)
export interface EmailSubscriber {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  photography_interest: PhotographyInterest;
  package_interest?: string;
  preferred_session_date?: string;
  consent_granted: boolean;
  consent_timestamp: string;
  consent_notice_version: string;
  unsubscribed: boolean;
  unsubscribed_at?: string;
  source:
    | 'first_visit_modal'
    | 'footer_newsletter'
    | 'contact_form'
    | 'booking_modal'
    | 'live_chat'
    | 'contact_opt_in'
    | 'booking_opt_in';
  welcome_email_status: 'queued' | 'sent' | 'failed';
  welcome_email_sent_at?: string;
  created_at: string;
  updated_at: string;
}

// 20. email_delivery_logs (Phase 7: Automated Welcome Emails & Queue Tracking)
export interface EmailDeliveryLog {
  id: string;
  subscriber_id: string;
  recipient_email: string;
  recipient_name: string;
  subject: string;
  template_name: string;
  body_preview: string;
  status: 'queued' | 'sent' | 'delivered' | 'failed';
  provider: string;
  retry_count: number;
  error_message?: string;
  sent_at?: string;
  created_at: string;
}

// 21. crm_leads (Phase 9: Unified Customer & Lead Management CRM)
export interface CRMLead {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  photography_interest: string;
  package_interest?: string;
  preferred_date?: string;
  budget_range?: string;
  status: CRMLeadStatus;
  source: string;
  notes?: string;
  consent_granted: boolean;
  subscriber_id?: string;
  enquiry_id?: string;
  conversation_id?: string;
  created_at: string;
  updated_at: string;
}

// 22. chat_conversations & chat_messages (Phase 8: Website Chat + WhatsApp Owner Replies)
export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender: 'visitor' | 'owner' | 'system';
  sender_name: string;
  content: string;
  whatsapp_delivery_status: 'queued' | 'sent' | 'delivered' | 'replied_via_whatsapp' | 'failed';
  created_at: string;
}

export interface ChatConversation {
  id: string;
  visitor_name: string;
  visitor_email: string;
  visitor_phone?: string;
  visitor_token_hash: string;
  photography_interest?: PhotographyInterest;
  package_interest?: string;
  status: 'open' | 'pending_owner' | 'replied' | 'resolved' | 'archived';
  whatsapp_notified?: boolean;
  whatsapp_last_sync_at?: string;
  unread_owner_count: number;
  last_message_preview: string;
  last_message_at?: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface ProcessStepItem {
  id: string;
  step_number: string;
  timeframe: string;
  title: string;
  description: string;
  order_index: number;
  created_at: string;
}

export interface CMSContentState {
  settings: SiteSettings;
  theme: ThemeSettings;
  navigation: NavigationItem[];
  pages: PageRecord[];
  pageSections: PageSectionRecord[];
  mediaAssets: MediaAsset[];
  categories: PortfolioCategoryRecord[];
  portfolio: PortfolioItem[];
  projectImages: PortfolioProjectImage[];
  services: ServiceItem[];
  packages: PackageItem[];
  faqs: FaqItem[];
  testimonials: TestimonialItem[];
  processSteps: ProcessStepItem[];
  statistics: SiteStatistic[];
  enquiries: ProjectEnquiry[];
  bookings: BookingRecord[];
  subscribers: EmailSubscriber[];
  emailLogs: EmailDeliveryLog[];
  crmLeads: CRMLead[];
  chatConversations: ChatConversation[];
  auditLogs: AdminAuditLog[];
  revisions: ContentRevision[];
  lastRevalidatedAt?: string;
}
