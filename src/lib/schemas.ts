import { z } from 'zod';

const HexColorSchema = z
  .string()
  .trim()
  .regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/, 'Invalid hex color');

// 1. Site Settings Schema
export const SiteSettingsSchema = z.object({
  brand_name: z.string().trim().min(1, 'Brand name is required'),
  tagline: z.string().optional(),
  creator_name: z.string().trim().optional(),
  creator_role: z.string().trim().optional(),
  location: z.string().trim().optional(),
  coordinates: z.string().optional(),
  availability_status: z.string().optional(),
  logo_url: z.string().optional(),
  logo_light_url: z.string().optional(),
  logo_dark_url: z.string().optional(),
  favicon_url: z.string().optional(),
  navbar_cta_label: z.string().optional(),
  navbar_guide_label: z.string().optional(),
  navbar_show_guide_button: z.boolean().optional(),
  navbar_show_availability: z.boolean().optional(),
  hero_headline_prefix: z.string().optional(),
  hero_headline_highlight: z.string().optional(),
  hero_headline_suffix: z.string().optional(),
  hero_subtitle: z.string().optional(),
  hero_image_url: z.string().optional(),
  hero_mobile_image_url: z.string().optional(),
  hero_cta_primary_label: z.string().optional(),
  hero_cta_secondary_label: z.string().optional(),
  hero_primary_cta_text: z.string().optional(),
  hero_primary_cta_url: z.string().optional(),
  hero_secondary_cta_text: z.string().optional(),
  hero_secondary_cta_url: z.string().optional(),
  hero_show_stamp: z.boolean().optional(),
  hero_stamp_text: z.string().optional(),
  hero_show_floating_cards: z.boolean().optional(),
  hero_show_card_1: z.boolean().optional(),
  hero_card_1_title: z.string().optional(),
  hero_card_1_subtitle: z.string().optional(),
  hero_card_2_title: z.string().optional(),
  hero_card_2_subtitle: z.string().optional(),
  hero_card_3_title: z.string().optional(),
  hero_card_3_subtitle: z.string().optional(),
  hero_show_featured_case: z.boolean().optional(),
  hero_featured_badge_label: z.string().optional(),
  marquee_items: z.array(z.string()).optional(),
  studio_image_url: z.string().optional(),
  about_image_url: z.string().optional(),
  about_headline: z.string().optional(),
  about_bio: z.string().optional(),
  about_experience_years: z.coerce.number().int().nonnegative().optional(),
  about_completed_projects: z.coerce.number().int().nonnegative().optional(),
  about_satisfaction_rate: z.coerce.number().int().min(0).max(100).optional(),
  about_packaging_count: z.coerce.number().int().nonnegative().optional(),
  about_awards_count: z.coerce.number().int().nonnegative().optional(),
  about_show_image_cards: z.boolean().optional(),
  about_show_stats: z.boolean().optional(),
  about_image_badge_text: z.string().optional(),
  about_card_subtitle: z.string().optional(),
  about_signature_role: z.string().optional(),
  faq_headline_prefix: z.string().optional(),
  faq_headline_highlight: z.string().optional(),
  faq_subtitle: z.string().optional(),
  cta_banner_badge: z.string().optional(),
  cta_banner_headline: z.string().optional(),
  cta_banner_subtext: z.string().optional(),
  cta_banner_subheadline: z.string().optional(),
  cta_banner_button_label: z.string().optional(),
  cta_banner_button_text: z.string().optional(),
  announcement_banner_enabled: z.boolean().optional(),
  announcement_banner_text: z.string().optional(),
  announcement_enabled: z.boolean().optional(),
  announcement_text: z.string().optional(),
  contact_email: z.string().trim().email('Invalid contact email address').or(z.literal('')).optional(),
  contact_phone: z.string().optional(),
  contact_whatsapp: z.string().trim().optional(),
  contact_instagram: z.string().trim().optional(),
  contact_location_text: z.string().optional(),
  footer_logo_url: z.string().optional(),
  footer_watermark_text: z.string().optional(),
  footer_tagline: z.string().optional(),
  footer_copyright_text: z.string().optional(),
  footer_credit_text: z.string().optional(),
  footer_show_watermark: z.boolean().optional(),
  footer_show_guide_button: z.boolean().optional(),
  social_links: z.record(z.string(), z.string()).optional(),
  currency_symbol: z.string().trim().min(1).default('₦'),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
  seo_og_image: z.string().optional(),
  og_image: z.string().optional(),
  section_order: z.array(z.string()).optional(),
  // Email capture & welcome automation
  email_capture_enabled: z.boolean().optional(),
  email_capture_headline: z.string().optional(),
  email_capture_subtext: z.string().optional(),
  email_capture_delay_seconds: z.coerce.number().int().min(0).max(120).optional(),
  welcome_email_subject: z.string().optional(),
  welcome_email_heading: z.string().optional(),
  welcome_email_body: z.string().optional(),
  welcome_email_cta_label: z.string().optional(),
  welcome_email_cta_text: z.string().optional(),
  welcome_email_cta_url: z.string().optional(),
  // WhatsApp Click-to-Chat & Chat widget configuration
  whatsapp_button_enabled: z.boolean().optional(),
  whatsapp_number: z.string().optional(),
  whatsapp_default_message: z.string().optional(),
  chat_widget_enabled: z.boolean().optional(),
  chat_welcome_message: z.string().optional(),
  chat_offline_message: z.string().optional(),
  chat_owner_name: z.string().optional(),
  chat_business_hours: z.string().optional(),
  chat_owner_whatsapp: z.string().optional(),
  // Interactive 3D Character Scroll Animations
  character_animations: z
    .object({
      global_enabled: z.boolean().default(true),
      characters: z
        .array(
          z.object({
            id: z.string().trim().min(1),
            name: z.string().trim().min(1),
            image_url: z.string().trim().default(''),
            fallback_image_url: z.string().optional(),
            page: z
              .enum(['all', 'home', 'about', 'portfolio', 'services', 'packages', 'contact'])
              .default('all'),
            section: z
              .enum([
                'hero',
                'about',
                'services',
                'portfolio_featured',
                'portfolio_edge',
                'pricing',
                'cta_banner',
                'contact',
              ])
              .default('about'),
            hiding_position: z
              .enum(['top', 'top-left', 'top-right', 'left', 'right', 'bottom-right'])
              .default('top-right'),
            reveal_direction: z.enum(['up', 'down', 'left', 'right']).default('up'),
            animation_type: z
              .enum([
                'peek-top',
                'slide-side',
                'tilt-observe',
                'gentle-bounce',
                'upper-reveal',
                'hover-glide',
              ])
              .default('peek-top'),
            size: z.coerce.number().min(56).max(200).default(108),
            mobile_size: z.coerce.number().min(44).max(120).optional(),
            speed: z.enum(['slow', 'normal', 'snappy']).default('normal'),
            duration: z.coerce.number().min(0.25).max(2.2).default(0.76),
            delay: z.coerce.number().min(0).max(1.2).default(0.12),
            reveal_distance: z.coerce.number().min(20).max(140).default(60),
            rotation: z.coerce.number().min(-35).max(35).default(6),
            viewport_threshold: z.coerce.number().min(0.05).max(0.8).default(0.22),
            enabled: z.boolean().default(true),
            desktop_visible: z.boolean().default(true),
            mobile_visible: z.boolean().default(true),
          })
        )
        .default([]),
    })
    .optional(),
}).partial();

// 2. Theme Settings Schema
export const ThemeSettingsSchema = z.object({
  background_primary: HexColorSchema,
  background_secondary: HexColorSchema,
  bg_primary: HexColorSchema,
  bg_secondary: HexColorSchema,
  card_surface: HexColorSchema,
  text_primary: HexColorSchema,
  text_muted: HexColorSchema,
  accent_primary: HexColorSchema,
  accent_color: HexColorSchema,
  font_display: z.string().trim().min(1),
  font_body: z.string().trim().min(1),
  font_sans: z.string().trim().min(1),
  button_style: z.enum(['pill', 'rounded', 'sharp']),
  button_radius: z.string().trim().min(1),
  card_radius: z.string().trim().min(1),
  spacing_preset: z.enum(['editorial-comfortable', 'compact', 'spacious']),
  motion_enabled: z.boolean(),
  motion_intensity: z.enum(['subtle', 'standard', 'cinematic']),
  section_reveal_preset: z.enum(['fade-up', 'mask-reveal', 'spring']),
  hero_entrance_preset: z.enum(['cinematic', 'editorial', 'minimal']),
  portfolio_transition_preset: z.enum(['shared-layout', 'crossfade', 'zoom']),
  marquee_enabled: z.boolean(),
  parallax_enabled: z.boolean(),
}).partial();

// 3. Navigation Item Schema
export const NavigationItemSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, 'Navigation label is required'),
  url: z.string().trim().min(1, 'Navigation URL is required'),
  position: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
  is_cta: z.boolean().optional(),
});

// 4. Page Schema
export const PageSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, 'Page title is required'),
  slug: z.string().trim().min(1, 'Slug is required'),
  seo_title: z.string().default(''),
  seo_description: z.string().default(''),
  seo_og_image: z.string().optional(),
  publication_status: z.enum(['draft', 'published', 'archived']).default('published'),
});

// 5. Page Section Schema
export const PageSectionSchema = z.object({
  id: z.string().optional(),
  page_id: z.string().min(1),
  section_type: z.string().min(1),
  position: z.coerce.number().int().default(0),
  enabled: z.boolean().default(true),
  content_json: z.record(z.string(), z.unknown()).default({}),
});

// 6. Media Asset Schema
export const MediaAssetSchema = z.object({
  id: z.string().optional(),
  storage_path: z.string().trim().min(1, 'Storage path is required'),
  url: z.string().trim().min(1, 'Image URL or file data is required'),
  alt_text: z.string().default(''),
  width: z.coerce.number().int().positive().default(1600),
  height: z.coerce.number().int().positive().default(1200),
  file_size_bytes: z.coerce.number().nonnegative().default(0),
  mime_type: z.string().default('image/webp'),
  tags: z.array(z.string()).default([]),
  folder: z.string().default('portfolio'),
  is_private: z.boolean().default(false),
});

// 7. Portfolio Category Schema
export const PortfolioCategorySchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Category name is required'),
  slug: z.string().trim().min(1, 'Category slug is required'),
  description: z.string().optional().default(''),
  cover_image: z.string().optional().default(''),
  sort_order: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
});

// 8. Portfolio Project Schema
export const PortfolioProjectSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, 'Project title is required'),
  slug: z.string().optional(),
  category_id: z.string().optional(),
  category: z.string().trim().min(1, 'Category is required').default('Commercial'),
  client: z.string().default(''),
  year: z.coerce.number().int().min(1990).max(2100).default(2026),
  project_date: z.string().optional(),
  cover_image: z.string().trim().default(''),
  gallery_images: z.array(z.string()).default([]),
  summary: z.string().default(''),
  description: z.string().default(''),
  deliverables: z.array(z.string()).default([]),
  metrics_badge: z.string().optional(),
  camera_gear: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  featured: z.boolean().default(false),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
  order_index: z.coerce.number().int().default(0),
  published: z.boolean().default(true),
});

// 9. Service Schema
export const ServiceSchema = z.object({
  id: z.string().optional(),
  number_code: z.string().default('01'),
  title: z.string().trim().min(1, 'Service title is required'),
  description: z.string().trim().default(''),
  deliverables_summary: z.string().default(''),
  icon: z.string().default('Camera'),
  image_url: z.string().optional(),
  features: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  turnaround_weeks: z.string().default('2 to 3 weeks'),
  starting_price: z.coerce.number().nonnegative().default(2800),
  order_index: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
  published: z.boolean().default(true),
});

// 10. Package Schema
export const PackageSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Package name is required'),
  category: z.string().trim().min(1).default('Commercial'),
  subtitle: z.string().optional(),
  timeframe_label: z.string().default(''),
  duration: z.string().optional(),
  price: z.coerce.number().nonnegative().default(0),
  currency: z.string().default('₦'),
  installments_label: z.string().default('or 3 interest-free installments'),
  cash_discount_label: z.string().optional(),
  features: z.array(z.string()).default([]),
  is_popular: z.boolean().default(false),
  highlight: z.boolean().optional(),
  cta_text: z.string().default('Select this package'),
  order_index: z.coerce.number().int().default(0),
  published: z.boolean().default(true),
});

// 11. Testimonial Schema
export const TestimonialSchema = z.object({
  id: z.string().optional(),
  quote: z.string().trim().min(1, 'Testimonial quote is required'),
  client_name: z.string().trim().min(1, 'Client name is required'),
  client_role: z.string().default(''),
  client_company: z.string().default(''),
  photo_url: z.string().optional(),
  rating: z.coerce.number().min(1).max(5).default(5.0),
  category_tag: z.string().default('PHOTOGRAPHY'),
  avatar_initials: z.string().trim().max(4).default('MC'),
  consent_status: z.boolean().default(true),
  order_index: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
  published: z.boolean().default(true),
});

// 12. FAQ Schema
export const FaqSchema = z.object({
  id: z.string().optional(),
  question: z.string().trim().min(1, 'Question is required'),
  answer: z.string().trim().min(1, 'Answer is required'),
  order_index: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
  published: z.boolean().default(true),
});

// 13. Public Inquiry Schema
export const PublicInquirySchema = z.object({
  client_name: z.string().trim().min(2, 'Please enter your name (at least 2 characters).'),
  client_email: z.string().trim().email('Please provide a valid email address.'),
  phone: z.string().trim().optional(),
  session_type: z.string().optional(),
  project_type: z.string().default('Commercial & Editorial Photography'),
  date_preference: z.string().optional(),
  budget_range: z.string().default('₦ 3k–7k'),
  message: z.string().trim().min(10, 'Please share a few more details about your project (at least 10 characters).'),
});

// 14. Booking Schema
export const BookingSchema = z.object({
  id: z.string().optional(),
  client_reference: z.string().min(2, 'Client reference is required'),
  client_email: z.string().email('Invalid email address').or(z.literal('')).default(''),
  service_id: z.string().optional(),
  service_name: z.string().min(2, 'Service name is required'),
  package_name: z.string().optional(),
  requested_date: z.string().min(1, 'Requested date is required'),
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']).default('pending'),
  notes: z.string().default(''),
});

// 15. Site Statistic Schema
export const SiteStatisticSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1, 'Statistic label is required'),
  value: z.string().min(1, 'Statistic value is required'),
  prefix: z.string().default(''),
  suffix: z.string().default(''),
  highlight_suffix: z.boolean().default(false),
  order_index: z.coerce.number().int().default(0),
  visibility: z.boolean().default(true),
});

// 16. First-Visit Email Capture Subscription Schema (Phase 6)
export const PhotographyInterestEnum = z.enum([
  'Wedding',
  'Portrait',
  'Event',
  'Fashion',
  'Commercial',
  'Product',
  'Food & Gastronomy',
  'Architecture',
  'General',
]);

export const EmailCaptureSchema = z.object({
  full_name: z.string().trim().min(2, 'Please enter your name.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  phone: z.string().trim().optional().default(''),
  photography_interest: PhotographyInterestEnum.default('Commercial'),
  package_interest: z.string().optional().default(''),
  preferred_session_date: z.string().optional().default(''),
  consent_granted: z.boolean().refine((val) => val === true, {
    message: 'Explicit consent is required to receive studio guides and updates.',
  }),
  consent_notice_version: z.string().optional().default('v2026.1-en'),
  source: z
    .enum([
      'first_visit_modal',
      'footer_newsletter',
      'contact_opt_in',
      'booking_opt_in',
      'booking_modal',
      'contact_form',
    ])
    .optional()
    .default('first_visit_modal'),
});

// 17. CRM Lead Schema (Phase 9)
export const CRMLeadSchema = z.object({
  id: z.string().optional(),
  full_name: z.string().trim().min(2, 'Lead name is required'),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().optional().default(''),
  photography_interest: PhotographyInterestEnum.default('Commercial'),
  package_interest: z.string().optional().default(''),
  preferred_date: z.string().optional().default(''),
  budget_range: z.string().optional().default(''),
  source: z
    .enum([
      'email_capture',
      'contact_form',
      'package_booking',
      'live_chat',
      'manual',
    ])
    .default('manual'),
  conversation_id: z.string().optional(),
  consent_granted: z.boolean().default(true),
  status: z
    .enum([
      'New',
      'Contacted',
      'Interested',
      'Quoted',
      'Booked',
      'Completed',
      'Closed',
    ])
    .default('New'),
  notes: z.string().optional().default(''),
});

// 18. Website Chat Schemas (Phase 8)
export const StartChatSchema = z.object({
  visitor_name: z.string().trim().min(2, 'Please enter your name.'),
  visitor_email: z.string().trim().email('Please enter a valid email.'),
  visitor_phone: z.string().trim().optional().default(''),
  photography_interest: PhotographyInterestEnum.optional().default('General'),
  package_interest: z.string().optional().default(''),
  initial_message: z.string().trim().min(1, 'Please type a message.').max(1500),
});

export const ChatMessageInputSchema = z.object({
  conversation_id: z.string().min(1),
  visitor_token: z.string().default(''),
  content: z.string().trim().min(1, 'Message cannot be empty.').max(1500),
});

