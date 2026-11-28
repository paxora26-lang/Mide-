import React, { useState, useMemo, useEffect } from 'react';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { Button } from '../ui/Button';
import { PackageItem, PortfolioCategoryRecord } from '../../types/database';
import { RevealText } from '../motion/RevealText';
import { StudioCategoryNav, StudioCategoryNavItem } from './StudioCategoryNav';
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
    const filtered = filterPackagesByCategory(packages, selectedCategory);
    return filtered.length > 0 ? filtered : packages.slice(0, 3);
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
    <section id="packages" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5">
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
        <StudioCategoryNav
          items={navItems}
          activeId={selectedCategory}
          onSelect={setSelectedCategory}
          ariaLabel="Photography pricing categories"
          layoutIdPrefix="pricing-category"
        />

        {/* Streamlined, Scannable Package Cards Grid */}
        <motion.div
          key={selectedCategory}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-7 items-stretch"
        >
          {displayedPackages.map((pkg, idx) => {
            const isPopular = pkg.is_popular;
            const isSelected = activeSelectedPkg === pkg.name;
            const pkgCurrency = normalizeNairaSymbol(pkg.currency || activeCurrency);
            const formattedNumber = pkg.price.toLocaleString('en-US');
            const visibleFeatures = pkg.features.slice(0, 3);
            const isOddLastOnTablet =
              displayedPackages.length % 2 === 1 && idx === displayedPackages.length - 1;

            return (
              <div
                key={pkg.id}
                onClick={() => handlePackageChoose(pkg, false)}
                data-testid={`package-card-${pkg.id}`}
                className={`relative w-full h-full rounded-2xl sm:rounded-3xl p-5 sm:p-6 flex flex-col justify-between transition-colors duration-200 cursor-pointer border ${
                  isOddLastOnTablet ? 'md:col-span-2 lg:col-span-1' : ''
                } ${
                  isSelected
                    ? 'bg-[#1B2018] border-[#C5FF3D]'
                    : isPopular
                    ? 'bg-[#181C15] border-[#C5FF3D]/40'
                    : 'bg-[#151813] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex-1 flex flex-col">
                  {/* Row 1: Timeframe + Status */}
                  <div className="min-h-5 flex items-center justify-between gap-2 mb-2 sm:mb-3">
                    <span className="text-[11px] font-medium text-[#A9AEA4] truncate">
                      {pkg.timeframe_label}
                    </span>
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

                  {/* Row 2: Package Title */}
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[#F6F7F3] leading-snug mb-3 sm:mb-4">
                    {pkg.name}
                  </h3>

                  {/* Row 3: Price in Naira (₦) */}
                  <div className="pb-3.5 sm:pb-4 border-b border-white/10">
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

                  {/* Row 4: Concise Key Deliverables */}
                  <div
                    className={`pt-3.5 sm:pt-4 flex-1 ${
                      isOddLastOnTablet
                        ? 'grid grid-cols-1 md:grid-cols-3 lg:grid-cols-1 gap-2.5 lg:gap-2'
                        : 'space-y-2'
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
                </div>

                {/* Row 5: Clean CTA Button */}
                <div className="pt-4 mt-4 sm:pt-5 sm:mt-5 shrink-0">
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
      </div>
    </section>
  );
};
