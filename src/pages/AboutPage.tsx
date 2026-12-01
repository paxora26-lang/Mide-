import React, { useMemo } from 'react';
import { AboutSection } from '../components/public/AboutSection';
import { GreenCtaBanner } from '../components/public/GreenCtaBanner';
import { useCMS } from '../context/CMSContext';
import { RevealText } from '../components/motion/RevealText';
import { selectPublishedContent } from '../utils/logic';

export interface AboutPageProps {
  onOpenBookingModal: () => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ onOpenBookingModal }) => {
  const { content } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);
  const primaryLocation = (
    publicContent.settings.location ||
    publicContent.settings.contact_location_text ||
    ''
  )
    .split('·')[0]
    .trim();

  return (
    <div className="min-h-dvh bg-[#090A08] text-[#F6F7F3]">
      {/* Page Header */}
      <div className="pt-7 pb-6 sm:pt-14 sm:pb-12 studio-container border-b border-white/5 space-y-2.5 sm:space-y-4">
        <p className="studio-eyebrow">Studio & Trajectory</p>
        <RevealText
          as="h1"
          text="The story behind the"
          highlightText="light."
          className="type-h1 text-[#F6F7F3]"
        />
        <p className="text-sm sm:text-lg text-[#A9AEA4] max-w-2xl leading-relaxed">
          {primaryLocation
            ? `Based in ${primaryLocation} and serving brands worldwide, we craft imagery and visual systems that elevate the perceived value of products, brands, and executives.`
            : 'Serving brands and clients worldwide, we craft imagery and visual systems that elevate the perceived value of products, brands, and executives.'}
        </p>
      </div>

      {/* Main About Component */}
      <AboutSection settings={publicContent.settings} statistics={publicContent.statistics} />

      {/* CTA Banner */}
      <GreenCtaBanner settings={publicContent.settings} onOpenBookingModal={onOpenBookingModal} />
    </div>
  );
};
