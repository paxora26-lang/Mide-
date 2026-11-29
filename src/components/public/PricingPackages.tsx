import React, { useState, useMemo, useEffect } from 'react';
import { Check, Tag } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { PackageItem, PortfolioCategoryRecord } from '../../types/database';
import { RevealText } from '../motion/RevealText';
import { StudioCategoryNav, StudioCategoryNavItem } from './StudioCategoryNav';
import { SectionCharacterHost } from '../motion/PeekCharacter';
import { setGlobalSelectedPackage, SELECTED_PACKAGE_STORAGE_KEY } from './ChatWidget';
import {
  getPackageCategories,
  filterPackagesByCategory,
  normalizeNairaSymbol,
} from '../../utils/logic';

export interface PricingPackagesProps {
  packages: PackageItem[];
  categories?: PortfolioCategoryRecord[];
  currencySymbol?: string;
  selectedPackageName?: string | null;
  onSelectPackage: (pkg: PackageItem) => void;
}

export const PricingPackages: React.FC<PricingPackagesProps> = ({
  packages,
  categories,
  currencySymbol = '₦',
  selectedPackageName,
  onSelectPackage,
}) => {
  const activeCurrency = normalizeNairaSymbol(currencySymbol);

  const availableCategories = useMemo(
    () => getPackageCategories(packages, categories),
    [packages, categories]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>(
    () => availableCategories[0] || 'Commercial'
  );

  useEffect(() => {
    if (
      availableCategories.length > 0 &&
      !availableCategories.some(
        (c) => c.toLowerCase() === selectedCategory.toLowerCase()
      )
    ) {
      setSelectedCategory(availableCategories[0]);
    }
  }, [availableCategories, selectedCategory]);

  const navItems = useMemo<StudioCategoryNavItem[]>(
    () =>
      availableCategories.map((cat) => ({
        id: cat,
        label: cat,
        testId: `pricing-category-tab-${cat.toLowerCase()}`,
      })),
    [availableCategories]
  );

  const displayedPackages = useMemo(() => {
    return filterPackagesByCategory(packages, selectedCategory);
  }, [packages, selectedCategory]);

  const [localSelectedPkg, setLocalSelectedPkg] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SELECTED_PACKAGE_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const activeSelectedPkg = selectedPackageName ?? localSelectedPkg;

  const handlePackageChoose = (pkg: PackageItem, openModal: boolean) => {
    const categoryLabel = pkg.category || selectedCategory;
    const fullPkgLabel = `${pkg.name} (${categoryLabel})`;
    setLocalSelectedPkg(pkg.name);
    setGlobalSelectedPackage(fullPkgLabel);
    if (openModal) {
      onSelectPackage(pkg);
    }
  };

  return (
    <section id="packages" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5 overflow-x-clip">
      <div className="studio-container space-y-6 sm:space-y-10">
        {/* Section Header */}
        <div className="space-y-2 sm:space-y-3 max-w-2xl">
          <p className="studio-eyebrow">05 / Pricing by Category</p>
          <RevealText
            as="h2"
            text="Select a discipline to view tailored"
            highlightText="pricing tiers."
            className="type-h2 text-[#F6F7F3] text-balance"
          />
        </div>

        {/* Unified Editorial Category Navigation Rail (Matches Selected Work) */}
        <div className="relative z-20">
          <StudioCategoryNav
            items={navItems}
            activeId={selectedCategory}
            onSelect={setSelectedCategory}
            ariaLabel="Photography pricing categories"
            layoutIdPrefix="pricing-category"
          />
        </div>

        {/* Streamlined, Scannable Package Cards Grid */}
        {displayedPackages.length === 0 ? (
          <EmptyState
            icon={<Tag className="w-5 h-5" />}
            title={`No packages published for ${selectedCategory} yet`}
            description="Custom production quotes are available for this discipline. Choose another category or request a tailored proposal."
            darkTheme={true}
          />
        ) : (
        <motion.div
          key={selectedCategory}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="pt-8 sm:pt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 lg:gap-x-7 gap-y-5 lg:gap-y-7 items-stretch"
        >
          {displayedPackages.map((pkg, idx) => {
            const isPopular = pkg.is_popular;
            const isSelected = activeSelectedPkg === pkg.name;
            const pkgCurrency = normalizeNairaSymbol(pkg.currency || activeCurrency);
            const formattedNumber = pkg.price.toLocaleString('en-US');
            const visibleFeatures = pkg.features.slice(0, 3);
            const isOddLastOnTablet =
              displayedPackages.length % 2 === 1 && idx === displayedPackages.length - 1;
            const popularIdx = displayedPackages.findIndex((p) => p.is_popular);
            const characterHostIdx =
              popularIdx !== -1 ? popularIdx : displayedPackages.length > 1 ? 1 : 0;

            return (
              <div
                key={pkg.id}
                onClick={() => handlePackageChoose(pkg, false)}
                data-testid={`package-card-${pkg.id}`}
                className={`relative isolate group w-full h-full rounded-2xl sm:rounded-3xl p-5 sm:p-6 row-span-4 grid grid-rows-subgrid gap-y-0 cursor-pointer ${
                  isOddLastOnTablet ? 'md:col-span-2 lg:col-span-1' : ''
                } ${idx === characterHostIdx && idx > 0 ? 'mt-12 md:mt-0' : ''}`}
              >
                {/* Layer 0: Character hiding physically behind the card */}
                {idx === characterHostIdx && <SectionCharacterHost section="pricing" />}

                {/* Layer 1: Opaque card surface & border (absolute so it does not affect subgrid tracks) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 z-10 rounded-2xl sm:rounded-3xl border transition-colors duration-200 ${
                    isSelected
                      ? 'bg-[#1B2018] border-[#C5FF3D]'
                      : isPopular
                      ? 'bg-[#181C15] border-[#C5FF3D]/40'
                      : 'bg-[#151813] border-white/10 group-hover:border-white/25'
                  }`}
                />

                {/* Row 1: Package Title + Optional Selection Status */}
                <div className="relative z-20 flex items-baseline justify-between gap-2 pb-3 sm:pb-4 self-start">
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F6F7F3] leading-snug">
                    {pkg.name}
                  </h3>
                  {isSelected ? (
                    <span className="text-[11px] font-semibold text-[#C5FF3D] shrink-0">
                      Selected
                    </span>
                  ) : isPopular ? (
                    <span className="text-[11px] font-semibold text-[#C5FF3D] shrink-0">
                      Recommended
                    </span>
                  ) : null}
                </div>

                {/* Row 2: Price in Naira (₦) + Divider Line */}
                <div className="relative z-20 pb-3.5 sm:pb-4 border-b border-white/10 self-end">
                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span
                      className={`text-base sm:text-lg font-semibold ${
                        isPopular || isSelected ? 'text-[#C5FF3D]' : 'text-[#F6F7F3]'
                      }`}
                    >
                      {pkgCurrency}
                    </span>
                    <span
                      className={`text-2xl sm:text-3xl font-semibold font-display tabular-nums leading-none ${
                        isPopular || isSelected ? 'text-[#C5FF3D]' : 'text-[#F6F7F3]'
                      }`}
                    >
                      {formattedNumber}
                    </span>
                  </div>
                </div>

                {/* Row 3: Concise Key Deliverables */}
                <div
                  className={`relative z-20 pt-3.5 sm:pt-4 self-start ${
                    isOddLastOnTablet
                      ? 'flex flex-col md:grid md:grid-cols-3 lg:flex lg:flex-col gap-2 md:gap-3 lg:gap-2'
                      : 'flex flex-col gap-2'
                  }`}
                >
                  {visibleFeatures.map((feature, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs sm:text-[13px] text-[#F6F7F3]/85"
                    >
                      <Check className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0 mt-0.5 stroke-[2.25]" />
                      <span className="leading-snug">{feature}</span>
                    </div>
                  ))}
                </div>

                {/* Row 4: Clean CTA Button */}
                <div className="relative z-20 pt-5 sm:pt-6 self-end">
                  <Button
                    variant={isPopular || isSelected ? 'primary' : 'outline'}
                    size="lg"
                    className={`w-full ${
                      isOddLastOnTablet ? 'md:w-auto md:min-w-[240px] lg:w-full' : ''
                    } justify-center rounded-xl !min-h-[44px] !h-auto !py-2.5 !px-4 !text-xs sm:!text-sm !whitespace-normal`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePackageChoose(pkg, true);
                    }}
                  >
                    {pkg.cta_text || 'Select Package'}
                  </Button>
                </div>
              </div>
            );
          })}
        </motion.div>
        )}
      </div>
    </section>
  );
};
