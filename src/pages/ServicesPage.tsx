import React, { useMemo } from 'react';
import { ServicesSection } from '../components/public/ServicesSection';
import { FaqSection } from '../components/public/FaqSection';
import { GreenCtaBanner } from '../components/public/GreenCtaBanner';
import { useCMS } from '../context/CMSContext';
import { RevealText } from '../components/motion/RevealText';
import { selectPublishedContent } from '../utils/logic';

export interface ServicesPageProps {
  onOpenBookingModal: (serviceName?: string) => void;
}

export const ServicesPage: React.FC<ServicesPageProps> = ({ onOpenBookingModal }) => {
  const { content } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);

  return (
    <div className="min-h-dvh bg-[#090A08] text-[#F6F7F3]">
      {/* Header */}
      <div className="pt-7 pb-6 sm:pt-14 sm:pb-10 studio-container border-b border-white/5 space-y-2.5 sm:space-y-4">
        <p className="studio-eyebrow">Visual Solutions</p>
        <RevealText
          as="h1"
          text="Photography Services &"
          highlightText="Art Direction."
          className="type-h1 text-[#F6F7F3]"
        />
        <p className="text-sm sm:text-lg text-[#A9AEA4] max-w-2xl leading-relaxed">
          From lighting moodboard conception to fine-art retouching of every pixel, explore the services engineered to propel discerning brands.
        </p>
      </div>

      <ServicesSection
        services={publicContent.services}
        onSelectService={(srv) => onOpenBookingModal(srv.title)}
        onOpenBookingModal={onOpenBookingModal}
      />

      <FaqSection faqs={publicContent.faqs} settings={publicContent.settings} />

      <GreenCtaBanner settings={publicContent.settings} onOpenBookingModal={onOpenBookingModal} />
    </div>
  );
};
