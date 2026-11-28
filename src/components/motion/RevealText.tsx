import React from 'react';
import { motion } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { STUDIO_EASE } from '../../lib/motion/transitions';

export interface RevealTextProps {
  text: string;
  highlightText?: string;
  className?: string;
  delay?: number;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'span' | 'div' | 'p';
  splitBy?: 'words' | 'lines';
}

export const RevealText: React.FC<RevealTextProps> = ({
  text,
  highlightText,
  className = '',
  delay = 0,
  as = 'span',
  splitBy = 'words',
}) => {
  const { reducedMotion, intensityMultiplier } = useMotionSystem();
  const Tag = as;

  if (reducedMotion) {
    return (
      <Tag className={className}>
        {text}
        {highlightText && (
          <>
            {' '}
            <span className="text-[#C5FF3D] inline-block">{highlightText}</span>
          </>
        )}
      </Tag>
    );
  }

  const tokens = (splitBy === 'lines' ? text.split('\n') : text.trim().split(/\s+/)).filter(Boolean);
  const highlightTokens = highlightText ? highlightText.trim().split(/\s+/).filter(Boolean) : [];
  const fullLabel = highlightText ? `${text} ${highlightText}` : text;

  return (
    <Tag className={`block ${className}`} aria-label={fullLabel}>
      {tokens.map((token, idx) => (
        <React.Fragment key={`${token}-${idx}`}>
          <span className="inline-block overflow-hidden align-bottom pb-[0.06em]">
            <motion.span
              initial={{ y: '105%', opacity: 0 }}
              whileInView={{ y: '0%', opacity: 1 }}
              viewport={{ once: true, margin: '-20px' }}
              transition={{
                duration: 0.52 * (intensityMultiplier || 1),
                delay: delay + idx * 0.04 * (intensityMultiplier || 1),
                ease: STUDIO_EASE.maskReveal,
              }}
              className="inline-block will-change-transform"
            >
              {token}
            </motion.span>
          </span>
          {(highlightTokens.length > 0 || idx < tokens.length - 1) && ' '}
        </React.Fragment>
      ))}
      {highlightTokens.map((token, idx) => (
        <React.Fragment key={`hl-${token}-${idx}`}>
          <span className="inline-block overflow-hidden align-bottom pb-[0.06em]">
            <motion.span
              initial={{ y: '105%', opacity: 0 }}
              whileInView={{ y: '0%', opacity: 1 }}
              viewport={{ once: true, margin: '-20px' }}
              transition={{
                duration: 0.56 * (intensityMultiplier || 1),
                delay: delay + (tokens.length + idx) * 0.04 * (intensityMultiplier || 1),
                ease: STUDIO_EASE.maskReveal,
              }}
              className="inline-block text-[#C5FF3D] will-change-transform"
            >
              {token}
            </motion.span>
          </span>
          {idx < highlightTokens.length - 1 && ' '}
        </React.Fragment>
      ))}
    </Tag>
  );
};
