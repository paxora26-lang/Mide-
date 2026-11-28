import React from 'react';
import { motion } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { STUDIO_EASE } from '../../lib/motion/transitions';

export interface RevealImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  priority?: boolean;
  delay?: number;
  layoutId?: string;
}

export const RevealImage: React.FC<RevealImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'overflow-hidden rounded-3xl',
  priority = false,
  delay = 0,
  layoutId,
}) => {
  const { reducedMotion, intensityMultiplier } = useMotionSystem();

  if (reducedMotion || priority) {
    return (
      <div className={containerClassName}>
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding={priority ? 'sync' : 'async'}
          className={className}
        />
      </div>
    );
  }

  return (
    <motion.div
      layoutId={layoutId}
      initial={{
        opacity: 0,
        clipPath: 'inset(10% 0% 10% 0% round 24px)',
      }}
      whileInView={{
        opacity: 1,
        clipPath: 'inset(0% 0% 0% 0% round 24px)',
      }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{
        duration: 0.72 * intensityMultiplier,
        delay,
        ease: STUDIO_EASE.maskReveal,
      }}
      className={containerClassName}
    >
      <motion.img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        initial={{ scale: 1.07 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        transition={{
          duration: 0.9 * intensityMultiplier,
          delay,
          ease: STUDIO_EASE.editorialOut,
        }}
        className={className}
      />
    </motion.div>
  );
};
