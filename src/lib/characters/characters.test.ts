import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CHARACTER_ANIMATIONS,
  DEFAULT_CHARACTER_ROSTER,
  resolveCharacterAnimationsSettings,
  getCharactersForSection,
  computeCharacterMotionSpec,
  resolveSpeedMultiplier,
} from './config';
import { SiteSettingsSchema } from '../schemas';

test('default character roster contains all 6 Midecoys photography mascots including Hero first view', () => {
  const ids = DEFAULT_CHARACTER_ROSTER.map((c) => c.id);
  assert.deepEqual(ids, [
    'dslr-camera',
    'softbox',
    'drone',
    'camera-lens',
    'speedlight',
    'clapperboard',
  ]);
  for (const char of DEFAULT_CHARACTER_ROSTER) {
    assert.ok(char.image_url.startsWith('/assets/mascots/'));
    assert.ok(char.image_url.endsWith('.webp'));
    assert.equal(char.enabled, true);
  }
});

test('resolveCharacterAnimationsSettings preserves CMS modifications without overwriting defaults', () => {
  const saved = {
    global_enabled: false,
    characters: [
      {
        ...DEFAULT_CHARACTER_ROSTER[0],
        name: 'Custom Studio Camera',
        image_url: 'https://cdn.example.com/custom-camera.webp',
        size: 136,
        enabled: false,
        mobile_visible: false,
      },
    ],
  };

  const resolved = resolveCharacterAnimationsSettings(saved);
  assert.equal(resolved.global_enabled, false);
  assert.equal(resolved.characters.length, 1);
  assert.equal(resolved.characters[0].name, 'Custom Studio Camera');
  assert.equal(resolved.characters[0].image_url, 'https://cdn.example.com/custom-camera.webp');
  assert.equal(resolved.characters[0].size, 136);
  assert.equal(resolved.characters[0].enabled, false);
  assert.equal(resolved.characters[0].mobile_visible, false);
});

test('getCharactersForSection respects global_enabled, individual enabled, and page/section filters', () => {
  const heroHome = getCharactersForSection(DEFAULT_CHARACTER_ANIMATIONS, 'home', 'hero');
  assert.equal(heroHome.length, 1);
  assert.equal(heroHome[0].id, 'dslr-camera');

  const aboutHome = getCharactersForSection(DEFAULT_CHARACTER_ANIMATIONS, 'home', 'about');
  assert.equal(aboutHome.length, 1);
  assert.equal(aboutHome[0].id, 'softbox');

  const disabledGlobal = getCharactersForSection(
    { ...DEFAULT_CHARACTER_ANIMATIONS, global_enabled: false },
    'home',
    'about'
  );
  assert.equal(disabledGlobal.length, 0);

  const homeOnlySettings = {
    global_enabled: true,
    characters: DEFAULT_CHARACTER_ROSTER.map((c) =>
      c.id === 'softbox' ? { ...c, page: 'home' as const } : c
    ),
  };
  assert.equal(getCharactersForSection(homeOnlySettings, 'home', 'about').length, 1);
  assert.equal(getCharactersForSection(homeOnlySettings, 'about', 'about').length, 0);
});

test('computeCharacterMotionSpec produces tucked hidden coordinates and protruding revealed coordinates', () => {
  const camera = DEFAULT_CHARACTER_ROSTER.find((c) => c.id === 'dslr-camera')!;
  const desktopSpec = computeCharacterMotionSpec(camera, { isMobile: false, reducedMotion: false });
  assert.equal(desktopSpec.visible, true);
  assert.ok(desktopSpec.hidden.y > 0, 'Top-peeking character starts tucked downward behind card');
  assert.ok(desktopSpec.revealed.y < 0, 'Top-peeking character moves upward out from behind card');
  assert.equal(desktopSpec.hidden.opacity, 0);
  assert.equal(desktopSpec.revealed.opacity, 1);

  const lens = DEFAULT_CHARACTER_ROSTER.find((c) => c.id === 'camera-lens')!;
  const lensDesktop = computeCharacterMotionSpec(lens, { isMobile: false, reducedMotion: false });
  assert.equal(lensDesktop.effectivePosition, 'right');
  assert.ok(lensDesktop.hidden.x < 0, 'Right-edge character starts tucked leftward behind card');
  assert.ok(lensDesktop.revealed.x > 0, 'Right-edge character moves rightward out from behind card');

  // Mobile visibility & side-to-top fallback prevents horizontal overflow on narrow phones
  // while keeping all 6 mascots clearly visible and proportionally scaled on iOS & Android
  const lensMobileDefault = computeCharacterMotionSpec(lens, { isMobile: true, reducedMotion: false });
  assert.equal(lensMobileDefault.visible, true, 'All 6 studio mascots default to visible on mobile');
  assert.equal(lensMobileDefault.effectivePosition, 'top-right');
  assert.ok(lensMobileDefault.sizePx < lensDesktop.sizePx, 'Mobile mascot size scales down cleanly');
  assert.ok(Math.abs(lensMobileDefault.revealed.y) >= 38, 'Mobile mascot peeks clearly above its host card');

  const lensMobileHidden = computeCharacterMotionSpec(
    { ...lens, mobile_visible: false },
    { isMobile: true, reducedMotion: false }
  );
  assert.equal(lensMobileHidden.visible, false, 'Respects explicit mobile_visible: false override');
});

test('computeCharacterMotionSpec honors prefers-reduced-motion and animation speed presets', () => {
  const softbox = DEFAULT_CHARACTER_ROSTER.find((c) => c.id === 'softbox')!;
  const normalSpec = computeCharacterMotionSpec(softbox, { isMobile: false, reducedMotion: false });
  const slowSpec = computeCharacterMotionSpec(
    { ...softbox, speed: 'slow' },
    { isMobile: false, reducedMotion: false }
  );
  const reducedSpec = computeCharacterMotionSpec(softbox, { isMobile: false, reducedMotion: true });

  assert.ok(slowSpec.durationSec > normalSpec.durationSec);
  assert.equal(reducedSpec.delaySec, 0);
  assert.equal(reducedSpec.revealed.rotate, 0);
  assert.equal(reducedSpec.observeTiltKeyframes, undefined);
  assert.equal(resolveSpeedMultiplier('snappy'), 0.72);
});

test('SiteSettingsSchema accepts and validates character_animations payload', () => {
  const parsed = SiteSettingsSchema.safeParse({
    character_animations: DEFAULT_CHARACTER_ANIMATIONS,
  });
  assert.equal(parsed.success, true);
});
