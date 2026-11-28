import React, { useMemo } from 'react';
import { PortfolioGrid } from '../components/public/PortfolioGrid';
import { GreenCtaBanner } from '../components/public/GreenCtaBanner';
import { useCMS } from '../context/CMSContext';
import { PortfolioItem } from '../types/database';
import { RevealText } from '../components/motion/RevealText';
import { selectPublishedContent } from '../utils/logic';

export interface PortfolioPageProps {
  onSelectProject: (project: PortfolioItem) => void;
  onOpenBookingModal: () => void;
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  onSelectProject,
  onOpenBookingModal,
}) => {
  const { content } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);

  return (
    <div className="min-h-dvh bg-[#090A08] text-[#F6F7F3]">
      {/* Page Header */}
      <div className="pt-7 pb-6 sm:pt-14 sm:pb-10 studio-container border-b border-white/5 space-y-2.5 sm:space-y-4">
        <p className="studio-eyebrow">Complete Gallery</p>
        <RevealText
          as="h1"
          text="Published Case Studies &"
          highlightText="Photography."
          className="type-h1 text-[#F6F7F3]"
        />
        <p className="text-sm sm:text-lg text-[#A9AEA4] max-w-2xl leading-relaxed">
          Explore the complete portfolio of commercial campaigns, still-life bottle and packaging photography, fashion lookbooks, and executive portraits.
        </p>
      </div>

      {/* Complete Filterable Portfolio Grid */}
      <PortfolioGrid
        portfolio={publicContent.portfolio}
        categories={publicContent.categories}
        onSelectProject={onSelectProject}
        showAllInitially={true}
      />

      {/* CTA Banner */}
      <GreenCtaBanner settings={publicContent.settings} onOpenBookingModal={onOpenBookingModal} />
    </div>
  );
};
