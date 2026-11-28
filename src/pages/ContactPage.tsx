import React, { useMemo } from 'react';
import { ContactSection } from '../components/public/ContactSection';
import { FaqSection } from '../components/public/FaqSection';
import { useCMS } from '../context/CMSContext';
import { RevealText } from '../components/motion/RevealText';
import { selectPublishedContent } from '../utils/logic';

export const ContactPage: React.FC = () => {
  const { content, submitEnquiry } = useCMS();
  const publicContent = useMemo(() => selectPublishedContent(content), [content]);

  return (
    <div className="min-h-dvh bg-[#090A08] text-[#F6F7F3]">
      {/* Header */}
      <div className="pt-7 pb-6 sm:pt-14 sm:pb-10 studio-container border-b border-white/5 space-y-2.5 sm:space-y-4">
        <p className="studio-eyebrow">Get In Touch</p>
        <RevealText
          as="h1"
          text="Shall we start a"
          highlightText="conversation?"
          className="type-h1 text-[#F6F7F3]"
        />
        <p className="text-sm sm:text-lg text-[#A9AEA4] max-w-2xl leading-relaxed">
          Fill out the form below with your project details or reach out directly through our official studio channels.
        </p>
      </div>

      <ContactSection settings={publicContent.settings} onSubmitEnquiry={submitEnquiry} />

      <FaqSection faqs={publicContent.faqs} settings={publicContent.settings} />
    </div>
  );
};
