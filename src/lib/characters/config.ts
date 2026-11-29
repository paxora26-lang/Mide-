import {
  CharacterAnimationsSettings,
  CharacterAnimationSpeed,
  CharacterAnimationType,
  CharacterHidingPosition,
  CharacterMascotConfig,
  CharacterPageId,
  CharacterRevealDirection,
  CharacterSectionId,
} from '../../types/database';

export const DEFAULT_CHARACTER_ROSTER: CharacterMascotConfig[] = [
  {
    id: 'dslr-camera',
    name: 'DSLR Camera',
    image_url: '/assets/mascots/dslr-camera.webp',
    fallback_image_url: '/assets/aistudio/Cheerful_3D_Camera_Mascot_31a2fbb0.png',
    page: 'all',
    section: 'hero',
    hiding_position: 'top-left',
    reveal_direction: 'up',
    animation_type: 'peek-top',
    size: 112,
    mobile_size: 86,
    speed: 'normal',
    duration: 0.78,
    delay: 0.42,
    reveal_distance: 60,
    rotation: -8,
    viewport_threshold: 0.15,
    enabled: true,
    desktop_visible: true,
    mobile_visible: true,
  },
  {
    id: 'softbox',
    name: 'Studio Softbox',
    image_url: '/assets/mascots/softbox.webp',
    page: 'all',
    section: 'about',
    hiding_position: 'top-right',
    reveal_direction: 'up',
    animation_type: 'tilt-observe',
    size: 108,
    mobile_size: 84,
    speed: 'normal',
    duration: 0.78,
    delay: 0.12,
    reveal_distance: 62,
    rotation: 9,
    viewport_threshold: 0.25,
    enabled: true,
    desktop_visible: true,
    mobile_visible: true,
  },
  {
    id: 'drone',
    name: 'Cinema Drone',
    image_url: '/assets/mascots/drone.webp',
    fallback_image_url: '/assets/aistudio/Cheerful_Neon_Drone_Mascot_afe4dc9a.png',
    page: 'all',
    section: 'services',
    hiding_position: 'top-right',
    reveal_direction: 'up',
    animation_type: 'hover-glide',
    size: 118,
    mobile_size: 88,
    speed: 'normal',
    duration: 0.85,
    delay: 0.16,
    reveal_distance: 66,
    rotation: -7,
    viewport_threshold: 0.2,
    enabled: true,
    desktop_visible: true,
    mobile_visible: true,
  },
  {
    id: 'camera-lens',
    name: 'Prime Lens',
    image_url: '/assets/mascots/camera-lens.webp',
    fallback_image_url: '/assets/aistudio/Cheerful_Neon_Lens_Character_60c717c5.png',
    page: 'all',
    section: 'portfolio_edge',
    hiding_position: 'right',
    reveal_direction: 'right',
    animation_type: 'slide-side',
    size: 102,
    mobile_size: 82,
    speed: 'normal',
    duration: 0.8,
    delay: 0.24,
    reveal_distance: 58,
    rotation: 12,
    viewport_threshold: 0.25,
    enabled: true,
    desktop_visible: true,
    mobile_visible: true,
  },
  {
    id: 'speedlight',
    name: 'Speedlight Flash',
    image_url: '/assets/mascots/speedlight.webp',
    page: 'all',
    section: 'pricing',
    hiding_position: 'top-right',
    reveal_direction: 'up',
    animation_type: 'gentle-bounce',
    size: 98,
    mobile_size: 82,
    speed: 'snappy',
    duration: 0.68,
    delay: 0.14,
    reveal_distance: 60,
    rotation: 7,
    viewport_threshold: 0.22,
    enabled: true,
    desktop_visible: true,
    mobile_visible: true,
  },
  {
    id: 'clapperboard',
    name: 'Production Slate',
    image_url: '/assets/mascots/clapperboard.webp',
    fallback_image_url: '/assets/aistudio/Cheerful_3D_Clapperboard_Mascot_1eb082f1.png',
    page: 'all',
    section: 'contact',
    hiding_position: 'top-right',
    reveal_direction: 'up',
    animation_type: 'upper-reveal',
    size: 110,
    mobile_size: 86,
    speed: 'normal',
    duration: 0.76,
    delay: 0.15,
    reveal_distance: 64,
    rotation: 6,
    viewport_threshold: 0.24,
    enabled: true,
    desktop_visible: true,
    mobile_visible: true,
  },
];

export const DEFAULT_CHARACTER_ANIMATIONS: CharacterAnimationsSettings = {
  global_enabled: true,
  characters: DEFAULT_CHARACTER_ROSTER,
};

export const CHARACTER_PAGE_OPTIONS: { id: CharacterPageId; label: string }[] = [
  { id: 'all', label: 'All Matching Pages' },
  { id: 'home', label: 'Homepage Only' },
  { id: 'about', label: 'About Page' },
  { id: 'portfolio', label: 'Portfolio Page' },
  { id: 'services', label: 'Services Page' },
  { id: 'packages', label: 'Pricing Page' },
  { id: 'contact', label: 'Contact Page' },
];

export const CHARACTER_SECTION_OPTIONS: { id: CharacterSectionId; label: string }[] = [
  { id: 'hero', label: 'Hero Portrait Frame' },
  { id: 'about', label: 'About Studio Portrait' },
  { id: 'services', label: 'Services Showcase' },
  { id: 'portfolio_featured', label: 'Selected Work · Featured Photo' },
  { id: 'portfolio_edge', label: 'Selected Work · Edge Card' },
  { id: 'pricing', label: 'Pricing Packages Card' },
  { id: 'cta_banner', label: 'Booking CTA Banner' },
  { id: 'contact', label: 'Contact Channels Panel' },
];

export const CHARACTER_POSITION_OPTIONS: { id: CharacterHidingPosition; label: string }[] = [
  { id: 'top', label: 'Top Center' },
  { id: 'top-left', label: 'Top Left Edge' },
  { id: 'top-right', label: 'Top Right Edge' },
  { id: 'left', label: 'Left Side Edge' },
  { id: 'right', label: 'Right Side Edge' },
  { id: 'bottom-right', label: 'Bottom Right Edge' },
];

export const CHARACTER_ANIMATION_TYPE_OPTIONS: { id: CharacterAnimationType; label: string; description: string }[] = [
  { id: 'peek-top', label: 'Peek From Top', description: 'Rises smoothly above a photo edge with a subtle head tilt' },
  { id: 'slide-side', label: 'Slide From Side', description: 'Leans gently out from behind the left or right card edge' },
  { id: 'tilt-observe', label: 'Tilt & Observe', description: 'Peeks out and performs a curious double-tilt before settling' },
  { id: 'gentle-bounce', label: 'Gentle Bounce', description: 'Pops up smoothly with a soft damped editorial spring' },
  { id: 'upper-reveal', label: 'Upper Body Reveal', description: 'Smoothly reveals the upper body & waving hand behind a panel' },
  { id: 'hover-glide', label: 'Aerial Hover Glide', description: 'Glides smoothly into view with a calm aerial settle' },
];

export const CHARACTER_SPEED_OPTIONS: { id: CharacterAnimationSpeed; label: string }[] = [
  { id: 'slow', label: 'Slow & Calm' },
  { id: 'normal', label: 'Balanced' },
  { id: 'snappy', label: 'Snappy' },
];

export function resolveSpeedMultiplier(speed?: CharacterAnimationSpeed): number {
  switch (speed) {
    case 'slow':
      return 1.35;
    case 'snappy':
      return 0.72;
    default:
      return 1;
  }
}

export function inferRevealDirection(position: CharacterHidingPosition): CharacterRevealDirection {
  switch (position) {
    case 'left':
      return 'left';
    case 'right':
      return 'right';
    case 'bottom-right':
      return 'down';
    default:
      return 'up';
  }
}

function cloneDefaultRoster(): CharacterMascotConfig[] {
  return DEFAULT_CHARACTER_ROSTER.map((item) => ({ ...item }));
}

/**
 * Resolves CMS character animation settings without ever overwriting admin edits.
 * Defaults are only used when no CMS configuration has been stored yet, or to fill
 * missing optional fields on an individual stored character record.
 */
export function resolveCharacterAnimationsSettings(
  raw?: Partial<CharacterAnimationsSettings> | null
): CharacterAnimationsSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      global_enabled: true,
      characters: cloneDefaultRoster(),
    };
  }

  const globalEnabled = raw.global_enabled !== false;
  if (!Array.isArray(raw.characters)) {
    return {
      global_enabled: globalEnabled,
      characters: cloneDefaultRoster(),
    };
  }

  const defaultById = new Map(DEFAULT_CHARACTER_ROSTER.map((c) => [c.id, c]));

  const normalized = raw.characters
    .filter((entry): entry is CharacterMascotConfig => Boolean(entry && typeof entry === 'object' && entry.id))
    .map((entry) => {
      const base = defaultById.get(entry.id);
      const hidingPos = entry.hiding_position || base?.hiding_position || 'top-right';
      return {
        id: String(entry.id),
        name: String(entry.name || base?.name || 'Studio Character'),
        image_url: String(entry.image_url ?? base?.image_url ?? ''),
        fallback_image_url: entry.fallback_image_url ?? base?.fallback_image_url,
        page: (entry.page || base?.page || 'all') as CharacterPageId,
        section: (entry.section || base?.section || 'about') as CharacterSectionId,
        hiding_position: hidingPos,
        reveal_direction: entry.reveal_direction || inferRevealDirection(hidingPos),
        animation_type: entry.animation_type || base?.animation_type || 'peek-top',
        size: clampNumber(Number(entry.size ?? base?.size ?? 108), 56, 200),
        mobile_size: clampNumber(
          Number(entry.mobile_size ?? base?.mobile_size ?? Math.round((entry.size ?? 108) * 0.64)),
          44,
          120
        ),
        speed: entry.speed || base?.speed || 'normal',
        duration: clampNumber(Number(entry.duration ?? base?.duration ?? 0.76), 0.25, 2.2),
        delay: clampNumber(Number(entry.delay ?? base?.delay ?? 0.12), 0, 1.2),
        reveal_distance: clampNumber(Number(entry.reveal_distance ?? base?.reveal_distance ?? 60), 20, 140),
        rotation: clampNumber(Number(entry.rotation ?? base?.rotation ?? 6), -35, 35),
        viewport_threshold: clampNumber(Number(entry.viewport_threshold ?? base?.viewport_threshold ?? 0.22), 0.05, 0.8),
        enabled: entry.enabled !== false,
        desktop_visible: entry.desktop_visible !== false,
        mobile_visible: entry.mobile_visible !== false,
      };
    });

  return {
    global_enabled: globalEnabled,
    characters: normalized,
  };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function getCharactersForSection(
  rawSettings: Partial<CharacterAnimationsSettings> | null | undefined,
  currentPage: CharacterPageId,
  section: CharacterSectionId
): CharacterMascotConfig[] {
  const settings = resolveCharacterAnimationsSettings(rawSettings);
  if (!settings.global_enabled) return [];

  return settings.characters.filter((char) => {
    if (!char.enabled) return false;
    if (char.section !== section) return false;
    if (!char.image_url && !char.fallback_image_url) return false;
    return char.page === 'all' || char.page === currentPage;
  });
}

export interface CharacterTransformState {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  opacity: number;
}

export interface CharacterMotionSpec {
  visible: boolean;
  sizePx: number;
  effectivePosition: CharacterHidingPosition;
  anchorStyle: {
    top?: string;
    bottom?: string;
    left?: string;
    right?: string;
  };
  hidden: CharacterTransformState;
  revealed: CharacterTransformState;
  observeTiltKeyframes?: number[];
  durationSec: number;
  delaySec: number;
  threshold: number;
}

/**
 * Pure geometry & animation transform calculator for behind-element character occlusion.
 *
 * Every anchor sits just inside the foreground card's border (at z-0 behind the z-10 card).
 * - In `hidden`, the character is tucked fully behind the card's opaque surface.
 * - In `revealed`, it translates smoothly outward across the edge so its head, eyes, and
 *   upper body emerge naturally while its lower portion remains occluded behind the card.
 */
export function computeCharacterMotionSpec(
  config: CharacterMascotConfig,
  options: { isMobile: boolean; reducedMotion: boolean }
): CharacterMotionSpec {
  const { isMobile, reducedMotion } = options;

  const visible =
    config.enabled && (isMobile ? config.mobile_visible : config.desktop_visible);

  const desktopSizePx = clampNumber(config.size, 64, 185);
  const rawMobileSize = config.mobile_size ?? Math.round(desktopSizePx * 0.76);
  const boostedMobileSize = Math.min(Math.max(rawMobileSize, 78), Math.max(52, desktopSizePx - 8));
  const sizePx = isMobile ? clampNumber(boostedMobileSize, 52, 108) : desktopSizePx;

  // On narrow mobile screens, convert side-peeking characters to clean top-right peeks
  // so they never trigger horizontal overflow or clip against the viewport edges.
  const effectivePosition: CharacterHidingPosition =
    isMobile && (config.hiding_position === 'left' || config.hiding_position === 'right')
      ? 'top-right'
      : config.hiding_position;

  const distanceScale = isMobile ? 0.88 : 1;
  const revealFraction = clampNumber(config.reveal_distance / 100, 0.35, 0.85);
  const peekPx = Math.round(sizePx * revealFraction * distanceScale);
  const tuckedPx = Math.round(sizePx * 0.24);
  const speedMul = resolveSpeedMultiplier(config.speed);
  const durationSec = reducedMotion
    ? 0.01
    : Number(clampNumber(config.duration * speedMul, 0.28, 1.8).toFixed(2));
  const delaySec = reducedMotion ? 0 : Number(clampNumber(config.delay, 0, 1.0).toFixed(2));
  const rot = reducedMotion ? 0 : config.rotation;

  let anchorStyle: CharacterMotionSpec['anchorStyle'];
  let hidden: CharacterTransformState;
  let revealed: CharacterTransformState;

  switch (effectivePosition) {
    case 'top':
      anchorStyle = { top: '0px', left: `calc(50% - ${Math.round(sizePx / 2)}px)` };
      hidden = { x: 0, y: tuckedPx, rotate: rot * 0.35, scale: 0.9, opacity: 0 };
      revealed = { x: 0, y: -peekPx, rotate: rot, scale: 1, opacity: 1 };
      break;

    case 'top-left':
      anchorStyle = { top: '0px', left: isMobile ? '14px' : '22px' };
      hidden = { x: 8, y: tuckedPx, rotate: 0, scale: 0.9, opacity: 0 };
      revealed = { x: 0, y: -peekPx, rotate: rot, scale: 1, opacity: 1 };
      break;

    case 'top-right':
      anchorStyle = { top: '0px', right: isMobile ? '14px' : '22px' };
      hidden = { x: -8, y: tuckedPx, rotate: 0, scale: 0.9, opacity: 0 };
      revealed = { x: 0, y: -peekPx, rotate: rot, scale: 1, opacity: 1 };
      break;

    case 'left':
      anchorStyle = { left: '0px', top: '26%' };
      hidden = { x: tuckedPx, y: 0, rotate: 0, scale: 0.9, opacity: 0 };
      revealed = { x: -Math.round(peekPx * 0.92), y: -6, rotate: rot < 0 ? rot : -Math.abs(rot || 10), scale: 1, opacity: 1 };
      break;

    case 'right':
      anchorStyle = { right: '0px', top: '26%' };
      hidden = { x: -tuckedPx, y: 0, rotate: 0, scale: 0.9, opacity: 0 };
      revealed = { x: Math.round(peekPx * 0.92), y: -6, rotate: rot > 0 ? rot : Math.abs(rot || 10), scale: 1, opacity: 1 };
      break;

    case 'bottom-right':
      anchorStyle = { bottom: '0px', right: isMobile ? '14px' : '22px' };
      hidden = { x: -6, y: -tuckedPx, rotate: 0, scale: 0.9, opacity: 0 };
      revealed = { x: 0, y: Math.round(peekPx * 0.88), rotate: rot, scale: 1, opacity: 1 };
      break;
  }

  let observeTiltKeyframes: number[] | undefined;
  if (!reducedMotion && config.animation_type === 'tilt-observe') {
    observeTiltKeyframes = [hidden.rotate, rot + 5, rot - 2.5, rot];
  } else if (!reducedMotion && config.animation_type === 'hover-glide') {
    observeTiltKeyframes = [hidden.rotate, rot - 4, rot + 2, rot];
  }

  return {
    visible,
    sizePx,
    effectivePosition,
    anchorStyle,
    hidden,
    revealed,
    observeTiltKeyframes,
    durationSec,
    delaySec,
    threshold: clampNumber(config.viewport_threshold, 0.05, 0.8),
  };
}
