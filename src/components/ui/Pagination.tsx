import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onPageChange: (nextPage: number) => void;
  darkTheme?: boolean;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
  darkTheme = false,
  className = '',
}) => {
  if (totalItems === 0 || totalPages <= 1) return null;

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-wrap items-center justify-between gap-3 pt-3 border-t ${
        darkTheme ? 'border-white/10 text-[#A9AEA4]' : 'border-zinc-200 text-zinc-600'
      } ${className}`}
    >
      <p className="text-xs font-medium tabular-nums">
        Showing <span className={darkTheme ? 'text-[#F6F7F3] font-semibold' : 'text-[#141519] font-semibold'}>{startIndex + 1}–{endIndex}</span> of{' '}
        <span className={darkTheme ? 'text-[#F6F7F3] font-semibold' : 'text-[#141519] font-semibold'}>{totalItems}</span>
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          aria-label="Previous page"
          className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            darkTheme
              ? 'bg-[#151813] border border-white/10 text-[#F6F7F3] hover:border-white/25'
              : 'bg-white border border-zinc-200 text-[#141519] hover:bg-zinc-50'
          }`}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Prev</span>
        </button>

        <span
          className={`text-xs font-semibold tabular-nums px-2 ${
            darkTheme ? 'text-[#F6F7F3]' : 'text-[#141519]'
          }`}
        >
          {page} / {totalPages}
        </span>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          aria-label="Next page"
          className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            darkTheme
              ? 'bg-[#151813] border border-white/10 text-[#F6F7F3] hover:border-white/25'
              : 'bg-white border border-zinc-200 text-[#141519] hover:bg-zinc-50'
          }`}
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};
