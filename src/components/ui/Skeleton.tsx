import React from 'react';

export interface SkeletonProps {
  className?: string;
  darkTheme?: boolean;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = '', darkTheme = true }) => {
  return (
    <div
      aria-hidden="true"
      className={`animate-skeleton rounded-xl ${
        darkTheme ? 'bg-white/[0.07]' : 'bg-zinc-200/80'
      } ${className}`}
    />
  );
};

export const CardSkeleton: React.FC<{ darkTheme?: boolean }> = ({ darkTheme = true }) => (
  <div
    aria-hidden="true"
    className={`rounded-2xl p-4 sm:p-5 border space-y-3 ${
      darkTheme ? 'bg-[#151813] border-white/8' : 'bg-white border-zinc-200'
    }`}
  >
    <Skeleton darkTheme={darkTheme} className="w-full aspect-[4/3] rounded-xl" />
    <Skeleton darkTheme={darkTheme} className="h-4 w-2/3" />
    <Skeleton darkTheme={darkTheme} className="h-3 w-1/3" />
  </div>
);

export const GallerySkeleton: React.FC<{ count?: number; darkTheme?: boolean }> = ({
  count = 3,
  darkTheme = true,
}) => (
  <div
    role="status"
    aria-label="Loading gallery"
    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"
  >
    {Array.from({ length: count }).map((_, idx) => (
      <CardSkeleton key={idx} darkTheme={darkTheme} />
    ))}
  </div>
);

export const PageLoadingSkeleton: React.FC<{ darkTheme?: boolean }> = ({ darkTheme = true }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading content"
    className="studio-container py-12 sm:py-20 space-y-8"
  >
    <div className="space-y-3 max-w-xl">
      <Skeleton darkTheme={darkTheme} className="h-3 w-28" />
      <Skeleton darkTheme={darkTheme} className="h-9 w-3/4" />
      <Skeleton darkTheme={darkTheme} className="h-4 w-full" />
    </div>
    <GallerySkeleton count={3} darkTheme={darkTheme} />
  </div>
);
