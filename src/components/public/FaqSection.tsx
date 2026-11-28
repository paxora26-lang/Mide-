import React, { useState, useEffect } from 'react';
import { FaqItem, SiteSettings } from '../../types/database';
import { SmoothAccordionItem } from '../motion/SmoothAccordion';

export interface FaqSectionProps {
  faqs: FaqItem[];
  settings: SiteSettings;
}

export const FaqSection: React.FC<FaqSectionProps> = ({ faqs, settings }) => {
  const [openId, setOpenId] = useState<string | null>(() => faqs[0]?.id ?? null);

  useEffect(() => {
    if (faqs.length === 0) {
      setOpenId(null);
    } else if (openId && !faqs.some((f) => f.id === openId)) {
      setOpenId(faqs[0].id);
    }
  }, [faqs, openId]);

  return (
    <section id="faq" className="py-14 sm:py-22 md:py-28 bg-[#090A08] border-b border-white/5">
      <div className="studio-container">
        <div className="max-w-3xl mx-auto space-y-11 sm:space-y-14 md:space-y-16">
          {/* Centered Minimalist Header */}
          <div className="text-center space-y-2.5 sm:space-y-3.5">
            <p className="studio-eyebrow">06 / FAQ</p>
            <h2 className="font-sans text-2xl sm:text-4xl md:text-[42px] font-semibold tracking-[-0.02em] leading-[1.12] text-[#F6F7F3] text-balance">
              {settings.faq_headline_prefix || 'Frequently Asked'}{' '}
              <span className="text-[#C5FF3D]">
                {settings.faq_headline_highlight || 'Questions'}
              </span>
            </h2>
          </div>

          {/* Stacked Pill/Card FAQ List */}
          <div className="space-y-3">
            {faqs.map((faq, index) => (
              <SmoothAccordionItem
                key={faq.id}
                index={index + 1}
                question={faq.question}
                answer={faq.answer}
                isOpen={openId === faq.id}
                onToggle={() => setOpenId((prev) => (prev === faq.id ? null : faq.id))}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
