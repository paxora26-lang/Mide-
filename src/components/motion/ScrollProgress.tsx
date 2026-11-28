import React from 'react';
import { motion } from 'motion/react';
import { useScrollProgress } from '../../hooks/useScrollProgress';
import { useMotionSystem } from './MotionProvider';

export const ScrollProgress: React.FC = () => {
  const { smoothProgress } = useScrollProgress();
  const { reducedMotion } = useMotionSystem();

  if (reducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{
        scaleX: smoothProgress,
        transformOrigin: '0%',
      }}
      className="fixed top-0 left-0 right-0 h-[2.5px] bg-[#C5FF3D] z-50 pointer-events-none shadow-[0_0_10px_rgba(197,255,61,0.5)]"
    />
  );
};
