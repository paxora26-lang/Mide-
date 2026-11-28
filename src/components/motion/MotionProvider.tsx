import React, { createContext, useContext } from 'react';
import { MotionConfig } from 'motion/react';
import { useCMS } from '../../context/CMSContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  HeroEntrancePreset,
  MotionIntensity,
  PortfolioTransitionPreset,
  SectionRevealPreset,
  ThemeSettings,
} from '../../types/database';
import { STUDIO_EASE, getIntensityMultiplier } from '../../lib/motion/transitions';

export interface MotionSystemContextValue {
  reducedMotion: boolean;
  motionEnabled: boolean;
  isAnimated: boolean;
  intensity: MotionIntensity;
  intensityMultiplier: number;
  sectionPreset: SectionRevealPreset;
  heroPreset: HeroEntrancePreset;
  portfolioPreset: PortfolioTransitionPreset;
  marqueeEnabled: boolean;
  parallaxEnabled: boolean;
}

const MotionSystemContext = createContext<MotionSystemContextValue>({
  reducedMotion: false,
  motionEnabled: true,
  isAnimated: true,
  intensity: 'cinematic',
  intensityMultiplier: 1,
  sectionPreset: 'fade-up',
  heroPreset: 'cinematic',
  portfolioPreset: 'shared-layout',
  marqueeEnabled: true,
  parallaxEnabled: true,
});

export const MotionProvider: React.FC<{
  children: React.ReactNode;
  theme?: ThemeSettings;
}> = ({ children, theme: propTheme }) => {
  const { content } = useCMS();
  const reducedMotion = useReducedMotion();
  const theme = propTheme || content?.theme;

  const motionEnabled = (theme?.motion_enabled ?? true) && !reducedMotion;
  const intensity: MotionIntensity = theme?.motion_intensity || 'cinematic';
  const intensityMultiplier = motionEnabled ? getIntensityMultiplier(intensity) : 0;
  const sectionPreset: SectionRevealPreset = theme?.section_reveal_preset || 'fade-up';
  const heroPreset: HeroEntrancePreset = theme?.hero_entrance_preset || 'cinematic';
  const portfolioPreset: PortfolioTransitionPreset =
    theme?.portfolio_transition_preset || 'shared-layout';
  const marqueeEnabled = (theme?.marquee_enabled ?? true) && !reducedMotion;
  const parallaxEnabled = (theme?.parallax_enabled ?? true) && !reducedMotion;

  return (
    <MotionSystemContext.Provider
      value={{
        reducedMotion,
        motionEnabled,
        isAnimated: motionEnabled,
        intensity,
        intensityMultiplier,
        sectionPreset,
        heroPreset,
        portfolioPreset,
        marqueeEnabled,
        parallaxEnabled,
      }}
    >
      <MotionConfig
        reducedMotion={reducedMotion ? 'always' : 'user'}
        transition={{
          duration: 0.45 * (intensityMultiplier || 1),
          ease: STUDIO_EASE.editorialOut,
        }}
      >
        {children}
      </MotionConfig>
    </MotionSystemContext.Provider>
  );
};

export const useMotionSystem = () => useContext(MotionSystemContext);
export const useMotionSettings = useMotionSystem;
