import { Transition } from 'motion/react';
import { MotionIntensity } from '../../types/database';

/**
 * Editorial & Studio Easing Curves
 * Restrained, high-craft cubic-bezier curves inspired by Motion & Vercel View Transitions.
 */
export const STUDIO_EASE = {
  editorialOut: [0.22, 1, 0.36, 1] as [number, number, number, number],
  smoothInOut: [0.65, 0, 0.35, 1] as [number, number, number, number],
  maskReveal: [0.16, 1, 0.3, 1] as [number, number, number, number],
};

/**
 * Global Motion Tokens:
 * - Microinteractions: 150–250ms
 * - Card reveals: 350–550ms
 * - Section reveals: 500–800ms
 * - Page transitions: 400–700ms
 * - Stagger intervals: 50–100ms
 */
export const MOTION_TIMINGS = {
  micro: 0.2,
  card: 0.45,
  section: 0.65,
  page: 0.5,
  staggerFast: 0.05,
  staggerStandard: 0.08,
};

export function getIntensityMultiplier(intensity: MotionIntensity = 'cinematic'): number {
  switch (intensity) {
    case 'subtle':
      return 0.65;
    case 'standard':
      return 0.85;
    case 'cinematic':
    default:
      return 1.0;
  }
}

export const TRANSITIONS: Record<string, Transition> = {
  micro: {
    duration: MOTION_TIMINGS.micro,
    ease: STUDIO_EASE.editorialOut,
  },
  fast: {
    duration: MOTION_TIMINGS.micro,
    ease: STUDIO_EASE.editorialOut,
  },
  smooth: {
    duration: MOTION_TIMINGS.card,
    ease: STUDIO_EASE.editorialOut,
  },
  cinematic: {
    duration: MOTION_TIMINGS.section,
    ease: STUDIO_EASE.editorialOut,
  },
  card: {
    duration: MOTION_TIMINGS.card,
    ease: STUDIO_EASE.editorialOut,
  },
  section: {
    duration: MOTION_TIMINGS.section,
    ease: STUDIO_EASE.editorialOut,
  },
  page: {
    duration: MOTION_TIMINGS.page,
    ease: STUDIO_EASE.editorialOut,
  },
  springSnappy: {
    type: 'spring',
    stiffness: 320,
    damping: 28,
    mass: 0.8,
  },
  springGentle: {
    type: 'spring',
    stiffness: 180,
    damping: 24,
    mass: 1,
  },
};

export const transitions = TRANSITIONS;
