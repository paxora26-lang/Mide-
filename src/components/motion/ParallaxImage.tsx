import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { useMotionSystem } from './MotionProvider';

export interface ParallaxImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  offsetRange?: [string, string];
  offset?: number;
}

export const ParallaxImage: React.FC<ParallaxImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative overflow-hidden rounded-3xl',
  offsetRange,
  offset = 20,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { parallaxEnabled } = useMotionSystem();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const computedRange: [string, string] = offsetRange || [`-${offset}px`, `${offset}px`];
  const y = useTransform(scrollYProgress, [0, 1], computedRange);

  return (
    <div ref={ref} className={containerClassName}>
      {parallaxEnabled ? (
        <motion.img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          style={{ y, scale: 1.08 }}
          className={`${className} will-change-transform`}
        />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={className}
        />
      )}
    </div>
  );
};
