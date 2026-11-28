import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export interface AlertProps {
  variant?: 'success' | 'warning' | 'error' | 'info';
  title?: string;
  children: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  darkTheme?: boolean;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  actionLabel,
  onAction,
  onDismiss,
  darkTheme = true,
  className = '',
}) => {
  const icons = {
    success: <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
    warning: <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />,
    error: <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />,
    info: <Info className="w-4 h-4 shrink-0" aria-hidden="true" />,
  };

  const darkStyles = {
    success: 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200',
    warning: 'bg-amber-500/12 border-amber-400/35 text-amber-200',
    error: 'bg-rose-500/12 border-rose-400/35 text-rose-200',
    info: 'bg-sky-500/12 border-sky-400/30 text-sky-200',
  };

  const lightStyles = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-rose-50 border-rose-200 text-rose-900',
    info: 'bg-sky-50 border-sky-200 text-sky-900',
  };

  const iconColorDark = {
    success: 'text-emerald-400',
    warning: 'text-amber-400',
    error: 'text-rose-400',
    info: 'text-sky-400',
  };

  const iconColorLight = {
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    error: 'text-rose-700',
    info: 'text-sky-700',
  };

  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={role}
      aria-live={role === 'alert' ? 'assertive' : 'polite'}
      className={`rounded-2xl border px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm ${
        darkTheme ? darkStyles[variant] : lightStyles[variant]
      } ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span className={`mt-0.5 ${darkTheme ? iconColorDark[variant] : iconColorLight[variant]}`}>
          {icons[variant]}
        </span>
        <div className="min-w-0 space-y-0.5">
          {title && <p className="font-semibold leading-snug">{title}</p>}
          <div className="leading-relaxed opacity-95">{children}</div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              darkTheme
                ? 'bg-white/10 hover:bg-white/20 text-white'
                : 'bg-white hover:bg-zinc-50 text-[#141519] border border-zinc-200'
            }`}
          >
            {actionLabel}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              darkTheme ? 'hover:bg-white/10 text-current' : 'hover:bg-black/5 text-current'
            }`}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
