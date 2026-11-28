import React from 'react';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'info';
  icon?: React.ReactNode;
  darkTheme?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  icon,
  darkTheme = true,
  className = '',
}) => {
  const darkStyles: Record<NonNullable<BadgeProps['variant']>, string> = {
    neutral: 'bg-white/[0.06] text-[#D4D7D0] border border-white/10',
    accent: 'bg-[#C5FF3D] text-[#090A08] font-bold border border-[#C5FF3D]',
    success: 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30',
    warning: 'bg-amber-500/15 text-amber-300 border border-amber-400/30',
    error: 'bg-rose-500/15 text-rose-300 border border-rose-400/30',
    info: 'bg-sky-500/15 text-sky-300 border border-sky-400/30',
  };

  const lightStyles: Record<NonNullable<BadgeProps['variant']>, string> = {
    neutral: 'bg-zinc-100 text-zinc-700 border border-zinc-200',
    accent: 'bg-[#141519] text-[#C5FF3D] border border-[#141519]',
    success: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border border-amber-200',
    error: 'bg-rose-50 text-rose-800 border border-rose-200',
    info: 'bg-sky-50 text-sky-800 border border-sky-200',
  };

  const palette = darkTheme ? darkStyles[variant] : lightStyles[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide leading-snug select-none whitespace-nowrap ${palette} ${className}`}
    >
      {icon && <span className="shrink-0 flex items-center" aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </span>
  );
};

export interface FilterTabProps {
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}

export const FilterTab: React.FC<FilterTabProps> = ({ label, count, active, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 text-xs font-semibold rounded-full transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5FF3D] ${
        active
          ? 'bg-[#C5FF3D] text-[#090A08] font-bold shadow-sm'
          : 'bg-[#151813]/75 text-[#A9AEA4] hover:text-[#F6F7F3] hover:bg-[#1E221B]'
      }`}
    >
      <span>{label}</span>
      {count !== undefined && (
        <span
          className={`text-xs tabular-nums ${
            active ? 'text-[#090A08]/80 font-bold' : 'text-[#A9AEA4]/75'
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
};

export interface HighlightTagProps {
  children: React.ReactNode;
  variant?: 'lime' | 'dark' | 'outline';
  className?: string;
}

export const HighlightTag: React.FC<HighlightTagProps> = ({
  children,
  variant = 'lime',
  className = '',
}) => {
  const styles = {
    lime: 'bg-[#C5FF3D] text-[#090A08] font-bold px-2.5 py-0.5 rounded-full',
    dark: 'bg-[#151813] text-[#F6F7F3] border border-white/10 font-medium px-2.5 py-0.5 rounded-full',
    outline: 'text-[#C5FF3D] font-semibold tracking-[0.08em]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] tracking-wide uppercase select-none ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export interface MetadataRowProps {
  items: (string | number)[];
  className?: string;
}

export const MetadataRow: React.FC<MetadataRowProps> = ({ items, className = '' }) => {
  return (
    <div className={`flex items-center gap-2 text-xs text-[#A9AEA4] font-medium ${className}`}>
      {items.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span className="text-white/25 select-none">·</span>}
          <span>{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
};
