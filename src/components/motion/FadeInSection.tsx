import React from 'react';
import { motion } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { getSectionPresetVariants } from '../../lib/motion/presets';

export interface FadeInSectionProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  id?: string;
}

export const FadeInSection: React.FC<FadeInSectionProps> = ({
  children,
  className = '',
  delay = 0,
  id,
}) => {
  const { reducedMotion, sectionPreset } = useMotionSystem();

  if (reducedMotion) {
    return (
      <div id={id} className={className}>
        {children}
      </div>
    );
  }

  const variants = getSectionPresetVariants(sectionPreset);

  return (
    <motion.div
      id={id}
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-70px' }}
      transition={{ delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
