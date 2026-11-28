import React from 'react';
import { ArrowUpRight, Camera } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useScrollProgress } from '../../hooks/useScrollProgress';
import { useCMS } from '../../context/CMSContext';
import { transitions } from '../../lib/motion/transitions';

export interface MobileBottomBarProps {
  currentPath: string;
  onExplorePortfolio: () => void;
  onOpenBookingModal: () => void;
  hidden?: boolean;
}

export const MobileBottomBar: React.FC<MobileBottomBarProps> = ({
  currentPath,
  onExplorePortfolio,
  onOpenBookingModal,
  hidden = false,
}) => {
  const { isScrolled } = useScrollProgress();
  const { content } = useCMS();
  const isWhatsappVisible =
    content.settings.whatsapp_button_enabled !== false &&
    content.settings.chat_widget_enabled !== false;

  // Show compact floating bottom action bar on mobile once scrolled past top hero
  const shouldShow = isScrolled && !hidden && currentPath !== '/contact';

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 32 }}
          transition={transitions.fast}
          className={`fixed bottom-0 inset-x-0 z-30 md:hidden pointer-events-none pb-[calc(0.875rem_+_env(safe-area-inset-bottom))] pt-1 ${
            isWhatsappVisible ? 'pl-3 pr-[4.625rem]' : 'px-4'
          }`}
        >
          <div className="max-w-sm mx-auto pointer-events-auto rounded-full bg-[#151813]/95 backdrop-blur-xl border border-white/12 p-1 shadow-2xl shadow-black/80 flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={onExplorePortfolio}
              className="h-10 px-3 min-[360px]:px-3.5 rounded-full bg-[#20231E] text-[#F6F7F3] hover:text-[#C5FF3D] text-[11px] min-[360px]:text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-[#C5FF3D]" />
              <span>Work</span>
            </button>

            <button
              type="button"
              onClick={onOpenBookingModal}
              className="flex-1 h-10 px-3 min-[360px]:px-4 rounded-full bg-[#C5FF3D] hover:bg-[#B3F028] text-[#090A08] text-[11px] min-[360px]:text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-w-0"
            >
              <span className="truncate">Request a Quote</span>
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.25] shrink-0" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
