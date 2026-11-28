import React from 'react';
import { motion } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { getPortfolioCardTransition } from '../../lib/motion/presets';
import { STUDIO_EASE } from '../../lib/motion/transitions';

export interface PortfolioTransitionProps {
  projectId: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const PortfolioTransition: React.FC<PortfolioTransitionProps> = ({
  projectId,
  children,
  className = '',
  onClick,
}) => {
  const { reducedMotion, portfolioPreset, intensityMultiplier } = useMotionSystem();
  const config = getPortfolioCardTransition(portfolioPreset);

  if (reducedMotion) {
    return (
      <div onClick={onClick} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.article
      layout
      layoutId={config.enableSharedLayout ? `portfolio-card-${projectId}` : undefined}
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      whileHover={{ y: -5 }}
      transition={{
        duration: 0.45 * intensityMultiplier,
        ease: STUDIO_EASE.editorialOut,
      }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.article>
  );
};
