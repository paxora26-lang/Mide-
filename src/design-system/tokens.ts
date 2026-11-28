/**
 * Centralized Design System Tokens — Midecoys Photography & Studio CMS
 *
 * Single source of truth mirrored with CSS custom properties in /src/index.css.
 * Future visual adjustments can be applied here and in index.css without
 * manually hunting hardcoded values across pages.
 */

export const designTokens = {
  colors: {
    public: {
      canvas: '#090A08',
      secondary: '#151813',
      surface: '#20231E',
      elevated: '#282C25',
      textPrimary: '#F6F7F3',
      textSecondary: '#D4D7D0',
      textMuted: '#A9AEA4',
      accent: '#C5FF3D',
      accentHover: '#B4F028',
      onAccent: '#090A08',
      borderSubtle: 'rgba(255, 255, 255, 0.08)',
      borderStrong: 'rgba(255, 255, 255, 0.16)',
    },
    cms: {
      canvas: '#F7F9FC',
      secondary: '#EEF2F7',
      surface: '#FFFFFF',
      sidebar: '#141519',
      textPrimary: '#141519',
      textSecondary: '#374151',
      textMuted: '#525866',
      accent: '#141519',
      accentHighlight: '#C5FF3D',
      borderSubtle: '#E4E7EC',
      borderStrong: '#CBD5E1',
    },
    semantic: {
      success: { dark: '#4ADE80', light: '#15803D' },
      warning: { dark: '#FBBF24', light: '#B45309' },
      error: { dark: '#F87171', light: '#B91C1C' },
      info: { dark: '#38BDF8', light: '#0369A1' },
    },
  },
  typography: {
    families: {
      sans: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      display: "'Syne', 'Plus Jakarta Sans', system-ui, sans-serif",
      mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    },
    weights: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeights: {
      tight: 1.1,
      snug: 1.25,
      normal: 1.55,
      relaxed: 1.65,
    },
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    '2xl': '48px',
    '3xl': '64px',
    sectionY: {
      mobile: '48px',
      tablet: '80px',
      desktop: '112px',
    },
  },
  radii: {
    sm: '8px',
    control: '12px',
    md: '16px',
    card: '24px',
    cardLg: '32px',
    pill: '9999px',
  },
  containers: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    cmsMax: '1380px',
  },
  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
  },
  icons: {
    xs: 14,
    sm: 16,
    md: 20,
    lg: 24,
    strokeWidth: 2,
  },
  zIndex: {
    base: 0,
    sticky: 20,
    floating: 30,
    header: 40,
    drawer: 50,
    modal: 70,
    toast: 90,
  },
  durations: {
    fast: 150,
    normal: 220,
    slow: 380,
  },
  controls: {
    minTouchTarget: 44,
    heightSm: 40,
    heightMd: 44,
    heightLg: 48,
  },
} as const;

export type DesignTokens = typeof designTokens;
