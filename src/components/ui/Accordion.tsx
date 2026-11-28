import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';

export interface AccordionItemProps {
  index: string | number;
  question: string;
  answer: string;
  isOpenDefault?: boolean;
}

export const AccordionItem: React.FC<AccordionItemProps> = ({
  index,
  question,
  answer,
  isOpenDefault = false,
}) => {
  const [isOpen, setIsOpen] = useState(isOpenDefault);

  const formattedIndex = typeof index === 'number' ? String(index).padStart(2, '0') : index;

  return (
    <div
      className={`border-b border-white/10 transition-colors duration-200 ${
        isOpen ? 'bg-white/[0.025]' : 'hover:bg-white/[0.015]'
      }`}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between gap-4 py-5 px-2 text-left cursor-pointer select-none"
      >
        <div className="flex items-baseline gap-4">
          <span className="text-xs font-semibold text-[#A9AEA4] tabular-nums">
            {formattedIndex}
          </span>
          <span className="text-base sm:text-lg font-semibold text-[#F6F7F3]">
            {question}
          </span>
        </div>
        <span
          className={`w-8 h-8 flex items-center justify-center shrink-0 transition-colors duration-200 ${
            isOpen ? 'text-[#C5FF3D]' : 'text-[#A0A49B]'
          }`}
        >
          {isOpen ? <X className="w-4 h-4 stroke-[2.2]" /> : <Plus className="w-4 h-4 stroke-[2.2]" />}
        </span>
      </button>

      {isOpen && (
        <div className="px-5 sm:px-6 pb-6 pt-1 text-sm sm:text-base text-zinc-400 leading-relaxed border-t border-white/5 animate-fadeIn">
          <p className="max-w-2xl">{answer}</p>
        </div>
      )}
    </div>
  );
};
