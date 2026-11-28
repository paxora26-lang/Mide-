import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TestimonialItem } from '../../types/database';
import { StaggerContainer, StaggerItem } from '../motion/StaggerContainer';
import { RevealText } from '../motion/RevealText';
import { transitions } from '../../lib/motion/transitions';

export interface TestimonialsSectionProps {
  testimonials: TestimonialItem[];
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({ testimonials }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  const total = testimonials.length;

  useEffect(() => {
    if (total === 0) {
      setActiveIndex(0);
    } else if (activeIndex >= total) {
      setActiveIndex(0);
    }
  }, [total, activeIndex]);

  const handlePrev = () => {
    if (total > 1) setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    if (total > 1) setActiveIndex((prev) => (prev + 1) % total);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    if (Math.abs(dx) > 42) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
    touchStartXRef.current = null;
  };

  const activeTestimonial = testimonials[activeIndex] || testimonials[0];

  const formatRoleAndCompany = (role?: string, company?: string) => {
    const cleanRole = (role || '').trim();
    const cleanCompany = (company || '').trim();
    if (!cleanCompany) return cleanRole;
    if (!cleanRole) return cleanCompany;
    if (cleanRole.toLowerCase().includes(cleanCompany.toLowerCase())) return cleanRole;
    return `${cleanRole} · ${cleanCompany}`;
  };

  return (
    <section id="testimonials" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5">
      <div className="studio-container space-y-6 sm:space-y-10 md:space-y-12">
        {/* Header */}
        <div className="space-y-2 sm:space-y-3 max-w-xl">
          <p className="studio-eyebrow">04 / Testimonials</p>
          <RevealText
            as="h2"
            text="What our clients"
            highlightText="say."
            className="type-h2 text-[#F6F7F3] text-balance"
          />
        </div>

        {/* Mobile Touch-Friendly Carousel (< 768px) */}
        {activeTestimonial && (
          <div
            className="md:hidden space-y-3"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTestimonial.id}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={transitions.fast}
                className="p-4 sm:p-6 rounded-2xl bg-[#151813] border border-white/10 flex flex-col justify-between gap-4 min-h-[164px]"
              >
                <p className="text-[13px] sm:text-sm text-[#F6F7F3]/95 leading-relaxed font-normal">
                  “{activeTestimonial.quote}”
                </p>

                <div className="flex items-center gap-3 min-w-0">
                  {activeTestimonial.photo_url ? (
                    <img
                      src={activeTestimonial.photo_url}
                      alt={activeTestimonial.client_name}
                      loading="lazy"
                      decoding="async"
                      className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#20231E] border border-white/8 flex items-center justify-center text-[11px] font-semibold text-[#C5FF3D] shrink-0">
                      {activeTestimonial.avatar_initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-[#F6F7F3] leading-tight truncate">
                      {activeTestimonial.client_name}
                    </h4>
                    <p className="text-[11px] text-[#A9AEA4] leading-tight mt-0.5 truncate">
                      {formatRoleAndCompany(
                        activeTestimonial.client_role,
                        activeTestimonial.client_company
                      )}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {total > 1 && (
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-0">
                  {testimonials.map((t, idx) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`View testimonial ${idx + 1} from ${t.client_name}`}
                      className="min-w-[44px] h-11 flex items-center justify-center cursor-pointer"
                    >
                      <span
                        className={`h-1.5 rounded-full transition-all block ${
                          activeIndex === idx ? 'w-5 bg-[#C5FF3D]' : 'w-1.5 bg-white/20'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous testimonial"
                    className="w-11 h-11 rounded-full text-[#A9AEA4] hover:text-[#C5FF3D] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next testimonial"
                    className="w-11 h-11 rounded-full text-[#A9AEA4] hover:text-[#C5FF3D] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tablet & Desktop Minimalist Testimonials Grid */}
        <StaggerContainer className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6 items-stretch">
          {testimonials.map((test, idx) => {
            const isOddLastOnTablet =
              testimonials.length % 2 === 1 && idx === testimonials.length - 1;
            return (
              <StaggerItem
                key={test.id}
                className={`h-full ${isOddLastOnTablet ? 'md:col-span-2 lg:col-span-1' : ''}`}
              >
                <motion.div
                  whileHover={{ y: -3 }}
                  transition={transitions.springSnappy}
                  className="h-full p-6 rounded-2xl bg-[#151813] border border-white/10 flex flex-col justify-between gap-6 hover:border-[#C5FF3D]/35 hover:bg-[#1B1F19] transition-colors"
                >
                  <p className="text-sm sm:text-[15px] text-[#F6F7F3]/95 leading-relaxed font-normal">
                    “{test.quote}”
                  </p>

                  <div className="flex items-center gap-3 min-w-0">
                    {test.photo_url ? (
                      <img
                        src={test.photo_url}
                        alt={test.client_name}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#20231E] border border-white/8 flex items-center justify-center text-[11px] font-semibold text-[#C5FF3D] shrink-0">
                        {test.avatar_initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-[#F6F7F3] leading-tight">
                        {test.client_name}
                      </h4>
                      <p className="text-xs text-[#A9AEA4] leading-snug mt-0.5">
                        {formatRoleAndCompany(test.client_role, test.client_company)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </StaggerItem>
            );
          })}
        </StaggerContainer>
      </div>
    </section>
  );
};
