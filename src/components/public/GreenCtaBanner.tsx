import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SiteSettings } from '../../types/database';
import { MagneticButton } from '../motion/MagneticButton';
import { SectionCharacterHost } from '../motion/PeekCharacter';
import { resolveDisplayCreatorName } from '../../utils/logic';

export interface GreenCtaBannerProps {
  settings: SiteSettings;
  onOpenBookingModal?: () => void;
}

export const GreenCtaBanner: React.FC<GreenCtaBannerProps> = ({
  settings,
  onOpenBookingModal,
}) => {
  const bannerBadge = settings.availability_status ?? settings.cta_banner_badge ?? 'Bookings Open · Dec';
  const bannerSubtext = settings.cta_banner_subheadline ?? settings.cta_banner_subtext ?? '';
  const bannerButtonText =
    settings.cta_banner_button_text ?? settings.cta_banner_button_label ?? 'Book a Session Now';
  const bannerHeadline = settings.cta_banner_headline ?? 'Shall we plan your next shoot?';

  return (
    <section className="py-8 sm:py-14 md:py-16 bg-[#090A08] border-b border-white/5 overflow-x-clip">
      <div className="studio-container">
        <div className="relative isolate">
          <SectionCharacterHost section="cta_banner" />
          <div className="relative z-10 rounded-2xl sm:rounded-[32px] bg-[#C5FF3D] text-[#090A08] overflow-hidden p-5 sm:p-12 lg:p-14 shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center relative z-10">
            {/* Left Content (8 cols) */}
            <div className="lg:col-span-8 space-y-3 sm:space-y-5">
              <div className="flex items-center gap-3">
                <div className="lg:hidden w-10 h-10 rounded-full overflow-hidden bg-[#090A08] border border-[#090A08]/20 shrink-0">
                  <img
                    src={settings.hero_image_url}
                    alt={resolveDisplayCreatorName(settings)}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.07em] text-[#090A08]/80">
                  {bannerBadge}
                </p>
              </div>

              {bannerHeadline && (
                <h2 className="type-h1 text-[#090A08] max-w-xl text-balance">
                  {bannerHeadline}
                </h2>
              )}

              {bannerSubtext && (
                <p className="text-[13px] sm:text-base text-[#090A08]/85 max-w-xl leading-relaxed font-medium">
                  {bannerSubtext}
                </p>
              )}

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-5 pt-1.5 sm:pt-2">
                <MagneticButton strength={0.18} className="w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onOpenBookingModal}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 h-11 sm:h-12 rounded-full bg-[#090A08] text-[#F6F7F3] font-bold text-xs sm:text-sm hover:bg-zinc-900 transition-colors shadow-xl group cursor-pointer"
                  >
                    <span>{bannerButtonText}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#C5FF3D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                  </button>
                </MagneticButton>
              </div>
            </div>

            {/* Right Framed Portrait (Desktop 4 cols) */}
            <div className="hidden lg:flex lg:col-span-4 justify-end items-center">
              <div className="w-56 aspect-[4/4.2] rounded-3xl overflow-hidden bg-[#090A08] border border-[#090A08]/15 shadow-2xl">
                <img
                  src={settings.hero_image_url}
                  alt={resolveDisplayCreatorName(settings)}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
};
