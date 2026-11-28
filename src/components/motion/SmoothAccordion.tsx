import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus } from 'lucide-react';
import { useMotionSystem } from './MotionProvider';
import { STUDIO_EASE } from '../../lib/motion/transitions';

export interface SmoothAccordionItemProps {
  index?: number;
  indexLabel?: string;
  question: string;
  answer: string;
  isOpen?: boolean;
  isOpenDefault?: boolean;
  onToggle?: () => void;
}

export const SmoothAccordionItem: React.FC<SmoothAccordionItemProps> = ({
  question,
  answer,
  isOpen: controlledOpen,
  isOpenDefault = false,
  onToggle,
}) => {
  const { reducedMotion, intensityMultiplier } = useMotionSystem();
  const [internalOpen, setInternalOpen] = useState(isOpenDefault);

  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const handleToggle = () => {
    if (onToggle) onToggle();
    else setInternalOpen((prev) => !prev);
  };

  return (
    <div
      className={`rounded-[22px] sm:rounded-[26px] border transition-all duration-200 ${
        isOpen
          ? 'bg-[#1B2018] border-[#C5FF3D]/30 shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
          : 'bg-[#131611] border-white/8 hover:border-white/16 hover:bg-[#171B15]'
      }`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="group w-full min-h-[52px] px-4 sm:px-7 py-3.5 sm:py-4.5 flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5FF3D] rounded-[22px] sm:rounded-[26px]"
      >
        <span
          className={`font-sans text-[14px] sm:text-[16px] font-semibold tracking-[-0.005em] leading-snug transition-colors duration-200 ${
            isOpen ? 'text-[#F6F7F3]' : 'text-[#E7EAE2] group-hover:text-[#F6F7F3]'
          }`}
        >
          {question}
        </span>

        <span
          aria-hidden="true"
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 border transition-all duration-200 ${
            isOpen
              ? 'bg-[#262C22] border-[#C5FF3D]/35 text-[#C5FF3D]'
              : 'bg-[#1D211A] border-white/10 text-[#E7EAE2] group-hover:border-white/20 group-hover:text-[#C5FF3D]'
          }`}
        >
          <Plus
            className={`w-4 h-4 stroke-[2.2] transition-transform duration-200 ${
              isOpen ? 'rotate-45' : 'rotate-0'
            }`}
          />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={reducedMotion ? { opacity: 1 } : { height: 0, opacity: 0 }}
            animate={
              reducedMotion
                ? { opacity: 1 }
                : {
                    height: 'auto',
                    opacity: 1,
                    transition: {
                      height: {
                        duration: 0.28 * (intensityMultiplier || 1),
                        ease: STUDIO_EASE.editorialOut,
                      },
                      opacity: { duration: 0.22 * (intensityMultiplier || 1), delay: 0.03 },
                    },
                  }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : {
                    height: 0,
                    opacity: 0,
                    transition: {
                      height: {
                        duration: 0.22 * (intensityMultiplier || 1),
                        ease: STUDIO_EASE.editorialOut,
                      },
                      opacity: { duration: 0.14 * (intensityMultiplier || 1) },
                    },
                  }
            }
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-7 pb-4 sm:pb-6 pr-6 sm:pr-20 text-[13px] sm:text-[15px] text-[#A9AEA4] leading-relaxed">
              {answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
