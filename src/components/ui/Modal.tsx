import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '4xl' | 'full';
  darkTheme?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  eyebrow,
  children,
  maxWidth = 'lg',
  darkTheme = true,
}) => {
  const titleId = useId();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthClasses = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '4xl': 'max-w-5xl',
    full: 'max-w-[95vw]',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className={`w-full ${widthClasses[maxWidth]} max-h-[90dvh] flex flex-col rounded-t-[26px] sm:rounded-3xl overflow-hidden shadow-2xl transition-all border ${
          darkTheme
            ? 'bg-[#151813] border-white/10 text-[#F6F7F3]'
            : 'bg-white border-zinc-200 text-[#141519]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b shrink-0 ${
            darkTheme ? 'border-white/8' : 'border-zinc-200'
          }`}
        >
          <div className="min-w-0">
            {eyebrow && (
              <span
                className={`block text-[11px] font-semibold uppercase tracking-[0.08em] mb-0.5 ${
                  darkTheme ? 'text-[#C5FF3D]' : 'text-zinc-500'
                }`}
              >
                {eyebrow}
              </span>
            )}
            {title && (
              <h3
                id={titleId}
                className="font-display text-lg sm:text-xl font-semibold pr-2 truncate"
              >
                {title}
              </h3>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className={`w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              darkTheme
                ? 'text-[#A9AEA4] hover:text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#C5FF3D]'
                : 'text-zinc-500 hover:text-[#141519] hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-[#141519]'
            }`}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 overflow-y-auto overscroll-contain flex-1">
          {children}
        </div>
      </div>
    </div>
  );
};
