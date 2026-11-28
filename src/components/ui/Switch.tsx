import React, { useId } from 'react';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  darkTheme?: boolean;
  className?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  darkTheme = false,
  className = '',
}) => {
  const labelId = useId();

  return (
    <div
      className={`flex items-center justify-between gap-4 ${
        disabled ? 'opacity-50' : ''
      } ${className}`}
    >
      <div className="min-w-0">
        <span
          id={labelId}
          className={`block text-xs sm:text-sm font-semibold ${
            darkTheme ? 'text-[#F6F7F3]' : 'text-[#141519]'
          }`}
        >
          {label}
        </span>
        {description && (
          <span
            className={`block text-xs mt-0.5 leading-snug ${
              darkTheme ? 'text-[#A9AEA4]' : 'text-zinc-500'
            }`}
          >
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 ${
          darkTheme
            ? checked
              ? 'bg-[#C5FF3D] focus-visible:ring-[#C5FF3D]'
              : 'bg-white/15 focus-visible:ring-[#C5FF3D]'
            : checked
            ? 'bg-[#141519] focus-visible:ring-[#141519]'
            : 'bg-zinc-200 focus-visible:ring-[#141519]'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          } ${darkTheme ? (checked ? 'bg-[#090A08]' : 'bg-[#F6F7F3]') : 'bg-white'}`}
        />
      </button>
    </div>
  );
};
