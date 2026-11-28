import React, { useState } from 'react';
import { useMotionSystem } from './MotionProvider';

export interface AnimatedMarqueeProps {
  items: string[];
  speed?: number;
  className?: string;
}

export const AnimatedMarquee: React.FC<AnimatedMarqueeProps> = ({
  items,
  speed = 26,
  className = '',
}) => {
  const { marqueeEnabled } = useMotionSystem();
  const [paused, setPaused] = useState(false);

  const repeated = [...items, ...items, ...items];

  return (
    <div className="w-full overflow-hidden py-1.5 sm:py-3">
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className={`w-full bg-[#C5FF3D] py-2.5 sm:py-4 overflow-hidden border-y border-black/15 select-none -rotate-1 ${className}`}
      >
        <div
          style={{
            animationPlayState: !marqueeEnabled || paused ? 'paused' : 'running',
            animationDuration: `${speed}s`,
          }}
          className={`flex whitespace-nowrap ${marqueeEnabled ? 'animate-marquee' : 'justify-center flex-wrap gap-y-2'}`}
        >
          {repeated.map((item, idx) => (
            <div key={`${item}-${idx}`} className="flex items-center gap-4 sm:gap-8 mx-2.5 sm:mx-4">
              <span className="text-xs sm:text-base font-semibold font-display text-[#090A08] tracking-[0.05em] [word-spacing:0.16em] sm:[word-spacing:0.24em] uppercase">
                {item}
              </span>
              <span className="text-[#090A08] text-xs sm:text-sm" aria-hidden="true">
                ✱
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
