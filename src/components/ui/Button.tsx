import React from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | 'primary'
    | 'secondary'
    | 'outline'
    | 'ghost'
    | 'danger'
    | 'admin-primary'
    | 'admin-secondary'
    | 'admin-ghost'
    | 'admin-danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  hasArrow?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  hasArrow = false,
  loading = false,
  fullWidth = false,
  icon,
  className = '',
  disabled,
  type = 'button',
  ...props
}) => {
  const isLightVariant = variant.startsWith('admin-');

  const baseStyles = `group inline-flex items-center justify-center transition-all duration-200 select-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-normal sm:whitespace-nowrap text-center leading-tight shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
    isLightVariant
      ? 'focus-visible:ring-[#141519] focus-visible:ring-offset-2 focus-visible:ring-offset-white'
      : 'focus-visible:ring-[#C5FF3D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090A08]'
  }`;

  const sizeStyles = {
    sm: 'min-h-[44px] sm:min-h-0 sm:h-10 text-xs px-4 py-2 sm:py-0 rounded-full gap-2 font-bold',
    md: 'min-h-[44px] text-sm px-5 py-2.5 sm:py-0 rounded-full gap-2.5 font-bold',
    lg: 'min-h-[48px] text-sm sm:text-base px-6 py-2.5 sm:py-0 rounded-full gap-2.5 font-bold',
    icon: 'p-2.5 rounded-full w-11 h-11 sm:w-10 sm:h-10',
  };

  const variantStyles = {
    primary:
      'bg-[#C5FF3D] text-[#090A08] hover:bg-[#B4F028] active:scale-[0.98] shadow-sm',
    secondary:
      'bg-[#151813] text-[#F6F7F3] hover:bg-[#20231E] border border-white/10 active:scale-[0.98]',
    outline:
      'bg-transparent text-[#F6F7F3] border border-white/15 hover:border-[#C5FF3D]/55 hover:bg-[#151813] active:scale-[0.98]',
    ghost: 'bg-transparent text-[#A9AEA4] hover:text-[#F6F7F3] hover:bg-white/5',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98]',
    'admin-primary':
      'bg-[#141519] text-white hover:bg-zinc-800 rounded-xl active:scale-[0.98] shadow-2xs',
    'admin-secondary':
      'bg-white text-[#141519] border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 rounded-xl active:scale-[0.98]',
    'admin-ghost':
      'bg-transparent text-zinc-600 hover:text-[#141519] hover:bg-zinc-100 rounded-xl',
    'admin-danger':
      'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-xl active:scale-[0.98]',
  };

  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        icon && (
          <span className="shrink-0 flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity">
            {icon}
          </span>
        )
      )}
      {children !== undefined && <span>{children}</span>}
      {hasArrow && !loading && (
        <ArrowUpRight
          aria-hidden="true"
          className="w-4 h-4 shrink-0 stroke-[2.25] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        />
      )}
    </button>
  );
};
