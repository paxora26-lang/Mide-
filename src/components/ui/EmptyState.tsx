import React from 'react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  darkTheme?: boolean;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  darkTheme = true,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`rounded-2xl sm:rounded-3xl border text-center flex flex-col items-center justify-center ${
        compact ? 'px-5 py-8 sm:py-10 space-y-3' : 'px-5 py-10 sm:py-16 space-y-4'
      } ${
        darkTheme
          ? 'bg-[#121510] border-white/8 text-[#F6F7F3]'
          : 'bg-[#F8FAFC] border-dashed border-zinc-200 text-[#141519]'
      } ${className}`}
    >
      {icon && (
        <div
          aria-hidden="true"
          className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
            darkTheme
              ? 'bg-white/[0.05] border border-white/10 text-[#C5FF3D]'
              : 'bg-white border border-zinc-200 text-[#141519] shadow-2xs'
          }`}
        >
          {icon}
        </div>
      )}

      <div className="space-y-1.5 max-w-md mx-auto">
        <h3
          className={`font-display font-semibold ${
            compact ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
          } ${darkTheme ? 'text-[#F6F7F3]' : 'text-[#141519]'}`}
        >
          {title}
        </h3>
        <p
          className={`leading-relaxed ${compact ? 'text-xs' : 'text-sm'} ${
            darkTheme ? 'text-[#A9AEA4]' : 'text-zinc-500'
          }`}
        >
          {description}
        </p>
      </div>

      {(actionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          {actionLabel && onAction && (
            <Button
              variant={darkTheme ? 'outline' : 'admin-primary'}
              size={compact ? 'sm' : 'md'}
              onClick={onAction}
              className="rounded-xl px-5"
            >
              {actionLabel}
            </Button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <Button
              variant={darkTheme ? 'ghost' : 'admin-secondary'}
              size={compact ? 'sm' : 'md'}
              onClick={onSecondaryAction}
              className="rounded-xl px-5"
            >
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
