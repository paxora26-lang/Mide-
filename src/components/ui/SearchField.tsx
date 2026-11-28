import React from 'react';
import { Search, X } from 'lucide-react';

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  darkTheme?: boolean;
  className?: string;
}

export const SearchField: React.FC<SearchFieldProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  darkTheme = false,
  className = '',
}) => {
  return (
    <div className={`relative w-full ${className}`}>
      <Search
        aria-hidden="true"
        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
          darkTheme ? 'text-[#A9AEA4]' : 'text-zinc-400'
        }`}
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full h-11 pl-10 ${value ? 'pr-10' : 'pr-4'} text-base sm:text-sm rounded-xl transition-all duration-200 outline-none ${
          darkTheme
            ? 'bg-[#090A08] border border-white/12 text-[#F6F7F3] placeholder-[#A9AEA4]/65 focus:border-[#C5FF3D] focus:ring-1 focus:ring-[#C5FF3D]'
            : 'bg-white border border-zinc-200 text-[#141519] placeholder-zinc-400 focus:border-[#141519] focus:ring-1 focus:ring-[#141519]'
        }`}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className={`w-8 h-8 rounded-full absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center transition-colors cursor-pointer ${
            darkTheme
              ? 'text-[#A9AEA4] hover:text-white hover:bg-white/10'
              : 'text-zinc-500 hover:text-[#141519] hover:bg-zinc-100'
          }`}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
