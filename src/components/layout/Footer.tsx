import React from 'react';
import { Instagram, Mail, MessageSquare, ArrowUpRight } from 'lucide-react';
import { NavigationItem, ServiceItem } from '../../types/database';
import { sanitizeWhatsAppNumber, normalizeInstagramUrl } from '../../utils/logic';

export interface FooterProps {
  brandName?: string;
  logoUrl?: string;
  watermarkText?: string;
  tagline?: string;
  contactEmail?: string;
  contactWhatsapp?: string;
  contactInstagram?: string;
  location?: string;
  navigationItems?: NavigationItem[];
  services?: ServiceItem[];
  copyrightText?: string;
  creditText?: string;
  showWatermark?: boolean;
  showGuideButton?: boolean;
  guideLabel?: string;
  onNavigate: (path: string) => void;
  onOpenEmailGuide?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  brandName = 'Midecoys Photography',
  logoUrl = '',
  watermarkText = '',
  tagline = 'Signature photography, lighting direction, and visual systems for authentic brands and real stories.',
  contactEmail = 'hello@midecoys.studio',
  contactWhatsapp = '',
  contactInstagram = '@midecoys',
  location = '',
  navigationItems,
  services,
  copyrightText = 'Studio Production',
  creditText = 'All rights reserved',
  showWatermark = true,
  showGuideButton = true,
  guideLabel = 'Get Studio Guide',
  onNavigate,
  onOpenEmailGuide,
}) => {
  const [logoError, setLogoError] = React.useState(false);

  React.useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);
  const defaultNav = [
    { label: 'About', url: '/about' },
    { label: 'Services', url: '/services' },
    { label: 'Portfolio', url: '/portfolio' },
    { label: 'Packages', url: '/packages' },
    { label: 'FAQ & Contact', url: '/contact' },
  ];

  const visibleNav =
    navigationItems && navigationItems.length > 0
      ? navigationItems
          .filter((n) => n.visibility !== false)
          .sort((a, b) => a.position - b.position)
      : defaultNav;

  const visibleServices =
    services && services.length > 0
      ? services
          .filter((s) => s.published !== false && s.visibility !== false)
          .sort((a, b) => a.order_index - b.order_index)
          .slice(0, 5)
          .map((s) => s.title)
      : [
          'Commercial Photography',
          'Packaging & Still Life',
          'Fashion Editorials',
          'Portraits & Weddings',
          'Art Direction',
        ];

  return (
    <footer className="w-full bg-[#090A08] border-t border-white/8 pt-10 sm:pt-14 lg:pt-16 pb-[calc(5.25rem_+_env(safe-area-inset-bottom))] md:pb-8 overflow-hidden relative">
      <div className="studio-container text-left">
        <div className="grid grid-cols-2 sm:grid-cols-12 gap-x-6 gap-y-8 sm:gap-x-8 sm:gap-y-8 lg:gap-x-10 pb-8 sm:pb-12 lg:pb-14 border-b border-white/8 items-start text-left">
          {/* Brand Info — Horizontal split banner on tablet (sm..md), left column on desktop (lg+) */}
          <div className="col-span-2 sm:col-span-12 lg:col-span-4 flex flex-col sm:flex-row sm:items-end sm:justify-between lg:flex-col lg:items-start lg:justify-start gap-5 sm:gap-6 lg:gap-4 pb-6 sm:pb-8 lg:pb-0 border-b border-white/8 lg:border-b-0 text-left">
            <div className="space-y-2.5 sm:space-y-3 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                aria-label={brandName}
                data-testid="footer-brand"
                className="min-h-[44px] sm:min-h-0 inline-flex items-center text-xl sm:text-2xl font-semibold tracking-normal text-[#F6F7F3] font-display hover:text-[#C5FF3D] transition-colors cursor-pointer text-left"
              >
                {logoUrl && !logoError ? (
                  <img
                    src={logoUrl}
                    alt={brandName}
                    onError={() => setLogoError(true)}
                    className="h-8 sm:h-10 w-auto max-w-[180px] sm:max-w-[220px] object-contain"
                  />
                ) : (
                  brandName
                )}
              </button>
              <p className="text-xs sm:text-sm text-[#A9AEA4] max-w-sm lg:max-w-xs leading-relaxed text-left">
                {tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-start sm:justify-end lg:justify-start gap-2.5 shrink-0 lg:pt-1">
              {(() => {
                const igUrl = normalizeInstagramUrl(contactInstagram);
                if (!igUrl) return null;
                return (
                  <a
                    href={igUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label="Instagram"
                    className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[#151813] border border-white/10 flex items-center justify-center text-[#A0A49B] hover:text-[#C5FF3D] hover:border-[#C5FF3D]/50 transition-colors"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                );
              })()}
              {sanitizeWhatsAppNumber(contactWhatsapp) && (
                <a
                  href={`https://wa.me/${sanitizeWhatsAppNumber(contactWhatsapp)}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="WhatsApp"
                  className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[#151813] border border-white/10 flex items-center justify-center text-[#A0A49B] hover:text-[#C5FF3D] hover:border-[#C5FF3D]/50 transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                </a>
              )}
              {(contactEmail || '').trim() && (
                <a
                  href={`mailto:${contactEmail.trim()}`}
                  aria-label="Email"
                  className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[#151813] border border-white/10 flex items-center justify-center text-[#A0A49B] hover:text-[#C5FF3D] hover:border-[#C5FF3D]/50 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                </a>
              )}

              {showGuideButton !== false && onOpenEmailGuide && (
                <button
                  type="button"
                  onClick={onOpenEmailGuide}
                  className="min-h-[44px] sm:min-h-0 sm:h-10 px-4 rounded-full bg-[#151813] border border-white/10 text-xs font-semibold text-[#F6F7F3] hover:border-[#C5FF3D]/45 hover:text-[#C5FF3D] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{guideLabel || 'Get Studio Guide'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <div className="col-span-1 sm:col-span-3 lg:col-span-2 space-y-2.5 sm:space-y-3.5 text-left min-w-0">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A9AEA4]">
              Navigation
            </h4>
            <ul className="space-y-0.5 sm:space-y-2 text-xs sm:text-sm text-[#F6F7F3]/85 font-medium">
              {visibleNav.map((item) => (
                <li key={`${item.label}-${item.url}`}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.url)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center py-0.5 hover:text-[#C5FF3D] transition-colors cursor-pointer text-left break-words"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Services Quick Links */}
          <div className="col-span-1 sm:col-span-5 lg:col-span-3 space-y-2.5 sm:space-y-3.5 text-left min-w-0">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A9AEA4]">
              Services
            </h4>
            <ul className="space-y-0.5 sm:space-y-2 text-xs sm:text-sm text-[#F6F7F3]/85 font-medium">
              {visibleServices.map((srvTitle) => (
                <li key={srvTitle}>
                  <button
                    type="button"
                    onClick={() => onNavigate('/services')}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 inline-flex items-center py-0.5 hover:text-[#C5FF3D] transition-colors cursor-pointer text-left break-words"
                  >
                    {srvTitle}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Direct Contact Channels */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-3 space-y-2.5 sm:space-y-3.5 flex flex-col items-start text-left min-w-0">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A9AEA4]">
              Contact
            </h4>
            <div className="space-y-2 text-xs sm:text-sm text-[#F6F7F3]/85 font-medium text-left break-words max-w-full">
              <p className="break-all sm:break-words">{contactEmail}</p>
              <p>{contactWhatsapp}</p>
              <p>{contactInstagram}</p>
              <p className="text-[#A9AEA4]">{location.split('·')[0].trim()}</p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="pt-6 pb-2 sm:pt-7 sm:pb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4 text-xs text-[#A9AEA4]/80 text-left">
          <p>
            © {new Date().getFullYear()} {brandName}
            {copyrightText ? ` · ${copyrightText}` : ''}
          </p>
          <div className="flex flex-wrap items-center justify-start sm:justify-end gap-4 sm:gap-6">
            <span>{creditText}</span>
          </div>
        </div>

        {/* Giant Editorial Watermark Wordmark */}
        {showWatermark !== false && (
          <div
            aria-hidden="true"
            data-testid="footer-watermark"
            className="pt-2 sm:pt-3 select-none pointer-events-none overflow-hidden text-left"
          >
            <span className="block font-display font-semibold uppercase text-[10.5vw] sm:text-[9.2vw] lg:text-[7.5rem] leading-[0.88] tracking-[0.02em] text-white/[0.03] whitespace-nowrap">
              {(watermarkText?.trim() || brandName).toUpperCase()}
            </span>
          </div>
        )}
      </div>
    </footer>
  );
};
