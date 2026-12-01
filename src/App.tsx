import React, { useState, useEffect, useMemo } from 'react';
import { CMSProvider, useCMS } from './context/CMSContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { MobileBottomBar } from './components/layout/MobileBottomBar';
import { Hero } from './components/public/Hero';
import { Marquee } from './components/public/Marquee';
import { AboutSection } from './components/public/AboutSection';
import { ServicesSection } from './components/public/ServicesSection';
import { PortfolioGrid } from './components/public/PortfolioGrid';
import { TestimonialsSection } from './components/public/TestimonialsSection';
import { PricingPackages } from './components/public/PricingPackages';
import { FaqSection } from './components/public/FaqSection';
import { GreenCtaBanner } from './components/public/GreenCtaBanner';
import { ContactSection } from './components/public/ContactSection';
import { ProjectLightbox } from './components/public/ProjectLightbox';
import { BookingModal } from './components/public/BookingModal';
import { EmailCaptureModal } from './components/public/EmailCaptureModal';
import { ChatWidget, setGlobalSelectedPackage } from './components/public/ChatWidget';

import { AboutPage } from './pages/AboutPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { PortfolioSlugPage } from './pages/PortfolioSlugPage';
import { ServicesPage } from './pages/ServicesPage';
import { PackagesPage } from './pages/PackagesPage';
import { ContactPage } from './pages/ContactPage';
import { NotFoundPage } from './pages/NotFoundPage';

import { AdminAuthGate } from './components/admin/AdminAuthGate';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { Alert } from './components/ui/Alert';
import { PortfolioItem, PackageItem } from './types/database';
import { MotionProvider } from './components/motion/MotionProvider';
import { ScrollProgress } from './components/motion/ScrollProgress';
import { PageTransition } from './components/motion/PageTransition';
import { FadeInSection } from './components/motion/FadeInSection';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import {
  selectPublishedContent,
  resolveAppRoute,
  normalizeRoutePath,
  resolvePageSeoTitle,
  resolveBrandVisuals,
  resolveStudioWhatsAppDisplay,
} from './utils/logic';

function upsertMetaTag(attrName: 'name' | 'property', attrValue: string, content: string) {
  if (!content || typeof document === 'undefined') return;
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function AppContent() {
  const {
    content,
    hydrated,
    loadFailed,
    error: cmsError,
    refreshContent,
    isAuthenticated,
    verifyAdmin,
    requestMagicLink,
    submitEnquiry,
  } = useCMS();

  const [dismissedSyncError, setDismissedSyncError] = useState(false);

  useEffect(() => {
    if (!cmsError) setDismissedSyncError(false);
  }, [cmsError]);

  const [currentPath, setCurrentPath] = useState<string>(() => {
    return normalizeRoutePath(window.location.pathname || '/');
  });

  const [activeProject, setActiveProject] = useState<PortfolioItem | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [emailGuideOpen, setEmailGuideOpen] = useState(false);
  const [selectedProjectType, setSelectedProjectType] = useState<string>('');
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);

  const publicContent = useMemo(() => selectPublishedContent(content), [content]);
  const brandVisuals = useMemo(
    () => resolveBrandVisuals(content.settings),
    [content.settings]
  );

  // Keep browser tab favicon synced with CMS override or default MC icon
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const href = brandVisuals.faviconUrl || '/icon.svg';
    const isSvg = href.endsWith('.svg') || href.startsWith('data:image/svg+xml');
    const selectors = ['link[rel="icon"]', 'link[rel="shortcut icon"]'];
    for (const sel of selectors) {
      let link = document.querySelector(sel) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = sel.includes('shortcut') ? 'shortcut icon' : 'icon';
        document.head.appendChild(link);
      }
      if (isSvg) {
        link.type = 'image/svg+xml';
      } else {
        link.removeAttribute('type');
      }
      link.href = href;
    }
  }, [brandVisuals.faviconUrl]);

  const navigate = (rawPath: string) => {
    const trimmed = (rawPath || '/').trim();
    if (!trimmed) return;

    // Safely handle external URLs without crashing window.history.pushState
    if (/^https?:\/\//i.test(trimmed)) {
      const a = document.createElement('a');
      a.href = trimmed;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    if (/^(mailto|tel):/i.test(trimmed)) {
      window.location.href = trimmed;
      return;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
      // Block unsafe schemes such as javascript: or data:
      return;
    }

    // Handle hash anchors like '/#faq' or '#portfolio' smoothly from any route
    if (trimmed.startsWith('/#') || trimmed.startsWith('#')) {
      const targetId = trimmed.replace(/^\/?#/, '');
      const normalizedCur = normalizeRoutePath(currentPath);
      if (normalizedCur !== '/') {
        window.history.pushState({}, '', '/');
        setCurrentPath('/');
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        }, 140);
      } else {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const normalized = normalizeRoutePath(trimmed);
    window.history.pushState({}, '', normalized);
    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizeRoutePath(window.location.pathname || '/'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const normalizedCurrentPath = useMemo(() => normalizeRoutePath(currentPath), [currentPath]);
  const resolvedRoute = useMemo(() => resolveAppRoute(normalizedCurrentPath), [normalizedCurrentPath]);
  const isAdminRoute = resolvedRoute.type === 'admin';

  // Ensure full admin state loads if navigating client-side into /cmssuperadmin2026
  useEffect(() => {
    if (isAdminRoute) {
      void refreshContent();
    }
  }, [isAdminRoute, refreshContent]);

  // Sync dynamic document title, meta description & OpenGraph tags from CMS SEO + per-page settings
  useEffect(() => {
    if (!hydrated) return;
    const isHome = resolvedRoute.type === 'home';
    const matchedPage = (publicContent.pages || []).find(
      (p) => normalizeRoutePath(p.slug) === normalizedCurrentPath
    );
    const brandName = content.settings?.brand_name || 'Midecoys Photography';
    const rawTitle =
      resolvedRoute.type === 'not_found'
        ? `Page Not Found | ${brandName}`
        : isHome
        ? content.settings?.seo_title || matchedPage?.seo_title
        : matchedPage?.seo_title || content.settings?.seo_title;
    const title = resolvePageSeoTitle(rawTitle, brandName, brandName);
    const description = isHome
      ? content.settings?.seo_description || matchedPage?.seo_description
      : matchedPage?.seo_description || content.settings?.seo_description;
    const ogImage = isHome
      ? content.settings?.seo_og_image || content.settings?.og_image || matchedPage?.seo_og_image
      : matchedPage?.seo_og_image || content.settings?.seo_og_image || content.settings?.og_image;

    if (title) {
      document.title = title;
      upsertMetaTag('property', 'og:title', title);
    }
    if (description) {
      upsertMetaTag('name', 'description', description);
      upsertMetaTag('property', 'og:description', description);
    }
    if (ogImage) {
      upsertMetaTag('property', 'og:image', ogImage);
    }
  }, [
    currentPath,
    resolvedRoute.type,
    publicContent.pages,
    content.settings?.brand_name,
    content.settings?.seo_title,
    content.settings?.seo_description,
    hydrated,
    content.settings?.seo_og_image,
    content.settings?.og_image,
  ]);

  // Sync CMS Theme tokens to CSS custom properties for public routes
  useEffect(() => {
    const root = document.documentElement;
    if (isAdminRoute) {
      root.style.removeProperty('--bg-canvas');
      root.style.removeProperty('--bg-secondary');
      root.style.removeProperty('--card-surface');
      root.style.removeProperty('--text-primary');
      root.style.removeProperty('--text-muted');
      root.style.removeProperty('--accent-lime');
      return;
    }

    const bgPrimary = content.theme?.background_primary || content.theme?.bg_primary;
    const bgSecondary = content.theme?.background_secondary || content.theme?.bg_secondary;
    const accent = content.theme?.accent_primary || content.theme?.accent_color;
    if (bgPrimary) root.style.setProperty('--bg-canvas', bgPrimary);
    if (bgSecondary) root.style.setProperty('--bg-secondary', bgSecondary);
    if (content.theme?.card_surface) root.style.setProperty('--card-surface', content.theme.card_surface);
    if (content.theme?.text_primary) root.style.setProperty('--text-primary', content.theme.text_primary);
    if (content.theme?.text_muted) root.style.setProperty('--text-muted', content.theme.text_muted);
    if (accent) root.style.setProperty('--accent-lime', accent);
  }, [isAdminRoute, content.theme]);

  const handleOpenBookingModal = (itemTitle?: string) => {
    if (itemTitle) {
      setSelectedProjectType(itemTitle);
      const matchingPkg = publicContent.packages.find(
        (p) => p.name.toLowerCase() === itemTitle.toLowerCase()
      );
      if (matchingPkg) {
        setSelectedPackage(matchingPkg.name);
        setGlobalSelectedPackage(matchingPkg.name);
      }
    } else {
      setSelectedProjectType('');
    }
    setBookingModalOpen(true);
  };

  // Admin route: strictly /cmssuperadmin2026
  if (isAdminRoute) {
    if (!isAuthenticated) {
      return (
        <AdminAuthGate
          onSuccess={() => navigate('/cmssuperadmin2026')}
          onRequestLink={requestMagicLink}
          onVerify={verifyAdmin}
        />
      );
    }
    if (!hydrated) {
      return (
        <div
          data-testid="admin-loading-skeleton"
          aria-busy="true"
          className="min-h-dvh bg-[#F4F6FA] flex items-center justify-center p-6"
        >
          <div className="flex flex-col items-center gap-3 text-zinc-600">
            <div className="w-8 h-8 rounded-full border-2 border-zinc-300 border-t-[#141519] animate-spin" />
            <p className="text-xs font-semibold tracking-wide">Loading live studio portal...</p>
          </div>
        </div>
      );
    }
    return <AdminDashboard onViewPublicSite={() => navigate('/')} />;
  }

  // Never render hardcoded former INITIAL_CONTENT on any public route before live
  // Supabase data (or a verified offline snapshot) has loaded.
  if (!hydrated) {
    if (loadFailed) {
      return (
        <div
          data-testid="studio-load-error"
          className="min-h-dvh bg-[#090A08] text-[#F6F7F3] flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full rounded-3xl bg-[#151813] border border-white/10 p-8 text-center space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C5FF3D]">
              Midecoys Photography Studio
            </p>
            <h1 className="text-xl sm:text-2xl font-display font-semibold text-[#F6F7F3]">
              Unable to reach live studio content
            </h1>
            <p className="text-sm text-[#A9AEA4] leading-relaxed">
              {cmsError || 'Please check your internet connection and tap below to load the latest content.'}
            </p>
            <button
              type="button"
              onClick={() => refreshContent()}
              className="inline-flex items-center justify-center px-6 h-11 rounded-full bg-[#C5FF3D] text-[#090A08] text-sm font-bold hover:brightness-105 transition cursor-pointer"
            >
              Retry Loading
            </button>
          </div>
        </div>
      );
    }
    return (
      <div
        data-testid="studio-loading-skeleton"
        aria-busy="true"
        aria-label="Loading studio content"
        className="min-h-dvh bg-[#090A08] text-[#F6F7F3] flex flex-col overflow-x-clip"
      >
        <div className="w-full border-b border-white/[0.06] h-16 sm:h-20">
          <div className="studio-container h-full flex items-center justify-between">
            <div className="h-5 w-36 rounded-md bg-white/[0.06] animate-pulse" />
            <div className="hidden md:flex items-center gap-6">
              <div className="h-3.5 w-14 rounded bg-white/[0.05] animate-pulse" />
              <div className="h-3.5 w-16 rounded bg-white/[0.05] animate-pulse" />
              <div className="h-3.5 w-16 rounded bg-white/[0.05] animate-pulse" />
              <div className="h-3.5 w-14 rounded bg-white/[0.05] animate-pulse" />
            </div>
            <div className="h-9 w-28 rounded-full bg-white/[0.07] animate-pulse" />
          </div>
        </div>
        <div className="studio-container flex-1 py-12 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="h-3.5 w-40 rounded bg-[#C5FF3D]/15 animate-pulse" />
            <div className="space-y-3">
              <div className="h-10 sm:h-14 w-11/12 rounded-xl bg-white/[0.06] animate-pulse" />
              <div className="h-10 sm:h-14 w-3/4 rounded-xl bg-white/[0.05] animate-pulse" />
            </div>
            <div className="h-4 w-5/6 rounded bg-white/[0.04] animate-pulse" />
            <div className="h-4 w-2/3 rounded bg-white/[0.04] animate-pulse" />
            <div className="flex gap-3 pt-4">
              <div className="h-12 w-40 rounded-full bg-[#C5FF3D]/20 animate-pulse" />
              <div className="h-12 w-36 rounded-full bg-white/[0.06] animate-pulse" />
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="aspect-[4/5] max-w-md mx-auto lg:ml-auto rounded-3xl bg-[#151813] border border-white/[0.06] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // Ordered enabled sections for Homepage from CMS Page Builder
  const homeSections = (publicContent.pageSections || [])
    .filter((s) => s.page_id === 'page-home' && s.enabled !== false)
    .sort((a, b) => a.position - b.position);

  const announcementEnabled = Boolean(
    content.settings.announcement_enabled ?? content.settings.announcement_banner_enabled
  );
  const announcementText =
    content.settings.announcement_text || content.settings.announcement_banner_text || '';
  const resolvedWhatsapp = resolveStudioWhatsAppDisplay(content.settings);

  const renderHomeSection = (sectionType: string, sectionId: string, contentJson?: Record<string, unknown>) => {
    switch (sectionType) {
      case 'header':
      case 'footer':
      case 'process':
      case 'workflow':
        return null;
      case 'hero':
        return (
          <Hero
            key={sectionId}
            settings={content.settings}
            featuredCase={
              publicContent.portfolio.find((p) => p.featured) || publicContent.portfolio[0]
            }
            onExploreCases={() => {
              const dest = content.settings.hero_secondary_cta_url || '#portfolio';
              if (dest.startsWith('#')) {
                const el = document.getElementById(dest.slice(1));
                if (el) el.scrollIntoView({ behavior: 'smooth' });
                else navigate('/portfolio');
              } else {
                navigate(dest);
              }
            }}
            onContactClick={() => {
              const dest = content.settings.hero_primary_cta_url || '/contact';
              if (dest.startsWith('#')) {
                const el = document.getElementById(dest.slice(1));
                if (el) el.scrollIntoView({ behavior: 'smooth' });
                else navigate('/contact');
              } else {
                navigate(dest);
              }
            }}
            onSelectCase={(proj) => setActiveProject(proj)}
          />
        );
      case 'marquee':
        if (content.theme?.marquee_enabled === false) return null;
        return <Marquee key={sectionId} items={content.settings.marquee_items} />;
      case 'about':
        return (
          <FadeInSection key={sectionId}>
            <AboutSection settings={content.settings} statistics={publicContent.statistics} />
          </FadeInSection>
        );
      case 'services':
        return (
          <FadeInSection key={sectionId}>
            <ServicesSection
              services={publicContent.services}
              onSelectService={(srv) => handleOpenBookingModal(srv.title)}
              onOpenBookingModal={() => handleOpenBookingModal()}
            />
          </FadeInSection>
        );
      case 'cases':
      case 'portfolio':
        return (
          <FadeInSection key={sectionId}>
            <PortfolioGrid
              portfolio={publicContent.portfolio}
              categories={publicContent.categories}
              onSelectProject={(proj) => setActiveProject(proj)}
              onViewAllProjects={() => navigate('/portfolio')}
            />
          </FadeInSection>
        );
      case 'testimonials':
        return (
          <FadeInSection key={sectionId}>
            <TestimonialsSection testimonials={publicContent.testimonials} />
          </FadeInSection>
        );
      case 'packages':
        return (
          <FadeInSection key={sectionId}>
            <PricingPackages
              packages={publicContent.packages}
              categories={publicContent.categories}
              currencySymbol={content.settings.currency_symbol}
              onSelectPackage={(pkg: PackageItem) =>
                handleOpenBookingModal(pkg.name)
              }
            />
          </FadeInSection>
        );
      case 'faq':
        return (
          <div key={sectionId}>
            <FaqSection faqs={publicContent.faqs} settings={content.settings} />
          </div>
        );
      case 'cta_banner':
        return (
          <FadeInSection key={sectionId}>
            <GreenCtaBanner
              settings={content.settings}
              onOpenBookingModal={() => handleOpenBookingModal()}
            />
          </FadeInSection>
        );
      case 'contact':
        return (
          <FadeInSection key={sectionId}>
            <ContactSection
              settings={content.settings}
              onSubmitEnquiry={submitEnquiry}
            />
          </FadeInSection>
        );
      default:
        return (
          <FadeInSection key={sectionId}>
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
              <div className="rounded-3xl bg-[#151813] border border-white/10 p-8 sm:p-12">
                <h2 className="text-2xl sm:text-3xl font-semibold text-[#F6F7F3] font-display">
                  {String(contentJson?.heading || 'Custom Editorial Section')}
                </h2>
                {Boolean(contentJson?.subheading) && (
                  <p className="text-sm text-[#A0A49B] mt-2 max-w-2xl">
                    {String(contentJson?.subheading || '')}
                  </p>
                )}
              </div>
            </section>
          </FadeInSection>
        );
    }
  };

  return (
    <MotionProvider theme={content.theme}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <ScrollProgress />
      <OfflineIndicator />
      <div
        style={{
          backgroundColor:
            content.theme?.background_primary || content.theme?.bg_primary || '#090A08',
          color: content.theme?.text_primary || '#F6F7F3',
        }}
        className="min-h-dvh flex flex-col overflow-x-clip selection:bg-[#C5FF3D] selection:text-black"
      >
        {/* Optional CMS-controlled Announcement Bar */}
        {announcementEnabled && announcementText && (
          <div className="w-full bg-[#C5FF3D] text-[#090A08] px-4 py-2 text-center text-xs font-bold tracking-wide">
            {announcementText}
          </div>
        )}

        <Navbar
          brandName={content.settings.brand_name}
          logoUrl={brandVisuals.headerLogoUrl}
          availabilityStatus={content.settings.availability_status}
          showAvailability={content.settings.navbar_show_availability}
          ctaLabel={
            content.settings.navbar_cta_label ||
            content.settings.hero_primary_cta_text ||
            'Request a Quote'
          }
          guideLabel={content.settings.navbar_guide_label || 'Pricing Guide'}
          showGuideButton={content.settings.navbar_show_guide_button}
          contactWhatsapp={resolvedWhatsapp}
          navigationItems={publicContent.navigation}
          currentPath={normalizedCurrentPath}
          onNavigate={navigate}
          onOpenBookingModal={() => handleOpenBookingModal()}
          onOpenEmailGuide={() => setEmailGuideOpen(true)}
        />

        {cmsError && !dismissedSyncError && (
          <div className="studio-container pt-4">
            <Alert
              variant="warning"
              actionLabel="Retry"
              onAction={() => refreshContent()}
              onDismiss={() => setDismissedSyncError(true)}
            >
              {cmsError}
            </Alert>
          </div>
        )}

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <PageTransition routeKey={normalizedCurrentPath}>
            {resolvedRoute.type === 'about' && (
              <AboutPage onOpenBookingModal={() => handleOpenBookingModal()} />
            )}

            {resolvedRoute.type === 'portfolio' && (
              <PortfolioPage
                onSelectProject={(proj) => setActiveProject(proj)}
                onOpenBookingModal={() => handleOpenBookingModal()}
              />
            )}

            {resolvedRoute.type === 'portfolio_slug' && (
              <PortfolioSlugPage
                slug={resolvedRoute.slug}
                onBack={() => navigate('/portfolio')}
                onNavigateSlug={(nextSlug) => navigate(`/portfolio/${nextSlug}`)}
                onOpenBookingModal={(title) => handleOpenBookingModal(title)}
              />
            )}

            {resolvedRoute.type === 'services' && (
              <ServicesPage
                onOpenBookingModal={(title) => handleOpenBookingModal(title)}
              />
            )}

            {resolvedRoute.type === 'packages' && (
              <PackagesPage
                onOpenBookingModal={(title) => handleOpenBookingModal(title)}
              />
            )}

            {resolvedRoute.type === 'contact' && <ContactPage />}

            {resolvedRoute.type === 'home' && (
              <>
                {homeSections.length > 0
                  ? homeSections.map((sec) =>
                      renderHomeSection(sec.section_type, sec.id, sec.content_json)
                    )
                  : [
                      'hero',
                      'marquee',
                      'about',
                      'services',
                      'cases',
                      'testimonials',
                      'packages',
                      'faq',
                      'cta_banner',
                      'contact',
                    ].map((type) => renderHomeSection(type, type))}
              </>
            )}

            {resolvedRoute.type === 'not_found' && (
              <NotFoundPage
                requestedPath={resolvedRoute.path}
                onNavigate={navigate}
              />
            )}
          </PageTransition>
        </main>

        <Footer
          brandName={content.settings.brand_name}
          logoUrl={brandVisuals.footerLogoUrl}
          watermarkText={brandVisuals.footerWatermarkText}
          tagline={
            content.settings.footer_tagline ??
            content.settings.tagline ??
            ''
          }
          contactEmail={content.settings.contact_email}
          contactWhatsapp={resolvedWhatsapp}
          contactInstagram={content.settings.contact_instagram}
          location={content.settings.contact_location_text || content.settings.location}
          navigationItems={publicContent.navigation}
          services={publicContent.services}
          copyrightText={content.settings.footer_copyright_text}
          creditText={content.settings.footer_credit_text}
          showWatermark={content.settings.footer_show_watermark}
          showGuideButton={content.settings.footer_show_guide_button}
          guideLabel={content.settings.navbar_guide_label || 'Get Studio Guide'}
          onNavigate={navigate}
          onOpenEmailGuide={() => setEmailGuideOpen(true)}
        />

        <MobileBottomBar
          currentPath={normalizedCurrentPath}
          hidden={Boolean(activeProject) || bookingModalOpen}
          onExplorePortfolio={() => {
            const el = document.getElementById('portfolio');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
            else navigate('/portfolio');
          }}
          onOpenBookingModal={() => handleOpenBookingModal()}
        />

        <ProjectLightbox
          project={activeProject}
          allProjects={publicContent.portfolio}
          onSelectProject={(proj) => setActiveProject(proj)}
          onClose={() => setActiveProject(null)}
          onOpenBookingModal={(title) => handleOpenBookingModal(title)}
        />

        <BookingModal
          isOpen={bookingModalOpen}
          onClose={() => setBookingModalOpen(false)}
          initialProjectType={selectedProjectType}
          onSubmitEnquiry={submitEnquiry}
        />

        {/* First-Visit Email Capture Modal & On-Demand Studio Guide */}
        <EmailCaptureModal
          forceOpen={emailGuideOpen}
          onCloseForce={() => setEmailGuideOpen(false)}
        />

        {/* Floating WhatsApp Click-to-Chat Button (CMS-editable number & package-aware message) */}
        <ChatWidget
          selectedPackage={selectedPackage}
          hidden={Boolean(activeProject) || bookingModalOpen}
        />
      </div>
    </MotionProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CMSProvider>
        <AppContent />
      </CMSProvider>
    </ErrorBoundary>
  );
}
