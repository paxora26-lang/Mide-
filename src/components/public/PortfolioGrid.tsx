import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { Camera } from 'lucide-react';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { PortfolioItem, ProjectCategory, PortfolioCategoryRecord } from '../../types/database';
import { RevealText } from '../motion/RevealText';
import { StudioCategoryNav, StudioCategoryNavItem } from './StudioCategoryNav';
import { SectionCharacterHost } from '../motion/PeekCharacter';

export interface PortfolioGridProps {
  portfolio: PortfolioItem[];
  categories?: PortfolioCategoryRecord[];
  onSelectProject: (project: PortfolioItem) => void;
  onViewAllProjects?: () => void;
  showAllInitially?: boolean;
}

export const PortfolioGrid: React.FC<PortfolioGridProps> = ({
  portfolio,
  categories: cmsCategories,
  onSelectProject,
  onViewAllProjects,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory>('All');

  const categories = useMemo<ProjectCategory[]>(() => {
    const visibleCms = (cmsCategories || [])
      .filter((c) => c.visibility !== false)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => c.name);

    const hiddenCmsNames = new Set(
      (cmsCategories || [])
        .filter((c) => c.visibility === false)
        .map((c) => c.name.trim().toLowerCase())
    );

    const base: ProjectCategory[] = Array.isArray(cmsCategories)
      ? ['All', ...visibleCms]
      : ['All', 'Commercial', 'Products', 'Fashion', 'Portraits', 'Weddings'];

    const dynamicSet = new Set<ProjectCategory>(base);
    portfolio.forEach((p) => {
      if (p.category && !hiddenCmsNames.has(p.category.trim().toLowerCase())) {
        dynamicSet.add(p.category);
      }
    });
    return Array.from(dynamicSet);
  }, [portfolio, cmsCategories]);

  useEffect(() => {
    if (
      selectedCategory !== 'All' &&
      !categories.some((c) => c.trim().toLowerCase() === selectedCategory.trim().toLowerCase())
    ) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  const navItems = useMemo<StudioCategoryNavItem[]>(
    () =>
      categories.map((cat) => ({
        id: cat,
        label: cat,
        testId: `portfolio-category-tab-${cat.toLowerCase()}`,
      })),
    [categories]
  );

  const filteredProjects = useMemo(() => {
    if (selectedCategory === 'All') return portfolio;
    return portfolio.filter(
      (p) => p.category.trim().toLowerCase() === selectedCategory.trim().toLowerCase()
    );
  }, [portfolio, selectedCategory]);

  return (
    <section id="portfolio" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5 overflow-x-clip">
      <div className="studio-container space-y-6 sm:space-y-10">
        {/* Section Header */}
        <div className="space-y-2.5 sm:space-y-3 max-w-2xl">
          <p className="studio-eyebrow">03 / Selected Work</p>

          <RevealText
            as="h2"
            text="Campaigns and stories crafted to live in the"
            highlightText="real world."
            className="type-h2 text-[#F6F7F3] text-balance"
          />
        </div>

        {/* Unified Editorial Category Navigation Rail */}
        <div className="relative z-20">
          <StudioCategoryNav
            items={navItems}
            activeId={selectedCategory}
            onSelect={(id) => setSelectedCategory(id as ProjectCategory)}
            ariaLabel="Selected photography work categories"
            layoutIdPrefix="portfolio-category"
          />
        </div>

        {/* Proportional Gallery Container — clean crossfade on category switch with zero frame dislodgement */}
        <motion.div
          key={selectedCategory}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="pt-8 sm:pt-12"
        >
          {filteredProjects.length === 0 ? (
            <EmptyState
              icon={<Camera className="w-5 h-5" />}
              title={`No published works in ${selectedCategory} yet`}
              description="New shoots from this discipline are currently in post-production. Explore all published case studies below."
              actionLabel={selectedCategory !== 'All' ? 'View all works' : undefined}
              onAction={selectedCategory !== 'All' ? () => setSelectedCategory('All') : undefined}
              darkTheme={true}
            />
          ) : filteredProjects.length === 1 ? (
            (() => {
              const project = filteredProjects[0];
              return (
                <div className="relative isolate">
                  <SectionCharacterHost section="portfolio_featured" />
                  <article
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectProject(project)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectProject(project);
                      }
                    }}
                    aria-label={`View case study: ${project.title}`}
                    className="relative z-10 group rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 lg:p-5 bg-[#151813] border border-white/8 hover:border-[#C5FF3D]/35 hover:bg-[#191D17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5FF3D] transition-colors duration-200 cursor-pointer grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-center"
                  >
                  {/* Full Proportional 4:3 Image Frame */}
                  <div className="lg:col-span-7 relative w-full aspect-[4/3] overflow-hidden rounded-xl sm:rounded-2xl bg-[#0D100C]">
                    <img
                      src={project.cover_image}
                      alt={project.title}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="block w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                    />
                  </div>

                  {/* Editorial Spotlight Details */}
                  <div className="lg:col-span-5 px-1.5 pb-1.5 lg:px-2 lg:py-2 space-y-3.5 sm:space-y-5">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium">
                        <span className="text-[#C5FF3D] font-semibold">{project.category}</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#A9AEA4]">{project.client}</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#747A70] tabular-nums">{project.year}</span>
                      </div>

                      <h3 className="font-display text-xl sm:text-3xl font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors leading-tight">
                        {project.title}
                      </h3>

                      {(project.summary || project.description) && (
                        <p className="text-[13px] sm:text-sm text-[#A9AEA4] leading-relaxed line-clamp-3">
                          {project.summary || project.description}
                        </p>
                      )}
                    </div>

                    {project.metrics_badge && (
                      <div className="pt-3 border-t border-white/8">
                        <p className="text-xs font-medium text-[#C5FF3D]">
                          {project.metrics_badge}
                        </p>
                      </div>
                    )}

                    <div className="pt-0.5">
                      <span className="inline-flex items-center justify-center h-11 px-5 rounded-xl bg-[#1D221A] border border-white/12 text-xs sm:text-sm font-semibold text-[#F6F7F3] group-hover:border-[#C5FF3D]/55 group-hover:text-[#C5FF3D] transition-colors">
                        View Case Study
                      </span>
                    </div>
                  </div>
                  </article>
                </div>
              );
            })()
          ) : (
            <div
              className={`grid grid-cols-1 gap-3.5 sm:gap-6 ${
                filteredProjects.length === 2
                  ? 'md:grid-cols-2'
                  : 'md:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {filteredProjects.map((project, idx) => {
                const edgeIdx = filteredProjects.length >= 3 ? 2 : 1;
                return (
                  <div
                    key={project.id}
                    className={`h-full ${idx === edgeIdx ? 'pt-12 md:pt-0' : ''}`}
                  >
                    <div className="relative isolate h-full">
                      {idx === 0 && <SectionCharacterHost section="portfolio_featured" />}
                      {idx === edgeIdx && <SectionCharacterHost section="portfolio_edge" />}
                    <article
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectProject(project)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProject(project);
                        }
                      }}
                      aria-label={`View case study: ${project.title}`}
                      className="relative z-10 h-full group rounded-2xl sm:rounded-3xl p-2 sm:p-3 transition-all duration-200 flex flex-col cursor-pointer bg-[#151813] border border-white/8 hover:border-[#C5FF3D]/35 hover:bg-[#1A1E18] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5FF3D]"
                    >
                  {/* Uniform Proportional 4:3 Image Frame — shows artwork cleanly without slicing */}
                  <div className="relative w-full aspect-[4/3] overflow-hidden rounded-xl sm:rounded-2xl bg-[#0D100C]">
                    <img
                      src={project.cover_image}
                      alt={project.title}
                      loading={idx < 2 ? 'eager' : 'lazy'}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="block w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

                    {project.metrics_badge && (
                      <div className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-10 px-2.5 py-1 rounded-lg bg-[#090A08]/85 backdrop-blur-md border border-white/10 text-[#C5FF3D] max-w-[calc(100%-1.25rem)] sm:max-w-[220px]">
                        <p className="text-[11px] font-medium leading-tight truncate">
                          {project.metrics_badge}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Clean Tightly Locked Card Footer */}
                  <div className="px-1.5 sm:px-2 pt-2.5 sm:pt-3.5 pb-1 flex items-baseline justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="text-[15px] sm:text-lg font-display font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors truncate">
                        {project.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[11px] sm:text-xs font-medium text-[#747A70] tabular-nums">
                      {(() => {
                        const totalPhotos = Array.from(
                          new Set([project.cover_image, ...(project.gallery_images || [])].filter(Boolean))
                        ).length;
                        return totalPhotos > 1 ? (
                          <span className="text-[#A9AEA4]">{totalPhotos} photos</span>
                        ) : null;
                      })()}
                      <span>{project.year}</span>
                    </div>
                  </div>
                    </article>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* View All Projects Button */}
        {onViewAllProjects && (
          <div className="flex justify-center pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={onViewAllProjects}
              className="rounded-xl px-6"
            >
              View all {portfolio.length} projects
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};
