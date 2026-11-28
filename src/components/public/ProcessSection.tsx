import React from 'react';
import { motion } from 'motion/react';
import { ProcessStepItem } from '../../types/database';
import { StaggerContainer, StaggerItem } from '../motion/StaggerContainer';
import { RevealText } from '../motion/RevealText';
import { transitions } from '../../lib/motion/transitions';

export interface ProcessSectionProps {
  steps: ProcessStepItem[];
}

export const ProcessSection: React.FC<ProcessSectionProps> = ({ steps }) => {
  return (
    <section id="process" className="py-16 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5">
      <div className="studio-container space-y-10 sm:space-y-14">
        {/* Section Header */}
        <div className="space-y-3 max-w-xl">
          <p className="studio-eyebrow">04 / Process</p>
          <RevealText
            as="h2"
            text="From initial briefing to master files in"
            highlightText="4 steps."
            className="type-h2 text-[#F6F7F3] text-balance"
          />
        </div>

        {/* Mobile Vertical Timeline (< 640px) */}
        <div className="relative sm:hidden pl-8 space-y-5">
          <div className="absolute left-2.5 top-2 bottom-4 w-[2px] bg-gradient-to-b from-[#C5FF3D] via-[#C5FF3D]/35 to-white/10" />

          {steps.map((step, idx) => (
            <div key={step.id} className="relative">
              <div
                className={`absolute -left-[29px] top-5 w-4 h-4 rounded-full border-2 flex items-center justify-center bg-[#090A08] ${
                  idx === 0 ? 'border-[#C5FF3D]' : 'border-[#C5FF3D]/60'
                }`}
              >
                <div className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D]" />
              </div>

              <div className="p-5 rounded-2xl bg-[#151813] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#C5FF3D] tabular-nums">
                    {step.step_number}
                  </span>
                  <span className="text-xs font-medium text-[#A9AEA4]">
                    {step.timeframe}
                  </span>
                </div>
                <h3 className="text-base font-semibold font-display text-[#F6F7F3]">
                  {step.title}
                </h3>
                <p className="text-sm text-[#A9AEA4] leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tablet & Desktop Horizontal 4-Step Timeline */}
        <StaggerContainer className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {steps.map((step, idx) => (
            <StaggerItem key={step.id} className="flex flex-col space-y-4 h-full">
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#A9AEA4] leading-none h-4 flex items-center">
                  {step.timeframe}
                </p>
                <div className="flex items-center">
                  <div className="w-4 h-4 rounded-full border-2 border-[#C5FF3D] flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#C5FF3D]" />
                  </div>
                  <motion.div
                    initial={{ scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={transitions.cinematic}
                    className={`flex-1 h-[2px] ml-2 origin-left ${
                      idx === steps.length - 1
                        ? 'bg-gradient-to-r from-[#C5FF3D]/40 to-transparent'
                        : 'bg-gradient-to-r from-[#C5FF3D]/55 to-white/10'
                    }`}
                  />
                </div>
              </div>

              <motion.div
                whileHover={{ y: -4 }}
                transition={transitions.springSnappy}
                className="flex-1 p-6 rounded-3xl bg-[#151813] border border-white/10 min-h-[188px] flex flex-col justify-start gap-3.5 hover:border-[#C5FF3D]/35 hover:bg-[#1B1F19] transition-colors text-left"
              >
                <span className="text-xs font-semibold text-[#C5FF3D] tabular-nums leading-none">
                  {step.step_number}
                </span>
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[#F6F7F3] leading-snug lg:min-h-[3rem] flex items-start">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#A9AEA4] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
};
