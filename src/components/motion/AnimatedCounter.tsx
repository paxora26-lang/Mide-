import React, { useEffect, useRef, useState } from 'react';
import { useInView, animate } from 'motion/react';
import { useMotionSystem } from './MotionProvider';
import { STUDIO_EASE } from '../../lib/motion/transitions';

export interface AnimatedCounterProps {
  value: string | number;
  prefix?: string;
  suffix?: string;
  className?: string;
  duration?: number;
}

/**
 * Formats numbers while preserving leading zeros (e.g. "08") or Brazilian comma decimals ("5,0").
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  prefix = '',
  suffix = '',
  className = '',
  duration = 1.2,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-40px' });
  const { reducedMotion } = useMotionSystem();

  const rawStr = String(value).trim();
  const hasCommaDecimal = rawStr.includes(',');
  const hasLeadingZero = /^0\d+$/.test(rawStr);
  const numericTarget = parseFloat(rawStr.replace(',', '.')) || 0;

  const formatVal = (n: number): string => {
    if (hasCommaDecimal) {
      return n.toFixed(1).replace('.', ',');
    }
    const rounded = Math.round(n);
    if (hasLeadingZero && rounded < 10) {
      return `0${rounded}`;
    }
    return String(rounded);
  };

  const [display, setDisplay] = useState<string>(() => formatVal(numericTarget));

  useEffect(() => {
    if (reducedMotion || !isInView) {
      setDisplay(formatVal(numericTarget));
      return;
    }

    const controls = animate(0, numericTarget, {
      duration,
      ease: STUDIO_EASE.editorialOut,
      onUpdate: (latest) => {
        setDisplay(formatVal(latest));
      },
    });

    return () => controls.stop();
  }, [isInView, numericTarget, reducedMotion, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
};
