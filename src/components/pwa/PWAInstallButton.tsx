import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-[#20231E] text-[#F6F7F3] hover:border-[#C5FF3D]/50 hover:text-[#C5FF3D] transition-all cursor-pointer touch-manipulation ${
          compact ? 'h-10 px-3.5 text-xs font-bold' : 'h-11 px-4 text-xs font-bold'
        } ${className}`}
        aria-label="Install studio app on your device"
      >
        {isIOS ? (
          <Smartphone className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 text-[#C5FF3D] shrink-0" />
        )}
        <span>{compact ? 'Install App' : 'Install Studio App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to install on your home screen"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-4 safe-bottom"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#151813] border border-white/12 p-6 shadow-2xl space-y-4 text-[#F6F7F3]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#20231E] border border-[#C5FF3D]/30 flex items-center justify-center text-[#C5FF3D] font-extrabold text-xs font-display">
                  DA
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#F6F7F3]">
                    Add to Home Screen
                  </h3>
                  <p className="text-[11px] text-[#A0A49B]">
                    Instant full-screen access on iOS & Android
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close installation guide"
                className="w-9 h-9 rounded-full bg-[#20231E] text-[#A0A49B] hover:text-[#F6F7F3] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 pt-1 text-xs text-[#A0A49B]">
              <div className="flex items-start gap-3 p-3 rounded-2xl bg-[#090A08] border border-white/8">
                <Share className="w-4 h-4 text-[#C5FF3D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#F6F7F3]">1. On iPhone / iPad (Safari)</p>
                  <p className="mt-0.5 leading-relaxed">
                    Tap the <strong>Share</strong> button in Safari&apos;s bottom bar and select{' '}
                    <strong>Add to Home Screen</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-2xl bg-[#090A08] border border-white/8">
                <PlusSquare className="w-4 h-4 text-[#C5FF3D] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#F6F7F3]">2. On Android (Chrome)</p>
                  <p className="mt-0.5 leading-relaxed">
                    Tap the browser menu <strong>⋮</strong> and choose{' '}
                    <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full h-11 rounded-full bg-[#C5FF3D] text-[#090A08] font-bold text-xs cursor-pointer hover:bg-[#B3F028] transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
