import React, { useState, useEffect } from 'react';
import { Menu, X, ArrowUpRight, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../ui/Button';
import { NavigationItem } from '../../types/database';
import { useScrollProgress } from '../../hooks/useScrollProgress';
import { MagneticButton } from '../motion/MagneticButton';
import { transitions } from '../../lib/motion/transitions';
import { sanitizeWhatsAppNumber, normalizeRoutePath } from '../../utils/logic';

export interface NavbarProps {
  brandName?: string;
  logoUrl?: string;
  availabilityStatus?: string;
  showAvailability?: boolean;
  ctaLabel?: string;
  guideLabel?: string;
  showGuideButton?: boolean;
  contactWhatsapp?: string;
  navigationItems?: NavigationItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
  onOpenBookingModal?: () => void;
  onOpenEmailGuide?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  brandName = 'Midecoys Photography',
  logoUrl = '',
  availabilityStatus = 'BOOKINGS OPEN',
  showAvailability = false,
  ctaLabel = 'Request a Quote',
  guideLabel = 'Pricing Guide',
  showGuideButton = false,
  contactWhatsapp = '',
  navigationItems,
  currentPath,
  onNavigate,
  onOpenBookingModal,
  onOpenEmailGuide,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const { isScrolled } = useScrollProgress();

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  const defaultLinks = [
    { label: 'Home', path: '/' },
    { label: 'About', path: '/about' },
    { label: 'Services', path: '/services' },
    { label: 'Portfolio', path: '/portfolio' },
    { label: 'Pricing', path: '/packages' },
    { label: 'Contact', path: '/contact' },
  ];

  const navLinks =
    navigationItems && navigationItems.length > 0
      ? navigationItems
          .filter((n) => n.visibility !== false)
          .sort((a, b) => a.position - b.position)
          .map((n) => ({ label: n.label, path: n.url }))
      : defaultLinks;

  useEffect(() => {
    if (mobileMenuOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setMobileMenuOpen(false);
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [mobileMenuOpen]);

  const handleLinkClick = (path: string) => {
    setMobileMenuOpen(false);
    if (path.startsWith('/#')) {
      const targetId = path.replace('/#', '');
      if (currentPath !== '/') {
        onNavigate('/');
        setTimeout(() => {
          document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      } else {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    onNavigate(path);
  };

  const isLinkActive = (linkPath: string) => {
    const trimmed = (linkPath || '').trim();
    if (!trimmed || trimmed.includes('#') || /^https?:\/\//i.test(trimmed)) {
      return false;
    }
    return normalizeRoutePath(currentPath) === normalizeRoutePath(trimmed);
  };

  return (
    <>
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transitions.cinematic}
        className="sticky top-[max(0.5rem,env(safe-area-inset-top))] sm:top-4 z-40 studio-container transition-all duration-300"
      >
        <div
          className={`w-full pl-4 pr-1.5 sm:px-7 rounded-full transition-all duration-300 flex items-center justify-between gap-2 sm:gap-6 ${
            isScrolled
              ? 'h-12 sm:h-14 bg-[#090A08]/95 backdrop-blur-xl border border-[#C5FF3D]/20 shadow-2xl shadow-black/60'
              : 'h-12 sm:h-16 bg-[#151813]/92 backdrop-blur-md border border-white/10 shadow-xl'
          }`}
        >
          {/* Zone 1: Brand Logo or Wordmark */}
          <button
            type="button"
            onClick={() => handleLinkClick('/')}
            aria-label={brandName}
            data-testid="navbar-brand"
            className="text-[15px] sm:text-xl font-semibold text-[#F6F7F3] font-display hover:text-[#C5FF3D] transition-colors cursor-pointer whitespace-nowrap shrink-0 h-11 flex items-center"
          >
            {logoUrl && !logoError ? (
              <img
                src={logoUrl}
                alt={brandName}
                onError={() => setLogoError(true)}
                className="h-7 sm:h-8 w-auto max-w-[140px] sm:max-w-[180px] object-contain"
              />
            ) : (
              brandName
            )}
          </button>

          {/* Zone 2: Dynamic CMS Nav Links (Tablet & Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-0.5 lg:gap-1.5 text-xs lg:text-sm font-medium text-[#A0A49B] min-w-0 overflow-x-auto no-scrollbar"
          >
            {navLinks.map((link) => {
              const isActive = isLinkActive(link.path);
              return (
                <button
                  key={`${link.label}-${link.path}`}
                  type="button"
                  onClick={() => handleLinkClick(link.path)}
                  className={`relative px-2.5 lg:px-3.5 py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#F6F7F3] font-semibold'
                      : 'text-[#A0A49B] hover:text-[#F6F7F3]'
                  }`}
                >
                  <span className="relative z-10">{link.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="active-nav-indicator"
                      className="absolute bottom-0.5 inset-x-3 h-[2px] rounded-full bg-[#C5FF3D]"
                      transition={transitions.springSnappy}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Action (Tablet & Desktop) */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {showAvailability === true && availabilityStatus && (
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#20231E] border border-white/10 text-[11px] font-semibold tracking-wide text-[#F6F7F3]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D]" />
                <span>{availabilityStatus}</span>
              </div>
            )}

            {showGuideButton === true && onOpenEmailGuide && (
              <button
                type="button"
                onClick={onOpenEmailGuide}
                data-testid="navbar-open-guide-btn"
                className="hidden lg:inline-flex h-10 px-3.5 rounded-full bg-[#20231E] border border-white/10 text-xs font-semibold text-[#F6F7F3] hover:border-[#C5FF3D]/45 hover:text-[#C5FF3D] items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{guideLabel || 'Pricing Guide'}</span>
              </button>
            )}

            <MagneticButton strength={0.18}>
              <Button
                variant="primary"
                size="sm"
                hasArrow
                onClick={onOpenBookingModal || (() => handleLinkClick('/contact'))}
              >
                {ctaLabel || 'Request a Quote'}
              </Button>
            </MagneticButton>
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2">
            {showAvailability === true && availabilityStatus && (
              <button
                type="button"
                onClick={onOpenBookingModal || (() => handleLinkClick('/contact'))}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#20231E] border border-white/10 text-[11px] font-bold tracking-wider text-[#F6F7F3] uppercase cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D] shrink-0" />
                <span className="max-w-[115px] truncate">{availabilityStatus}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-fullscreen-menu"
              className="w-11 h-11 rounded-full bg-[#20231E] border border-white/10 text-[#F6F7F3] hover:text-[#C5FF3D] hover:border-[#C5FF3D]/40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </motion.header>

      {/* Full-Screen Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-fullscreen-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={transitions.fast}
            className="fixed inset-0 h-dvh z-50 md:hidden bg-[#090A08]/98 backdrop-blur-2xl flex flex-col justify-between p-4 sm:p-6 safe-top safe-bottom overflow-y-auto overscroll-contain"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => handleLinkClick('/')}
                  aria-label={brandName}
                  className="text-base font-semibold text-[#F6F7F3] font-display cursor-pointer h-11 flex items-center shrink-0"
                >
                  {logoUrl && !logoError ? (
                    <img
                      src={logoUrl}
                      alt={brandName}
                      onError={() => setLogoError(true)}
                      className="h-7 w-auto max-w-[140px] object-contain"
                    />
                  ) : (
                    brandName
                  )}
                </button>
                {showAvailability !== false && availabilityStatus && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#151813] border border-white/10 text-[11px] font-semibold text-[#C5FF3D] truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D] shrink-0" />
                    <span className="truncate">{availabilityStatus}</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-11 h-11 rounded-full bg-[#151813] border border-white/12 text-[#F6F7F3] hover:text-[#C5FF3D] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Links */}
            <nav aria-label="Mobile menu" className="py-3 flex-1 flex flex-col justify-center divide-y divide-white/8">
              {navLinks
                .filter(
                  (link) =>
                    link.path !== '/#faq' &&
                    link.label.trim().toLowerCase() !== 'faq'
                )
                .map((link, idx) => {
                  const isActive = isLinkActive(link.path);
                  return (
                    <motion.button
                      key={`${link.label}-${link.path}`}
                      type="button"
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.03, ...transitions.fast }}
                    onClick={() => handleLinkClick(link.path)}
                    className={`w-full min-h-[48px] flex items-center justify-between px-1.5 py-3 text-left transition-colors cursor-pointer ${
                      isActive ? 'text-[#C5FF3D]' : 'text-[#F6F7F3] hover:text-[#C5FF3D]'
                    }`}
                  >
                    <div className="flex items-baseline gap-3.5">
                      <span className="text-[11px] font-semibold text-[#A9AEA4]/75 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-lg sm:text-xl font-semibold font-display">
                        {link.label}
                      </span>
                    </div>

                    <ArrowUpRight
                      className={`w-4 h-4 transition-transform ${
                        isActive ? 'text-[#C5FF3D]' : 'text-[#A0A49B]'
                      }`}
                    />
                  </motion.button>
                );
              })}
            </nav>

            {/* Drawer Footer */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <Button
                variant="primary"
                size="lg"
                className="w-full justify-center"
                hasArrow
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenBookingModal) onOpenBookingModal();
                  else onNavigate('/contact');
                }}
              >
                {ctaLabel || 'Request a Quote'}
              </Button>

              <div
                className={`grid grid-cols-1 ${
                  showGuideButton !== false && onOpenEmailGuide ? 'sm:grid-cols-2' : ''
                } gap-2.5`}
              >
                {showGuideButton !== false && onOpenEmailGuide && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenEmailGuide();
                    }}
                    className="h-11 px-4 rounded-full bg-[#151813] border border-white/10 text-xs font-semibold text-[#F6F7F3] hover:border-[#C5FF3D]/40 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>{guideLabel || 'Pricing Guide'}</span>
                  </button>
                )}

                {sanitizeWhatsAppNumber(contactWhatsapp) && (
                  <a
                    href={`https://wa.me/${sanitizeWhatsAppNumber(contactWhatsapp)}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="min-h-[44px] px-4 rounded-full bg-[#151813] border border-white/12 text-xs font-bold text-[#F6F7F3] hover:border-[#C5FF3D]/40 flex items-center justify-center gap-2 transition-colors min-w-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
                    <span className="truncate">WhatsApp · {contactWhatsapp}</span>
                  </a>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
