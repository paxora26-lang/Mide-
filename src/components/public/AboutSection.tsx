import React from 'react';
import { SiteSettings, SiteStatistic } from '../../types/database';
import { RevealText } from '../motion/RevealText';
import { ParallaxImage } from '../motion/ParallaxImage';
import { AnimatedCounter } from '../motion/AnimatedCounter';
import { SectionCharacterHost } from '../motion/PeekCharacter';
import { resolveDisplayCreatorName } from '../../utils/logic';

export interface AboutSectionProps {
  settings: SiteSettings;
  statistics?: SiteStatistic[];
}

export const AboutSection: React.FC<AboutSectionProps> = ({ settings, statistics }) => {
  const portraitSrc = settings.about_image_url || settings.studio_image_url;
  const displayCreator = resolveDisplayCreatorName(settings);

  return (
    <section id="about" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5 overflow-x-clip">
      <div className="studio-container space-y-10 sm:space-y-16 md:space-y-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-12 lg:gap-16 items-center">
          {/* Left: Studio Photograph with Integrated Editorial Caption & Experience Card */}
          <div className="lg:col-span-5 relative isolate mt-10 sm:mt-0">
            <SectionCharacterHost section="about" />
            <div className="relative z-10 rounded-2xl sm:rounded-3xl overflow-hidden bg-[#151813] border border-white/10 aspect-[4/3.1] sm:aspect-[4/4.6] shadow-2xl">
              <ParallaxImage
                src={portraitSrc}
                alt={`${displayCreator} in the photography studio`}
                offset={22}
                containerClassName="w-full h-full"
                className="w-full h-full object-cover grayscale contrast-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090A08]/85 via-transparent to-transparent pointer-events-none" />

              {/* Top-left studio location caption */}
              {settings.about_show_image_cards !== false &&
                (settings.about_image_badge_text || '').trim() !== '' && (
                  <div className="absolute top-3 left-3 sm:top-4 sm:left-4 px-2.5 sm:px-3 py-1 rounded-full bg-[#090A08]/85 backdrop-blur-md text-[11px] sm:text-xs font-medium text-[#F6F7F3]/95 tracking-wide">
                    {settings.about_image_badge_text}
                  </div>
                )}

              {/* Integrated Bottom-Right Experience Block */}
              {settings.about_show_image_cards !== false && (
                <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-10 w-36 sm:w-48 max-w-[calc(100%-1.5rem)] p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-[#151813]/92 backdrop-blur-md border border-white/12 shadow-xl select-none">
                  <p className="text-2xl sm:text-4xl font-semibold font-display text-[#C5FF3D] leading-none tabular-nums">
                    <AnimatedCounter
                      value={
                        settings.about_experience_years < 10
                          ? `0${settings.about_experience_years}`
                          : `${settings.about_experience_years}`
                      }
                    />
                  </p>
                  {(settings.about_card_subtitle ??
                    'years crafting visual stories for brands and clients') && (
                    <p className="text-[11px] sm:text-xs font-medium text-[#A9AEA4] leading-snug mt-1 sm:mt-1.5">
                      {settings.about_card_subtitle ??
                        'years crafting visual stories for brands and clients'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Typography, Bio & Signature */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-6 w-full lg:justify-self-end">
            <p className="studio-eyebrow">01 / About</p>

            {(settings.about_headline ??
              'Photography driven by art direction, not just aesthetics.') && (
              <RevealText
                as="h2"
                text={
                  settings.about_headline ??
                  'Photography driven by art direction, not just aesthetics.'
                }
                className="type-h2 text-[#F6F7F3] text-balance"
              />
            )}

            {settings.about_bio && (
              <p className="text-sm sm:text-lg text-[#A9AEA4] leading-relaxed w-full">
                {settings.about_bio}
              </p>
            )}

            {/* Signature lockup */}
            <div className="flex items-center gap-3 pt-1 sm:pt-2">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-[#C5FF3D] border-2 border-[#C5FF3D]/40 shrink-0">
                <img
                  src={settings.hero_image_url}
                  alt={displayCreator}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#F6F7F3]">{displayCreator}</h4>
                {(settings.about_signature_role ??
                  'Photographer & Creative Director since 2018') && (
                  <p className="text-xs text-[#A0A49B]">
                    {settings.about_signature_role ??
                      'Photographer & Creative Director since 2018'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 4 KPI Metrics Strip with Vertical Dividers (Optional via about_show_stats, off by default) */}
        {settings.about_show_stats === true && (
          <div className="w-full pt-10 border-t border-white/8 grid grid-cols-2 md:grid-cols-4 gap-x-5 sm:gap-x-6 gap-y-8 md:divide-x md:divide-white/8 items-start justify-between">
            {statistics && statistics.length > 0 ? (
              statistics
                .slice()
                .sort((a, b) => a.order_index - b.order_index)
                .map((stat, idx, arr) => (
                  <div
                    key={stat.id}
                    className={`space-y-1.5 ${idx > 0 ? 'md:pl-8' : ''} ${
                      idx < arr.length - 1 ? 'md:pr-6' : 'md:flex md:flex-col md:items-end md:text-right'
                    }`}
                  >
                    <p className="text-3xl sm:text-4xl lg:text-5xl font-semibold font-display text-[#F6F7F3] tabular-nums">
                      <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                    </p>
                    <p className="text-xs sm:text-sm text-[#A9AEA4] leading-snug">
                      {stat.label}
                    </p>
                  </div>
                ))
            ) : (
              <>
                <div className="space-y-1.5 md:pr-6">
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-semibold font-display text-[#F6F7F3] tabular-nums">
                    <span className="text-[#C5FF3D] text-2xl sm:text-3xl align-top mr-0.5">+</span>
                    <AnimatedCounter value={settings.about_completed_projects} />
                  </p>
                  <p className="text-xs sm:text-sm text-[#A9AEA4] leading-snug">
                    shoots and commercial campaigns delivered
                  </p>
                </div>

                <div className="space-y-1.5 md:px-8">
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-semibold font-display text-[#F6F7F3] tabular-nums">
                    <AnimatedCounter value={settings.about_satisfaction_rate} />
                    <span className="text-[#C5FF3D]">%</span>
                  </p>
                  <p className="text-xs sm:text-sm text-[#A9AEA4] leading-snug">
                    of projects delivered on schedule in 2025
                  </p>
                </div>

                <div className="space-y-1.5 md:px-8">
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-semibold font-display text-[#F6F7F3] tabular-nums">
                    <AnimatedCounter value={settings.about_packaging_count || 32} />
                  </p>
                  <p className="text-xs sm:text-sm text-[#A9AEA4] leading-snug">
                    product and packaging lines photographed
                  </p>
                </div>

                <div className="space-y-1.5 md:pl-8 md:flex md:flex-col md:items-end md:text-right">
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-semibold font-display text-[#F6F7F3] tabular-nums">
                    <AnimatedCounter value={settings.about_awards_count} />
                  </p>
                  <p className="text-xs sm:text-sm text-[#A9AEA4] leading-snug">
                    national photography awards
                  </p>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
