import React, { useId } from 'react';
import { AlertCircle } from 'lucide-react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: string;
  error?: string;
  darkTheme?: boolean;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  label,
  description,
  error,
  darkTheme = true,
  className = '',
  id,
  ...props
}) => {
  const generatedId = useId();
  const checkboxId = id || generatedId;
  const errorId = `${checkboxId}-error`;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={checkboxId}
        className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
          darkTheme
            ? 'bg-white/[0.03] border-white/10 hover:border-white/18'
            : 'bg-zinc-50 border-zinc-200 hover:border-zinc-300'
        } ${props.disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <input
          id={checkboxId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`mt-0.5 w-4 h-4 rounded cursor-pointer shrink-0 ${
            darkTheme ? 'accent-[#C5FF3D]' : 'accent-[#141519]'
          }`}
          {...props}
        />
        <span className="min-w-0 space-y-0.5">
          <span
            className={`block text-xs leading-relaxed ${
              darkTheme ? 'text-[#D4D7D0]' : 'text-[#141519] font-medium'
            }`}
          >
            {label}
          </span>
          {description && (
            <span
              className={`block text-xs leading-relaxed ${
                darkTheme ? 'text-[#A9AEA4]' : 'text-zinc-500'
              }`}
            >
              {description}
            </span>
          )}
        </span>
      </label>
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
    </div>
  );
};
