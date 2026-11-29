import React from 'react';
import { motion } from 'motion/react';
import { Camera } from 'lucide-react';
import { ServiceItem } from '../../types/database';
import { StaggerContainer, StaggerItem } from '../motion/StaggerContainer';
import { RevealText } from '../motion/RevealText';
import { transitions } from '../../lib/motion/transitions';
import { EmptyState } from '../ui/EmptyState';
import { SectionCharacterHost } from '../motion/PeekCharacter';

export interface ServicesSectionProps {
  services: ServiceItem[];
  onSelectService?: (service: ServiceItem) => void;
  onOpenBookingModal?: () => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  services,
  onSelectService,
  onOpenBookingModal,
}) => {
  const handleActivate = (service: ServiceItem) => {
    if (onSelectService) onSelectService(service);
    else if (onOpenBookingModal) onOpenBookingModal();
  };

  return (
    <section id="services" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5 overflow-x-clip">
      <div className="studio-container space-y-6 sm:space-y-10 md:space-y-12">
        {/* Section Header */}
        <div className="space-y-2 sm:space-y-3 max-w-xl">
          <p className="studio-eyebrow">02 / Services</p>
          <RevealText
            as="h2"
            text="Everything your brand needs to"
            highlightText="stand out."
            className="type-h2 text-[#F6F7F3] text-balance"
          />
        </div>

        {/* Clean Minimalist Services Grid */}
        {services.length === 0 ? (
          <EmptyState
            icon={<Camera className="w-5 h-5" />}
            title="No services published yet"
            description="Service offerings are being updated. Reach out directly for bespoke commercial and editorial photography quotes."
            actionLabel={onOpenBookingModal ? 'Request a Custom Quote' : undefined}
            onAction={onOpenBookingModal}
            darkTheme={true}
          />
        ) : (
          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 items-stretch">
            {services.map((service, idx) => {
              const targetIdx = services.length >= 3 ? 2 : services.length - 1;
              return (
                <StaggerItem
                  key={service.id}
                  className={`h-full ${idx === targetIdx && idx > 0 ? 'pt-12 md:pt-0' : ''}`}
                >
                  <div className="relative isolate h-full">
                    {idx === targetIdx && <SectionCharacterHost section="services" />}
                    <motion.div
                    role="button"
                    tabIndex={0}
                    whileHover={{ y: -3 }}
                    transition={transitions.springSnappy}
                    onClick={() => handleActivate(service)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleActivate(service);
                      }
                    }}
                    aria-label={`Request quote for ${service.title}`}
                    className="relative z-10 h-full p-4 sm:p-6 rounded-2xl bg-[#151813] border border-white/10 hover:border-[#C5FF3D]/40 hover:bg-[#1B1F19] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5FF3D] transition-colors duration-200 flex flex-col justify-start gap-2.5 sm:gap-3 group cursor-pointer"
                  >
                    {service.image_url && (
                      <div className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-[#0D100C] border border-white/8 mb-1">
                        <img
                          src={service.image_url}
                          alt={service.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <span className="text-[11px] font-semibold tabular-nums text-[#C5FF3D]">
                      {service.number_code}
                    </span>

                    <h3 className="type-h3 text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors">
                      {service.title}
                    </h3>

                    {service.description && (
                      <p className="text-xs sm:text-sm text-[#A9AEA4] leading-relaxed line-clamp-2">
                        {service.description}
                      </p>
                    )}
                    </motion.div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        )}
      </div>
    </section>
  );
};
