import { useState, useEffect } from 'react';
import { useCMS } from '../context/CMSContext';

/**
 * Combines operating-system prefers-reduced-motion with the CMS global motion_enabled flag.
 */
export function useReducedMotion(): boolean {
  const [osReduced, setOsReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  const { content } = useCMS();
  const cmsMotionEnabled = content?.theme?.motion_enabled ?? true;
  return Boolean(osReduced || !cmsMotionEnabled);
}
