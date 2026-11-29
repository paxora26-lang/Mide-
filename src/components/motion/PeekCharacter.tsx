import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CharacterMascotConfig,
  CharacterPageId,
  CharacterSectionId,
} from '../../types/database';
import {
  computeCharacterMotionSpec,
  getCharactersForSection,
} from '../../lib/characters/config';
import { useMotionSettings } from './MotionProvider';
import { useCMS } from '../../context/CMSContext';

export interface PeekCharacterProps {
  character: CharacterMascotConfig;
  /** Optional external element to observe for viewport enter/leave (defaults to parent element) */
  triggerRef?: React.RefObject<HTMLElement | null>;
  /** Override visibility state (used by the CMS live preview stage) */
  forceState?: 'hidden' | 'revealed';
  /** Force mobile or desktop sizing in previews */
  forceMobile?: boolean;
  /** Increment to replay the reveal entrance in CMS preview */
  replayKey?: number;
  className?: string;
}

export function resolveCurrentPageId(pathname?: string): CharacterPageId {
  const path = (pathname || (typeof window !== 'undefined' ? window.location.pathname : '/'))
    .split(/[?#]/)[0]
    .replace(/\/+$/, '') || '/';
  if (path === '/') return 'home';
  if (path === '/about') return 'about';
  if (path === '/portfolio' || path.startsWith('/portfolio/')) return 'portfolio';
  if (path === '/services') return 'services';
  if (path === '/packages') return 'packages';
  if (path === '/contact') return 'contact';
  return 'home';
}

function getRevealEasing(animationType: CharacterMascotConfig['animation_type']): [number, number, number, number] {
  switch (animationType) {
    case 'gentle-bounce':
      return [0.34, 1.42, 0.64, 1];
    case 'slide-side':
      return [0.22, 1, 0.36, 1];
    case 'hover-glide':
      return [0.16, 1, 0.3, 1];
    case 'upper-reveal':
      return [0.2, 0.9, 0.28, 1];
    default:
      return [0.22, 1, 0.36, 1];
  }
}

export const PeekCharacter: React.FC<PeekCharacterProps> = ({
  character,
  triggerRef,
  forceState,
  forceMobile,
  replayKey = 0,
  className = '',
}) => {
  const { reducedMotion } = useMotionSettings();
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 767px)').matches;
  });
  const [imgSrc, setImgSrc] = useState<string>(character.image_url);
  const [imgFailed, setImgFailed] = useState<boolean>(false);

  // Reset image source whenever CMS updates character artwork
  useEffect(() => {
    setImgSrc(character.image_url || character.fallback_image_url || '');
    setImgFailed(false);
  }, [character.image_url, character.fallback_image_url]);

  // Track responsive viewport breakpoint cleanly without scroll listeners
  useEffect(() => {
    if (typeof forceMobile === 'boolean' || typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const handleChange = () => setIsMobileViewport(mq.matches);
    handleChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, [forceMobile]);

  const effectiveMobile = typeof forceMobile === 'boolean' ? forceMobile : isMobileViewport;

  const spec = useMemo(
    () =>
      computeCharacterMotionSpec(character, {
        isMobile: effectiveMobile,
        reducedMotion,
      }),
    [character, effectiveMobile, reducedMotion]
  );

  // Bidirectional IntersectionObserver on the host container (triggers both scrolling down & up)
  useEffect(() => {
    if (forceState !== undefined) return;
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const targetEl = triggerRef?.current || anchorRef.current?.parentElement;
    if (!targetEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setInView(entry.isIntersecting);
      },
      {
        threshold: effectiveMobile
          ? [0, Math.min(spec.threshold, 0.12), 0.35]
          : [0, spec.threshold, 0.5],
        rootMargin: effectiveMobile ? '0px 0px -2% 0px' : '-4% 0px -6% 0px',
      }
    );

    observer.observe(targetEl);
    return () => observer.disconnect();
  }, [forceState, triggerRef, spec.threshold, effectiveMobile]);

  if (!spec.visible || imgFailed || !imgSrc) {
    return null;
  }

  const isRevealed = forceState ? forceState === 'revealed' : inView;
  const revealEase = getRevealEasing(character.animation_type);
  const retreatEase: [number, number, number, number] = [0.4, 0, 0.6, 1];

  // Respect prefers-reduced-motion: show a subtle calm static peek when in view without motion sweeps
  const targetAnimate = reducedMotion
    ? isRevealed
      ? {
          x: spec.revealed.x,
          y: spec.revealed.y,
          rotate: 0,
          scale: 1,
          opacity: 0.96,
        }
      : {
          x: spec.revealed.x,
          y: spec.revealed.y,
          rotate: 0,
          scale: 1,
          opacity: 0,
        }
    : isRevealed
    ? {
        x: spec.revealed.x,
        y: spec.revealed.y,
        rotate: spec.observeTiltKeyframes ?? spec.revealed.rotate,
        scale: spec.revealed.scale,
        opacity: spec.revealed.opacity,
      }
    : {
        x: spec.hidden.x,
        y: spec.hidden.y,
        rotate: spec.hidden.rotate,
        scale: spec.hidden.scale,
        opacity: spec.hidden.opacity,
      };

  const transition = reducedMotion
    ? { duration: 0.15 }
    : isRevealed
    ? {
        duration: spec.durationSec,
        delay: spec.delaySec,
        ease: revealEase,
        opacity: {
          duration: 0.18,
          delay: spec.delaySec,
        },
        ...(spec.observeTiltKeyframes
          ? {
              rotate: {
                duration: Math.max(spec.durationSec * 1.45, 0.95),
                delay: spec.delaySec,
                times: [0, 0.45, 0.75, 1],
                ease: 'easeInOut' as const,
              },
            }
          : {}),
      }
    : {
        duration: Math.max(spec.durationSec * 0.62, 0.32),
        delay: 0,
        ease: retreatEase,
        opacity: {
          duration: 0.18,
          delay: Math.max(spec.durationSec * 0.36, 0.16),
        },
      };

  return (
    <div
      ref={anchorRef}
      aria-hidden="true"
      role="presentation"
      data-testid={`peek-character-${character.id}`}
      data-character-id={character.id}
      data-character-section={character.section}
      data-character-position={spec.effectivePosition}
      data-character-state={isRevealed ? 'revealed' : 'hidden'}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      style={{
        ...spec.anchorStyle,
        width: `${spec.sizePx}px`,
        height: `${spec.sizePx}px`,
      }}
      className={`absolute z-0 pointer-events-none select-none ${className}`}
    >
      <motion.div
        key={`${character.id}-${spec.effectivePosition}-${character.animation_type}-${replayKey}`}
        initial={{ ...spec.hidden }}
        animate={targetAnimate}
        transition={transition}
        style={{ willChange: 'transform, opacity' }}
        className="w-full h-full flex items-end justify-center"
      >
        <img
          src={imgSrc}
          alt=""
          aria-hidden="true"
          width={spec.sizePx}
          height={spec.sizePx}
          loading="eager"
          decoding="async"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => {
            if (character.fallback_image_url && imgSrc !== character.fallback_image_url) {
              setImgSrc(character.fallback_image_url);
            } else {
              setImgFailed(true);
            }
          }}
          className="w-full h-full object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)]"
        />
      </motion.div>
    </div>
  );
};

export interface SectionCharacterHostProps {
  section: CharacterSectionId;
  page?: CharacterPageId;
  triggerRef?: React.RefObject<HTMLElement | null>;
  className?: string;
}

/**
 * Renders any CMS-enabled characters assigned to the given section/page behind
 * the sibling z-10 foreground content card inside an `isolate` stacking context.
 */
export const SectionCharacterHost: React.FC<SectionCharacterHostProps> = ({
  section,
  page,
  triggerRef,
  className,
}) => {
  const { content } = useCMS();
  const currentPage = page || resolveCurrentPageId();

  const assignedCharacters = useMemo(
    () =>
      getCharactersForSection(
        content.settings?.character_animations,
        currentPage,
        section
      ),
    [content.settings?.character_animations, currentPage, section]
  );

  if (assignedCharacters.length === 0) return null;

  return (
    <>
      {assignedCharacters.map((char) => (
        <PeekCharacter
          key={char.id}
          character={char}
          triggerRef={triggerRef}
          className={className}
        />
      ))}
    </>
  );
};
