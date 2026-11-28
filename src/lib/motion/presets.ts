import { Variants } from 'motion/react';
import {
  HeroEntrancePreset,
  PortfolioTransitionPreset,
  SectionRevealPreset,
} from '../../types/database';
import { STUDIO_EASE } from './transitions';

export function getSectionPresetVariants(preset: SectionRevealPreset = 'fade-up'): Variants {
  switch (preset) {
    case 'mask-reveal':
      return {
        hidden: { opacity: 0, clipPath: 'inset(8% 0% 8% 0% round 16px)', y: 16 },
        visible: {
          opacity: 1,
          clipPath: 'inset(0% 0% 0% 0% round 16px)',
          y: 0,
          transition: { duration: 0.7, ease: STUDIO_EASE.maskReveal },
        },
      };
    case 'spring':
      return {
        hidden: { opacity: 0, y: 28, scale: 0.98 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { type: 'spring', stiffness: 200, damping: 24 },
        },
      };
    case 'fade-up':
    default:
      return {
        hidden: { opacity: 0, y: 24 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.6, ease: STUDIO_EASE.editorialOut },
        },
      };
  }
}

export function getHeroEntranceConfig(preset: HeroEntrancePreset = 'cinematic') {
  switch (preset) {
    case 'minimal':
      return {
        stagger: 0.04,
        duration: 0.35,
        enableBadgeSpring: false,
        enableRingRotation: false,
      };
    case 'editorial':
      return {
        stagger: 0.07,
        duration: 0.55,
        enableBadgeSpring: true,
        enableRingRotation: false,
      };
    case 'cinematic':
    default:
      return {
        stagger: 0.09,
        duration: 0.68,
        enableBadgeSpring: true,
        enableRingRotation: true,
      };
  }
}

export function getPortfolioCardTransition(preset: PortfolioTransitionPreset = 'shared-layout') {
  switch (preset) {
    case 'crossfade':
      return { enableSharedLayout: false, scaleOnHover: 1.02 };
    case 'zoom':
      return { enableSharedLayout: false, scaleOnHover: 1.05 };
    case 'shared-layout':
    default:
      return { enableSharedLayout: true, scaleOnHover: 1.04 };
  }
}
