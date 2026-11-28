import React, { useMemo } from 'react';
import { PricingPackages } from '../components/public/PricingPackages';
import { FaqSection } from '../components/public/FaqSection';
import { GreenCtaBanner } from '../components/public/GreenCtaBanner';
import { useCMS } from '../context/CMSContext';
import { RevealText } from '../components/motion/RevealText';
import { selectPublishedContent } from '../utils/logic';

export interface PackagesPageProps {
  onOpenBookingModal: (packageName?: string) => void;
}

export const PackagesPage: React.FC<PackagesPageProps> = ({ onOpenBookingModal }) => {
  const { content } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);

  return (
    <div className="min-h-dvh bg-[#090A08] text-[#F6F7F3]">
      {/* Header */}
      <div className="pt-7 pb-6 sm:pt-14 sm:pb-10 studio-container border-b border-white/5 space-y-2.5 sm:space-y-4">
        <p className="studio-eyebrow">Packages & Pricing</p>
        <RevealText
          as="h1"
          text="Investment with"
          highlightText="proven return."
          className="type-h1 text-[#F6F7F3]"
        />
        <p className="text-sm sm:text-lg text-[#A9AEA4] max-w-2xl leading-relaxed">
          No hidden fees or vague terms. Choose the ideal package for your company's current stage or request a tailored production proposal.
        </p>
      </div>

      <PricingPackages
        packages={publicContent.packages}
        categories={publicContent.categories}
        currencySymbol={publicContent.settings.currency_symbol}
        onSelectPackage={(pkg) => onOpenBookingModal(pkg.name)}
      />

      <FaqSection faqs={publicContent.faqs} settings={publicContent.settings} />

      <GreenCtaBanner settings={publicContent.settings} onOpenBookingModal={onOpenBookingModal} />
    </div>
  );
};
