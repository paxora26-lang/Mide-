import React, { useId } from 'react';
import { ChevronDown, AlertCircle } from 'lucide-react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  darkTheme?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, helperText, darkTheme = true, className = '', id, children, ...props }, ref) => {
    const generatedId = useId();
    const selectId =
      id || (label ? `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${generatedId}` : generatedId);
    const errorId = `${selectId}-error`;
    const helperId = `${selectId}-helper`;
    const describedBy = error ? errorId : helperText ? helperId : undefined;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className={`block text-xs font-semibold tracking-wide ${
              darkTheme ? 'text-[#F6F7F3]' : 'text-[#141519]'
            }`}
          >
            {label}
            {props.required && (
              <span
                aria-hidden="true"
                className={darkTheme ? 'text-[#C5FF3D] ml-1' : 'text-rose-600 ml-1'}
              >
                *
              </span>
            )}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`w-full h-11 pl-4 pr-10 text-base sm:text-sm rounded-xl border transition-all duration-200 outline-none appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              darkTheme
                ? 'bg-[#090A08] text-[#F6F7F3]'
                : 'bg-white text-[#141519] shadow-2xs'
            } ${
              error
                ? darkTheme
                  ? 'border-rose-400/90 focus:border-rose-400 focus:ring-1 focus:ring-rose-400'
                  : 'border-rose-500 focus:border-rose-600 focus:ring-1 focus:ring-rose-500'
                : darkTheme
                ? 'border-white/12 hover:border-white/22 focus:border-[#C5FF3D] focus:ring-1 focus:ring-[#C5FF3D]'
                : 'border-zinc-200 hover:border-zinc-300 focus:border-[#141519] focus:ring-1 focus:ring-[#141519]'
            } ${className}`}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            aria-hidden="true"
            className={`w-4 h-4 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${
              darkTheme ? 'text-[#A9AEA4]' : 'text-zinc-500'
            }`}
          />
        </div>
        {error && (
          <p
            id={errorId}
            role="alert"
            className={`flex items-start gap-1.5 text-xs font-medium ${
              darkTheme ? 'text-rose-300' : 'text-rose-700'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {helperText && !error && (
          <p
            id={helperId}
            className={`text-xs ${darkTheme ? 'text-[#A9AEA4]' : 'text-zinc-500'}`}
          >
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
