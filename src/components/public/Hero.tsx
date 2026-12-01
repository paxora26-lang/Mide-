import React from 'react';
import { ArrowDown, ArrowUpRight, Download, Star, Clock, Layers } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { SiteSettings, PortfolioItem } from '../../types/database';
import { RevealText } from '../motion/RevealText';
import { RevealImage } from '../motion/RevealImage';
import { MagneticButton } from '../motion/MagneticButton';
import { useMotionSettings } from '../motion/MotionProvider';
import { transitions } from '../../lib/motion/transitions';
import { variants } from '../../lib/motion/variants';
import { SectionCharacterHost } from '../motion/PeekCharacter';
import { resolveDisplayCreatorName } from '../../utils/logic';

export interface HeroProps {
  settings: SiteSettings;
  featuredCase?: PortfolioItem;
  onExploreCases: () => void;
  onContactClick: () => void;
  onSelectCase?: (caseItem: PortfolioItem) => void;
}

export const Hero: React.FC<HeroProps> = ({
  settings,
  featuredCase,
  onExploreCases,
  onContactClick,
  onSelectCase,
}) => {
  const { isAnimated } = useMotionSettings();

  return (
    <section className="relative pt-3.5 pb-8 sm:pt-8 sm:pb-20 md:pt-12 md:pb-24 overflow-x-clip border-b border-white/5">
      <div className="hidden sm:block absolute top-0 right-1/4 w-[520px] h-[520px] bg-[#C5FF3D]/[0.04] rounded-full blur-[110px] pointer-events-none" />

      <div className="studio-container">
        {/* Top Editorial Eyebrow Row */}
        <motion.div
          initial={isAnimated ? { opacity: 0, y: 8 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...transitions.smooth, delay: 0.04 }}
          className="flex items-center font-medium text-[#A9AEA4] mb-3 sm:mb-7"
        >
          <span className="text-[11px] sm:text-xs tracking-[0.03em] sm:tracking-[0.06em] [word-spacing:0.05em] sm:[word-spacing:0.12em] text-[#D7DBD2] leading-snug">
            {(() => {
              const role = (settings.creator_role || '').trim();
              const loc = (settings.location || settings.contact_location_text || '')
                .split('·')[0]
                .trim();
              if (!role) return loc;
              if (role.includes('·') || !loc) return role;
              return `${role} · ${loc}`;
            })()}
          </span>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-12 lg:gap-8 items-center">
          {/* Left Column: Typographic Hierarchy (7 columns on desktop) */}
          <div className="lg:col-span-7 space-y-3.5 sm:space-y-7">
            {/* Display Headline */}
            <div className="max-w-2xl">
              <RevealText
                as="h1"
                text={settings.hero_headline_prefix}
                highlightText={settings.hero_headline_highlight}
                delay={0.08}
                className="type-display text-[#F6F7F3] text-balance"
              />
            </div>

            {/* Lead copy */}
            <motion.p
              initial={isAnimated ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...transitions.cinematic, delay: 0.18 }}
              className="text-sm sm:text-lg text-[#A9AEA4] max-w-lg leading-relaxed"
            >
              {settings.hero_subtitle}
            </motion.p>

            {/* Primary & Secondary Action Buttons (CMS-Controlled) */}
            <motion.div
              initial={isAnimated ? { opacity: 0, y: 12 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...transitions.cinematic, delay: 0.24 }}
              className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-2.5 sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:gap-3 pt-1"
            >
              <MagneticButton strength={0.2} className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="lg"
                  hasArrow
                  onClick={onExploreCases}
                  className="w-full sm:w-auto justify-center !h-11 sm:!h-12 !px-3 sm:!px-6 !text-xs sm:!text-sm"
                >
                  {settings.hero_secondary_cta_text ||
                    settings.hero_cta_secondary_label ||
                    'Explore Portfolio'}
                </Button>
              </MagneticButton>
              <MagneticButton strength={0.14} className="w-full sm:w-auto">
                <Button
                  variant="outline"
                  size="lg"
                  icon={<Download className="hidden sm:block w-3.5 h-3.5 text-[#F6F7F3]" />}
                  className="w-full sm:w-auto justify-center !h-11 sm:!h-12 !px-3 sm:!px-6 !text-xs sm:!text-sm"
                  onClick={onContactClick}
                >
                  {settings.hero_primary_cta_text ||
                    settings.hero_cta_primary_label ||
                    'Request a Quote'}
                </Button>
              </MagneticButton>
            </motion.div>

            {/* Featured Case Quick Pill + Scroll Hint (Toggleable in CMS, off by default) */}
            {featuredCase && settings.hero_show_featured_case === true && (
              <motion.div
                initial={isAnimated ? { opacity: 0, y: 12 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...transitions.smooth, delay: 0.48 }}
                className="pt-1 flex flex-wrap items-center gap-4 sm:gap-6"
              >
                <button
                  type="button"
                  onClick={() => onSelectCase && onSelectCase(featuredCase)}
                  className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-3.5 p-2.5 pr-4 sm:pr-6 rounded-2xl bg-[#151813] border border-white/10 hover:border-[#C5FF3D]/45 transition-all text-left group cursor-pointer shadow-lg"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={featuredCase.cover_image}
                      alt={featuredCase.title}
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium text-[#A9AEA4] block">
                        {settings.hero_featured_badge_label ?? 'Featured Case Study'}
                      </span>
                      <span className="text-sm font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors block leading-snug truncate">
                        {featuredCase.title}
                      </span>
                      <span className="text-xs text-[#A9AEA4] block truncate">
                        {featuredCase.category} · {featuredCase.year}
                      </span>
                    </div>
                  </div>
                  <span className="sm:hidden w-8 h-8 rounded-full bg-[#20231E] text-[#C5FF3D] flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onExploreCases}
                  className="hidden sm:inline-flex items-center gap-2.5 text-xs text-[#A9AEA4] hover:text-[#F6F7F3] font-medium tracking-wide cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center text-[#F6F7F3]">
                    <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
                  </span>
                  <span>Scroll to view work</span>
                </button>
              </motion.div>
            )}
          </div>

          {/* Right Column: Architectural Portrait Frame + Clean Stat Cards (5 columns) */}
          <div className="lg:col-span-5 relative mt-14 sm:mt-0 flex flex-col items-center lg:items-end justify-self-end w-full">
            <div className="relative w-full max-w-[325px] sm:max-w-[440px] lg:ml-auto aspect-[4/3.65] sm:aspect-[4/4.8] flex items-end justify-center lg:justify-end">
              {/* Subtle Architectural Offset Frame */}
              <div className="absolute -bottom-1.5 sm:-bottom-2 right-1 sm:right-2 w-[84%] h-[88%] rounded-2xl sm:rounded-3xl border border-[#C5FF3D]/25 bg-[#C5FF3D]/[0.04] pointer-events-none" />

              {/* Main Photographer Portrait */}
              <div className="relative isolate z-10 w-[92%] sm:w-[90%] lg:w-[92%] h-[95%]">
                <SectionCharacterHost section="hero" />
                <div className="relative z-10 w-full h-full rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 bg-[#151813] shadow-2xl">
                  <RevealImage
                    src={settings.hero_image_url}
                    alt={resolveDisplayCreatorName(settings)}
                    priority={true}
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover object-top filter contrast-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090A08]/80 via-transparent to-transparent pointer-events-none" />
                </div>
              </div>

              {/* Badge 1 (Top Right): Circular Spinning Stamp (CMS-Editable & Toggleable) */}
              {settings.hero_show_stamp !== false && (
                <motion.div
                  variants={isAnimated ? variants.badgeSpring : undefined}
                  initial={isAnimated ? 'hidden' : false}
                  animate={isAnimated ? 'visible' : undefined}
                  transition={{ delay: 0.35 }}
                  className="absolute top-1.5 right-1 sm:top-3 sm:-right-2 z-20 w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-[#090A08]/90 backdrop-blur-md border border-white/12 flex items-center justify-center p-1 sm:p-1.5 shadow-xl select-none"
                >
                  <motion.svg
                    animate={isAnimated ? { rotate: 360 } : undefined}
                    transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
                    viewBox="0 0 100 100"
                    className="w-full h-full"
                  >
                    <defs>
                      <path
                        id="heroBadgeCircle"
                        d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
                      />
                    </defs>
                    <text className="fill-[#F6F7F3] text-[8.2px] font-sans font-semibold uppercase tracking-[0.14em]">
                      <textPath href="#heroBadgeCircle" startOffset="0%">
                        {settings.hero_stamp_text ?? '• AVAILABLE FOR PROJECTS • 2026'}
                      </textPath>
                    </text>
                  </motion.svg>
                  <div className="absolute w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-[#C5FF3D] text-[#090A08] flex items-center justify-center">
                    <ArrowUpRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.25]" />
                  </div>
                </motion.div>
              )}

              {/* Desktop / Tablet Floating Picture Cards — Uniform hairline glass cards */}
              {settings.hero_show_floating_cards !== false && (
                <>
                  {/* Card 1: Upper-Left (Optional via hero_show_card_1) */}
                  {settings.hero_show_card_1 === true &&
                    (settings.hero_card_1_title ?? `${settings.about_experience_years} years`) && (
                      <motion.div
                        variants={isAnimated ? variants.badgeSpring : undefined}
                        initial={isAnimated ? 'hidden' : false}
                        animate={isAnimated ? 'visible' : undefined}
                        transition={{ delay: 0.48 }}
                        className="hidden sm:flex absolute top-8 -left-2 sm:top-10 sm:-left-4 z-20 px-4 py-2.5 rounded-2xl bg-[#151813]/92 backdrop-blur-md border border-white/12 items-center gap-2.5 shadow-xl"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
                        <div>
                          <p className="text-xs font-bold text-[#F6F7F3] leading-none tabular-nums">
                            {settings.hero_card_1_title ?? `${settings.about_experience_years} years`}
                          </p>
                          <p className="text-[11px] text-[#A9AEA4] mt-1 leading-none">
                            {settings.hero_card_1_subtitle ?? 'of craft'}
                          </p>
                        </div>
                      </motion.div>
                    )}

                  {/* Card 2: Lower-Right */}
                  {(settings.hero_card_2_title ?? `+${settings.about_completed_projects} brands`) && (
                    <motion.div
                      variants={isAnimated ? variants.badgeSpring : undefined}
                      initial={isAnimated ? 'hidden' : false}
                      animate={isAnimated ? 'visible' : undefined}
                      transition={{ delay: 0.54 }}
                      className="hidden sm:flex absolute bottom-24 -right-2 sm:bottom-28 sm:-right-4 z-20 px-4 py-2.5 rounded-2xl bg-[#151813]/92 backdrop-blur-md border border-white/12 items-center gap-2.5 shadow-xl"
                    >
                      <Layers className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-[#F6F7F3] leading-none tabular-nums">
                          {settings.hero_card_2_title ??
                            `+${settings.about_completed_projects} brands`}
                        </p>
                        <p className="text-[11px] text-[#A9AEA4] mt-1 leading-none">
                          {settings.hero_card_2_subtitle ?? 'delivered since 2018'}
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {/* Card 3: Bottom-Left */}
                  {(settings.hero_card_3_title ?? '5.0 · 62') && (
                    <motion.div
                      variants={isAnimated ? variants.badgeSpring : undefined}
                      initial={isAnimated ? 'hidden' : false}
                      animate={isAnimated ? 'visible' : undefined}
                      transition={{ delay: 0.6 }}
                      className="hidden sm:flex absolute bottom-5 left-2 sm:bottom-6 sm:-left-2 z-20 px-4 py-2.5 rounded-2xl bg-[#151813]/92 backdrop-blur-md border border-white/12 items-center gap-2.5 shadow-xl"
                    >
                      <Star className="w-3.5 h-3.5 text-[#C5FF3D] fill-current shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-[#F6F7F3] leading-none tabular-nums">
                          {settings.hero_card_3_title ?? '5.0 · 62'}
                        </p>
                        <p className="text-[11px] text-[#A9AEA4] mt-1 leading-none">
                          {settings.hero_card_3_subtitle ?? 'client reviews'}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </>
              )}
            </div>

            {/* Mobile-First Dedicated Stat Strip (< 640px) — aligned flush & centered to the portrait box */}
            {settings.hero_show_floating_cards !== false && (
              <div
                className={`grid ${
                  settings.hero_show_card_1 === true ? 'grid-cols-3' : 'grid-cols-2'
                } gap-2.5 w-full max-w-[325px] mx-auto px-[4%] sm:hidden mt-4`}
              >
                {settings.hero_show_card_1 === true && (
                  <div className="px-2.5 py-2.5 rounded-xl bg-[#151813] border border-white/10 space-y-1 text-center">
                    <p className="text-xs font-bold text-[#F6F7F3] leading-none tabular-nums">
                      {settings.hero_card_1_title ?? `${settings.about_experience_years} years`}
                    </p>
                    <p className="text-[11px] text-[#A9AEA4] leading-tight">
                      {settings.hero_card_1_subtitle ?? 'of craft'}
                    </p>
                  </div>
                )}

                <div className="px-2.5 py-2.5 rounded-xl bg-[#151813] border border-white/10 space-y-1 text-center">
                  <p className="text-xs font-bold text-[#F6F7F3] leading-none tabular-nums">
                    {settings.hero_card_2_title ?? `+${settings.about_completed_projects}`}
                  </p>
                  <p className="text-[11px] text-[#A9AEA4] leading-tight">
                    {settings.hero_card_2_subtitle ?? 'brands'}
                  </p>
                </div>

                <div className="px-2.5 py-2.5 rounded-xl bg-[#151813] border border-white/10 space-y-1 text-center">
                  <p className="text-xs font-bold text-[#F6F7F3] leading-none tabular-nums">
                    {settings.hero_card_3_title ?? '5.0 · 62'}
                  </p>
                  <p className="text-[11px] text-[#A9AEA4] leading-tight">
                    {settings.hero_card_3_subtitle ?? 'client reviews'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
