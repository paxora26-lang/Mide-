import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { STUDIO_EASE } from '../../lib/motion/transitions';

export interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
}

export const PageTransition: React.FC<PageTransitionProps> = ({ routeKey, children }) => {
  const { reducedMotion, intensityMultiplier } = useMotionSystem();

  if (reducedMotion) {
    return <>{children}</>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={routeKey}
        initial={{ opacity: 0, y: 12 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.45 * intensityMultiplier,
            ease: STUDIO_EASE.editorialOut,
          },
        }}
        exit={{
          opacity: 0,
          y: -8,
          transition: {
            duration: 0.22 * intensityMultiplier,
            ease: STUDIO_EASE.editorialOut,
          },
        }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};
