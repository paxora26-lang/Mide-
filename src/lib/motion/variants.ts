import { Variants } from 'motion/react';
import { STUDIO_EASE, MOTION_TIMINGS } from './transitions';

export const fadeUpVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 24,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_TIMINGS.section,
      ease: STUDIO_EASE.editorialOut,
    },
  },
};

export const maskRevealVariants: Variants = {
  hidden: {
    opacity: 0,
    clipPath: 'inset(14% 0% 14% 0% round 24px)',
    scale: 1.04,
  },
  visible: {
    opacity: 1,
    clipPath: 'inset(0% 0% 0% 0% round 24px)',
    scale: 1,
    transition: {
      duration: 0.75,
      ease: STUDIO_EASE.maskReveal,
    },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: MOTION_TIMINGS.staggerStandard,
      delayChildren: 0.05,
    },
  },
};

export const cardItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_TIMINGS.card,
      ease: STUDIO_EASE.editorialOut,
    },
  },
};

export const badgeSpringVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.75,
    y: 12,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 320,
      damping: 24,
      mass: 0.8,
    },
  },
};

export const pageTransitionVariants: Variants = {
  initial: {
    opacity: 0,
    y: 12,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_TIMINGS.page,
      ease: STUDIO_EASE.editorialOut,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: {
      duration: 0.25,
      ease: STUDIO_EASE.editorialOut,
    },
  },
};

export const variants = {
  fadeUp: fadeUpVariants,
  maskReveal: maskRevealVariants,
  staggerContainer: staggerContainerVariants,
  cardItem: cardItemVariants,
  badgeSpring: badgeSpringVariants,
  pageTransition: pageTransitionVariants,
};
