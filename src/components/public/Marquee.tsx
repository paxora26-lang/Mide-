import React from 'react';
import { AnimatedMarquee } from '../motion/AnimatedMarquee';

export interface MarqueeProps {
  items?: string[];
}

export const Marquee: React.FC<MarqueeProps> = ({ items }) => {
  const defaultItems = [
    'Commercial Photography',
    'Luxury Still Life',
    'Fashion Editorials',
    'Packaging & Beverage',
    'Art Direction',
    'Executive Portraits',
    'Culinary Photography',
    'Fine Post-Production',
  ];

  const displayItems = items && items.length > 0 ? items : defaultItems;

  return <AnimatedMarquee items={displayItems} speed={26} />;
};
