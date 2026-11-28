import React from 'react';
import { ArrowLeft, Compass, Camera, Mail, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/Button';

export interface NotFoundPageProps {
  requestedPath?: string;
  onNavigate: (path: string) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  requestedPath,
  onNavigate,
}) => {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="min-h-[72vh] bg-[#090A08] text-[#F6F7F3] flex items-center py-16 sm:py-24 border-b border-white/5"
    >
      <div className="studio-container">
        <div className="max-w-2xl mx-auto rounded-3xl bg-[#151813] border border-white/10 p-6 sm:p-10 md:p-12 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-xs font-semibold text-[#C5FF3D] tabular-nums">
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Error 404 · Page Not Found</span>
          </div>

          <div className="space-y-3">
            <h1 id="not-found-heading" className="type-h1 text-[#F6F7F3] text-balance">
              This frame is outside the <span className="text-[#C5FF3D]">gallery.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#A9AEA4] leading-relaxed max-w-lg mx-auto">
              The page you requested could not be found or may have moved.
              {requestedPath && (
                <span className="block mt-1.5 text-xs font-mono text-[#A9AEA4]/80 break-all">
                  {requestedPath}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              icon={<ArrowLeft className="w-4 h-4" aria-hidden="true" />}
              onClick={() => onNavigate('/')}
            >
              Return to Homepage
            </Button>
            <Button
              variant="outline"
              size="lg"
              icon={<Camera className="w-4 h-4 text-[#C5FF3D]" aria-hidden="true" />}
              onClick={() => onNavigate('/portfolio')}
            >
              Explore Portfolio
            </Button>
          </div>

          <div className="pt-5 border-t border-white/8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-[#A9AEA4]">
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="min-h-[44px] inline-flex items-center gap-1.5 hover:text-[#C5FF3D] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Services</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/packages')}
              className="min-h-[44px] inline-flex items-center gap-1.5 hover:text-[#C5FF3D] transition-colors cursor-pointer"
            >
              <span>Packages & Pricing</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="min-h-[44px] inline-flex items-center gap-1.5 hover:text-[#C5FF3D] transition-colors cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Contact Studio</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
