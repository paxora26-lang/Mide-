import React from 'react';
import { Mail, MessageSquare, Instagram, MapPin, ArrowUpRight } from 'lucide-react';
import { SiteSettings, ProjectEnquiry } from '../../types/database';
import { RevealText } from '../motion/RevealText';
import { SectionCharacterHost } from '../motion/PeekCharacter';
import {
  resolveStudioWhatsAppDisplay,
  resolveStudioWhatsAppNumber,
  normalizeInstagramUrl,
} from '../../utils/logic';

export interface ContactSectionProps {
  settings: SiteSettings;
  onSubmitEnquiry?: (enquiry: Partial<ProjectEnquiry>) => Promise<{ ok: boolean; message?: string; errors?: Record<string, string> }>;
}

export const ContactSection: React.FC<ContactSectionProps> = ({ settings }) => {
  const displayWhatsapp = resolveStudioWhatsAppDisplay(settings);
  const cleanWhatsappDigits = resolveStudioWhatsAppNumber(settings);
  const instagramHref = normalizeInstagramUrl(settings.contact_instagram);
  const emailTrimmed = (settings.contact_email || '').trim();
  return (
    <section id="contact" className="py-12 sm:py-20 md:py-28 bg-[#090A08] border-b border-white/5 overflow-x-clip">
      <div className="studio-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-16 items-start">
          {/* Headline & Intro */}
          <div className="lg:col-span-5 space-y-2.5 sm:space-y-4">
            <p className="studio-eyebrow">07 / Contact</p>
            <RevealText
              as="h2"
              text="Tell me about your"
              highlightText="project."
              className="type-h2 text-[#F6F7F3] text-balance"
            />
            <p className="text-[13px] sm:text-base text-[#A9AEA4] leading-relaxed">
              Reach out directly via email, WhatsApp, or Instagram. Within 24 business hours you will receive a personal response with creative direction and next steps.
            </p>
          </div>

          {/* Architectural Hairline Contact Channels List */}
          <div className="lg:col-span-7 relative isolate mt-12 lg:mt-0">
            <SectionCharacterHost section="contact" />
            <div className="relative z-10 rounded-2xl sm:rounded-3xl bg-[#151813] border border-white/10 divide-y divide-white/8 overflow-hidden">
            {emailTrimmed && (
              <a
                href={`mailto:${emailTrimmed}`}
                className="p-3.5 sm:p-5 min-h-[56px] flex items-center justify-between gap-3.5 hover:bg-white/[0.025] transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Mail className="w-4 h-4 text-[#C5FF3D] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-[#A9AEA4] block">
                      Email
                    </span>
                    <span className="text-sm font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors truncate block">
                      {emailTrimmed}
                    </span>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#A9AEA4] group-hover:text-[#C5FF3D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
              </a>
            )}

            {cleanWhatsappDigits && (
              <a
                href={`https://wa.me/${cleanWhatsappDigits}`}
                target="_blank"
                rel="noreferrer noopener"
                className="p-3.5 sm:p-5 min-h-[56px] flex items-center justify-between gap-3.5 hover:bg-white/[0.025] transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MessageSquare className="w-4 h-4 text-[#C5FF3D] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-[#A9AEA4] block">
                      WhatsApp
                    </span>
                    <span className="text-sm font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors truncate block">
                      {displayWhatsapp}
                    </span>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#A9AEA4] group-hover:text-[#C5FF3D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
              </a>
            )}

            {instagramHref && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noreferrer noopener"
                className="p-3.5 sm:p-5 min-h-[56px] flex items-center justify-between gap-3.5 hover:bg-white/[0.025] transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Instagram className="w-4 h-4 text-[#C5FF3D] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-medium text-[#A9AEA4] block">
                      Instagram
                    </span>
                    <span className="text-sm font-semibold text-[#F6F7F3] group-hover:text-[#C5FF3D] transition-colors truncate block">
                      {settings.contact_instagram}
                    </span>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#A9AEA4] group-hover:text-[#C5FF3D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
              </a>
            )}

            <div className="p-3.5 sm:p-5 min-h-[56px] flex items-center gap-3">
              <MapPin className="w-4 h-4 text-[#C5FF3D] shrink-0" />
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[#A9AEA4] block">
                  Studio Base
                </span>
                <span className="text-sm font-semibold text-[#F6F7F3] leading-snug break-words block">
                  {settings.contact_location_text || settings.location}
                </span>
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
