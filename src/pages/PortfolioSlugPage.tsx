import React, { useMemo } from 'react';
import { ArrowLeft, Camera, Calendar, User, Check } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useCMS } from '../context/CMSContext';
import { RevealImage } from '../components/motion/RevealImage';
import { selectPublishedContent } from '../utils/logic';

export interface PortfolioSlugPageProps {
  slug: string;
  onBack: () => void;
  onNavigateSlug: (slug: string) => void;
  onOpenBookingModal: (projectName?: string) => void;
}

export const PortfolioSlugPage: React.FC<PortfolioSlugPageProps> = ({
  slug,
  onBack,
  onNavigateSlug,
  onOpenBookingModal,
}) => {
  const { content } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);

  const currentProject = publicContent.portfolio.find((p) => p.slug === slug);

  if (!currentProject) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center py-16 bg-[#090A08]">
        <div className="studio-container max-w-xl">
          <EmptyState
            icon={<Camera className="w-5 h-5" />}
            title="Project not found"
            description="The requested case study is unavailable or has been archived."
            actionLabel="Back to Portfolio"
            onAction={onBack}
            darkTheme={true}
          />
        </div>
      </div>
    );
  }

  const currentIndex = publicContent.portfolio.findIndex((p) => p.id === currentProject.id);
  const prevProject = currentIndex > 0 ? publicContent.portfolio[currentIndex - 1] : null;
  const nextProject =
    currentIndex < publicContent.portfolio.length - 1
      ? publicContent.portfolio[currentIndex + 1]
      : null;

  return (
    <div className="min-h-dvh bg-[#090A08] text-[#F6F7F3] pb-16 sm:pb-24">
      {/* Top Bar with Back Button */}
      <div className="studio-container pt-5 pb-3 sm:pt-10 sm:pb-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 text-xs font-semibold text-[#A0A49B] hover:text-[#C5FF3D] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all case studies</span>
        </button>
      </div>

      {/* Hero Section */}
      <div className="studio-container space-y-6 sm:space-y-8">
        <div className="space-y-3 sm:space-y-4 max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
            <span className="font-semibold text-[#C5FF3D]">
              {currentProject.category}
            </span>
            <span className="text-white/25">·</span>
            <span className="text-[#A9AEA4]">
              {currentProject.client} · {currentProject.year}
            </span>
          </div>

          <h1 className="type-h1 text-[#F6F7F3]">{currentProject.title}</h1>

          <p className="text-sm sm:text-lg text-[#A9AEA4] leading-relaxed">
            {currentProject.summary}
          </p>
        </div>

        {/* Hero Image Container */}
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#151813] aspect-[4/3] sm:aspect-[16/9] border border-white/10 shadow-2xl">
          <RevealImage
            src={currentProject.cover_image}
            alt={currentProject.title}
            priority={true}
            containerClassName="w-full h-full"
            className="w-full h-full object-cover"
          />
          {currentProject.metrics_badge && (
            <div className="absolute bottom-3 left-3 sm:bottom-6 sm:left-6 px-3 py-1.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-[#C5FF3D] text-[#090A08] font-extrabold text-xs sm:text-sm shadow-xl">
              {currentProject.metrics_badge}
            </div>
          )}
        </div>

        {/* Technical Specs Hairline Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border-y border-white/10 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
          <div className="py-4 sm:pr-6 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#A9AEA4]">
              <User className="w-3.5 h-3.5 text-[#C5FF3D]" />
              <span>Client</span>
            </div>
            <p className="text-sm font-semibold text-[#F6F7F3]">{currentProject.client}</p>
          </div>

          <div className="py-4 sm:px-6 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#A9AEA4]">
              <Calendar className="w-3.5 h-3.5 text-[#C5FF3D]" />
              <span>Release Year</span>
            </div>
            <p className="text-sm font-semibold text-[#F6F7F3] tabular-nums">{currentProject.year}</p>
          </div>

          <div className="py-4 sm:pl-6 space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#A9AEA4]">
              <Camera className="w-3.5 h-3.5 text-[#C5FF3D]" />
              <span>Camera & Lighting Gear</span>
            </div>
            <p className="text-sm font-semibold text-[#F6F7F3]">
              {currentProject.camera_gear || 'Sony GM 90mm Macro / Broncolor'}
            </p>
          </div>
        </div>

        {/* Deep Dive Description */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 pt-8 border-t border-white/8 items-start">
          <div className="lg:col-span-8 space-y-6">
            <h3 className="text-2xl font-semibold font-display text-[#F6F7F3]">
              About the Production
            </h3>
            <p className="text-base text-[#A9AEA4] leading-relaxed whitespace-pre-line">
              {currentProject.description}
            </p>
          </div>

          <div className="lg:col-span-4 p-6 rounded-3xl bg-[#151813] border border-white/10 space-y-6">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A9AEA4]">
              Project Deliverables
            </h4>
            <div className="space-y-3">
              {(currentProject.deliverables || []).map((del, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs text-[#F6F7F3]/90">
                  <div className="w-4 h-4 rounded-full bg-[#20231E] border border-[#C5FF3D]/35 flex items-center justify-center text-[#C5FF3D] shrink-0 mt-0.5">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>{del}</span>
                </div>
              ))}
            </div>

            <Button
              variant="primary"
              size="md"
              hasArrow
              className="w-full justify-center"
              onClick={() => onOpenBookingModal(currentProject.title)}
            >
              Request a similar quote
            </Button>
          </div>
        </div>

        {/* Gallery of Images */}
        {currentProject.gallery_images && currentProject.gallery_images.length > 0 && (
          <div className="pt-12 space-y-6 border-t border-white/8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-2xl font-semibold font-display text-[#F6F7F3]">
                Image Gallery
              </h3>
              <span className="text-xs font-medium text-[#A9AEA4] tabular-nums">
                {currentProject.gallery_images.length} photograph
                {currentProject.gallery_images.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {currentProject.gallery_images.map((img, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl overflow-hidden bg-[#151813] aspect-[4/3] border border-white/8"
                >
                  <img
                    src={img}
                    alt={`${currentProject.title} - ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Next / Previous Project Navigation */}
        <div className="pt-10 sm:pt-16 mt-10 sm:mt-16 border-t border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {prevProject ? (
            <button
              type="button"
              onClick={() => onNavigateSlug(prevProject.slug)}
              className="min-h-[44px] py-1.5 text-left group cursor-pointer min-w-0"
            >
              <span className="text-xs font-medium text-[#A9AEA4] block">
                ← Previous Project
              </span>
              <span className="text-base font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors block truncate">
                {prevProject.title}
              </span>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {nextProject && (
            <button
              type="button"
              onClick={() => onNavigateSlug(nextProject.slug)}
              className="min-h-[44px] py-1.5 text-left sm:text-right group cursor-pointer min-w-0"
            >
              <span className="text-xs font-medium text-[#A9AEA4] block">
                Next Project →
              </span>
              <span className="text-base font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors block truncate">
                {nextProject.title}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
