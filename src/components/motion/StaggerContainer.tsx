import React from 'react';
import { motion } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { STUDIO_EASE, MOTION_TIMINGS } from '../../lib/motion/transitions';

export interface StaggerContainerProps {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
  delayChildren?: number;
}

export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  children,
  className = '',
  staggerDelay = MOTION_TIMINGS.staggerStandard,
  delayChildren = 0.05,
}) => {
  const { reducedMotion, intensityMultiplier } = useMotionSystem();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-60px' }}
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: {
            staggerChildren: staggerDelay * intensityMultiplier,
            delayChildren: delayChildren * intensityMultiplier,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  const { reducedMotion, intensityMultiplier } = useMotionSystem();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: MOTION_TIMINGS.card * intensityMultiplier,
            ease: STUDIO_EASE.editorialOut,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
