import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'featured' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  rounded?: 'xl' | '2xl' | '3xl';
  darkTheme?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  padding = 'md',
  rounded = '2xl',
  darkTheme = true,
  className = '',
  ...props
}) => {
  const roundedStyles = {
    xl: 'rounded-xl',
    '2xl': 'rounded-2xl',
    '3xl': 'rounded-3xl',
  };

  const paddingStyles = {
    none: 'p-0',
    sm: 'p-4 sm:p-5',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  const darkVariantStyles = {
    default: 'bg-[#151813] border border-white/10 text-[#F6F7F3]',
    elevated: 'bg-[#20231E] border border-white/12 text-[#F6F7F3] shadow-xl shadow-black/40',
    featured: 'bg-[#151813] border border-[#C5FF3D]/60 text-[#F6F7F3] relative shadow-lg',
    interactive:
      'bg-[#151813] border border-white/10 text-[#F6F7F3] transition-colors duration-200 hover:border-[#C5FF3D]/40 hover:bg-[#1B1F19]',
  };

  const lightVariantStyles = {
    default: 'bg-white border border-zinc-200 text-[#141519]',
    elevated: 'bg-white border border-zinc-200 text-[#141519] shadow-sm',
    featured: 'bg-white border-2 border-[#141519] text-[#141519] relative',
    interactive:
      'bg-white border border-zinc-200 text-[#141519] transition-colors duration-200 hover:border-zinc-300 hover:bg-zinc-50/70',
  };

  const variantStyles = darkTheme ? darkVariantStyles[variant] : lightVariantStyles[variant];

  return (
    <div
      className={`${roundedStyles[rounded]} ${paddingStyles[padding]} ${variantStyles} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
