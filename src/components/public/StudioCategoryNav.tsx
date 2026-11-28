import React, { useRef } from 'react';
import { motion } from 'motion/react';
import { transitions } from '../../lib/motion/transitions';

export interface StudioCategoryNavItem {
  id: string;
  label: string;
  meta?: string;
  testId?: string;
}

export interface StudioCategoryNavProps {
  items: StudioCategoryNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel: string;
  layoutIdPrefix: string;
}

export const StudioCategoryNav: React.FC<StudioCategoryNavProps> = ({
  items,
  activeId,
  onSelect,
  ariaLabel,
  layoutIdPrefix,
}) => {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const handleSelect = (id: string) => {
    onSelect(id);
    const btn = tabRefs.current[id];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  return (
    <div className="w-full rounded-full bg-[#121510] border border-white/8 p-1">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex items-center gap-1 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-2"
      >
        {items.map((item) => {
          const isActive = item.id.toLowerCase() === activeId.toLowerCase();

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={item.testId}
              onClick={() => handleSelect(item.id)}
              className={`relative w-auto min-w-max lg:flex-1 lg:min-w-0 min-h-[44px] px-4 sm:px-5 py-2 rounded-full text-center transition-colors duration-200 cursor-pointer shrink-0 snap-center flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5FF3D] ${
                isActive
                  ? 'text-[#090A08]'
                  : 'text-[#A9AEA4] hover:text-[#F6F7F3] hover:bg-white/[0.04]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={`${layoutIdPrefix}-active-pill`}
                  transition={transitions.springSnappy}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[#C5FF3D] shadow-[0_6px_18px_rgba(197,255,61,0.22)]"
                />
              )}

              <span className="relative z-10 text-xs sm:text-[13px] font-semibold leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
