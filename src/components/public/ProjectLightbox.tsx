import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Camera,
  Calendar,
  User,
  Check,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '../ui/Button';
import { PortfolioItem } from '../../types/database';
import { transitions } from '../../lib/motion/transitions';

export interface ProjectLightboxProps {
  project: PortfolioItem | null;
  allProjects?: PortfolioItem[];
  onSelectProject?: (project: PortfolioItem) => void;
  onClose: () => void;
  onOpenBookingModal: (projectName?: string) => void;
}

export const ProjectLightbox: React.FC<ProjectLightboxProps> = ({
  project,
  allProjects = [],
  onSelectProject,
  onClose,
  onOpenBookingModal,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isFullscreenPhoto, setIsFullscreenPhoto] = useState(false);
  const [showContactSheet, setShowContactSheet] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const pinchDistanceRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  const images = useMemo(() => {
    if (!project) return [];
    const list = [project.cover_image, ...(project.gallery_images || [])].filter(Boolean);
    return Array.from(new Set(list));
  }, [project]);

  const currentProjectIdx = useMemo(() => {
    if (!project || allProjects.length === 0) return -1;
    return allProjects.findIndex((p) => p.id === project.id);
  }, [project, allProjects]);

  const prevProject =
    currentProjectIdx >= 0 && allProjects.length > 1
      ? allProjects[(currentProjectIdx - 1 + allProjects.length) % allProjects.length]
      : null;

  const nextProject =
    currentProjectIdx >= 0 && allProjects.length > 1
      ? allProjects[(currentProjectIdx + 1) % allProjects.length]
      : null;

  useEffect(() => {
    setActiveIndex(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIsFullscreenPhoto(false);
    setShowContactSheet(false);
  }, [project?.id]);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    if (activeThumbRef.current && typeof activeThumbRef.current.scrollIntoView === 'function') {
      activeThumbRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!project) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isFullscreenPhoto) setIsFullscreenPhoto(false);
        else onClose();
      }
      if (e.key === 'ArrowRight' && images.length > 1) {
        setActiveIndex((prev) => (prev + 1) % images.length);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, images.length, isFullscreenPhoto, onClose]);

  const handlePrevImage = () => {
    if (images.length > 1) {
      setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
    }
  };

  const handleNextImage = () => {
    if (images.length > 1) {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }
  };

  const handleToggleZoom = () => {
    setZoom((prev) => {
      if (prev >= 2.2) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return Number((prev + 0.6).toFixed(1));
    });
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistanceRef.current = Math.hypot(dx, dy);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        setZoom((z) => {
          const next = z > 1 ? 1 : 2;
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        time: now,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchDistanceRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scaleDelta = dist / pinchDistanceRef.current;
      setZoom((prev) => Math.min(3, Math.max(1, Number((prev * scaleDelta).toFixed(2)))));
      pinchDistanceRef.current = dist;
    } else if (e.touches.length === 1 && zoom > 1 && touchStartRef.current) {
      const dx = e.touches[0].clientX - touchStartRef.current.x;
      const dy = e.touches[0].clientY - touchStartRef.current.y;
      setPan((prev) => ({
        x: Math.max(-160, Math.min(160, prev.x + dx * 0.25)),
        y: Math.max(-120, Math.min(120, prev.y + dy * 0.25)),
      }));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    pinchDistanceRef.current = null;
    if (!touchStartRef.current || zoom > 1) {
      touchStartRef.current = null;
      return;
    }
    const endTouch = e.changedTouches[0];
    if (!endTouch) return;
    const dx = endTouch.clientX - touchStartRef.current.x;
    const dy = endTouch.clientY - touchStartRef.current.y;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) handleNextImage();
      else handlePrevImage();
    }
    touchStartRef.current = null;
  };

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Project gallery for ${project.title}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transitions.fast}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/90 backdrop-blur-lg"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={transitions.springSnappy}
            className={`w-full ${
              isFullscreenPhoto
                ? 'max-w-none h-dvh rounded-none'
                : 'max-w-4xl max-h-[94dvh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl'
            } bg-[#151813] border border-white/10 overflow-hidden shadow-2xl flex flex-col text-[#F6F7F3] safe-bottom`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Header Bar */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-white/8 bg-[#090A08] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-[#C5FF3D] shrink-0">
                  {project.category}
                </span>
                <span className="text-white/25">·</span>
                <span className="text-xs text-[#A9AEA4] truncate">
                  {project.client} · {project.year}
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {images.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowContactSheet((prev) => !prev)}
                    aria-label={showContactSheet ? 'Return to single photo view' : `View all ${images.length} photos in grid`}
                    title={showContactSheet ? 'Single photo view' : `All ${images.length} photos`}
                    className={`h-11 sm:h-10 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      showContactSheet
                        ? 'bg-[#C5FF3D] text-[#090A08]'
                        : 'text-[#A0A49B] hover:text-[#F6F7F3] hover:bg-white/10'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                    <span className="hidden sm:inline tabular-nums">All ({images.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleZoom}
                  aria-label={zoom > 1 ? 'Zoom out' : 'Zoom in'}
                  title={zoom > 1 ? 'Zoom out' : 'Zoom in'}
                  className="w-11 h-11 sm:w-10 sm:h-10 rounded-full text-[#A0A49B] hover:text-[#F6F7F3] hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {zoom > 1 ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreenPhoto((prev) => !prev)}
                  aria-label={
                    isFullscreenPhoto ? 'Exit fullscreen' : 'Expand photograph fullscreen'
                  }
                  title={isFullscreenPhoto ? 'Exit fullscreen' : 'Fullscreen'}
                  className="w-11 h-11 sm:w-10 sm:h-10 rounded-full text-[#A0A49B] hover:text-[#F6F7F3] hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isFullscreenPhoto ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close gallery"
                  className="w-11 h-11 sm:w-10 sm:h-10 rounded-full bg-[#20231E] text-[#F6F7F3] hover:bg-[#C5FF3D] hover:text-[#090A08] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-3.5 sm:p-8 overflow-y-auto overscroll-contain space-y-5 sm:space-y-8 flex-1">
              {/* Hero Media Container */}
              <div className="space-y-3">
                <div
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  className={`relative rounded-2xl overflow-hidden bg-[#090A08] border border-white/10 select-none ${
                    isFullscreenPhoto ? 'h-[72dvh]' : 'aspect-[4/3] sm:aspect-[16/9]'
                  }`}
                >
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={images[activeIndex] || project.cover_image}
                      src={images[activeIndex] || project.cover_image}
                      alt={`${project.title} — Photograph ${activeIndex + 1} of ${images.length}`}
                      initial={{ opacity: 0 }}
                      animate={{
                        opacity: 1,
                        scale: zoom,
                        x: pan.x,
                        y: pan.y,
                      }}
                      exit={{ opacity: 0 }}
                      transition={transitions.fast}
                      className={`w-full h-full ${
                        isFullscreenPhoto ? 'object-contain' : 'object-cover'
                      } transition-transform duration-150`}
                      draggable={false}
                    />
                  </AnimatePresence>

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={handlePrevImage}
                        className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/75 hover:bg-[#C5FF3D] hover:text-black text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer shadow-lg"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={handleNextImage}
                        className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/75 hover:bg-[#C5FF3D] hover:text-black text-white border border-white/15 flex items-center justify-center transition-colors cursor-pointer shadow-lg"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {/* Top-Right Counter & Zoom Pill */}
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    {zoom > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setZoom(1);
                          setPan({ x: 0, y: 0 });
                        }}
                        className="min-h-[40px] sm:min-h-0 px-3 py-1 rounded-full bg-[#C5FF3D] text-[#090A08] text-xs font-semibold cursor-pointer inline-flex items-center"
                      >
                        {zoom}x · Reset
                      </button>
                    )}
                    <div className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md text-xs text-[#F6F7F3] border border-white/10 tabular-nums">
                      {activeIndex + 1} / {images.length}
                    </div>
                  </div>

                  {project.metrics_badge && !isFullscreenPhoto && (
                    <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 px-3 py-1.5 sm:p-3 rounded-xl bg-[#C5FF3D] text-[#090A08] font-extrabold text-[11px] sm:text-xs shadow-lg">
                      {project.metrics_badge}
                    </div>
                  )}
                </div>

                {/* Caption & Mobile Gesture Hint */}
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-[#A0A49B] px-1">
                  <span className="truncate max-w-full">
                    {project.title} · Frame {activeIndex + 1} ({project.client})
                  </span>
                  <span className="sm:hidden font-medium text-[11px] text-[#C5FF3D] shrink-0">
                    Swipe or double-tap to zoom
                  </span>
                </div>

                {/* Contact Sheet Grid View for Browsing 50+ Photographs */}
                {showContactSheet && images.length > 1 ? (
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between text-xs text-[#A9AEA4]">
                      <span>Select any photograph ({images.length} total)</span>
                      <button
                        type="button"
                        onClick={() => setShowContactSheet(false)}
                        className="text-[#C5FF3D] font-semibold hover:underline cursor-pointer"
                      >
                        Close grid
                      </button>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[46dvh] overflow-y-auto pr-1">
                      {images.map((imgUrl, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setActiveIndex(idx);
                            setShowContactSheet(false);
                          }}
                          aria-label={`Open photograph ${idx + 1}`}
                          className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                            activeIndex === idx
                              ? 'border-[#C5FF3D]'
                              : 'border-transparent opacity-80 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={imgUrl}
                            alt={`Photograph ${idx + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-semibold text-white tabular-nums">
                            {idx + 1}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  images.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                      {images.map((imgUrl, idx) => (
                        <button
                          key={idx}
                          ref={activeIndex === idx ? activeThumbRef : null}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          aria-label={`View thumbnail ${idx + 1}`}
                          className={`relative w-16 h-12 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                            activeIndex === idx
                              ? 'border-[#C5FF3D] scale-105'
                              : 'border-transparent opacity-60 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={imgUrl}
                            alt={`Thumbnail ${idx + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )
                )}
              </div>

              {!isFullscreenPhoto && (
                <>
                  {/* Project Title and Overview */}
                  <div className="space-y-3 sm:space-y-4">
                    <h2 className="text-xl sm:text-3xl font-semibold font-display text-[#F6F7F3]">
                      {project.title}
                    </h2>
                    <p className="text-sm sm:text-base text-[#A9AEA4] leading-relaxed max-w-3xl">
                      {project.description}
                    </p>
                  </div>

                  {/* Technical Specs & Credits — Hairline Architectural Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 border-y border-white/10 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
                    <div className="py-3.5 sm:pr-4 space-y-1">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#A9AEA4]">
                        <User className="w-3.5 h-3.5 text-[#C5FF3D]" />
                        <span>Client</span>
                      </div>
                      <p className="text-xs font-semibold text-[#F6F7F3]">{project.client}</p>
                    </div>

                    <div className="py-3.5 sm:px-4 space-y-1">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#A9AEA4]">
                        <Calendar className="w-3.5 h-3.5 text-[#C5FF3D]" />
                        <span>Production Year</span>
                      </div>
                      <p className="text-xs font-semibold text-[#F6F7F3] tabular-nums">{project.year}</p>
                    </div>

                    <div className="py-3.5 sm:pl-4 space-y-1">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#A9AEA4]">
                        <Camera className="w-3.5 h-3.5 text-[#C5FF3D]" />
                        <span>Camera & Lighting</span>
                      </div>
                      <p
                        className="text-xs font-semibold text-[#F6F7F3] truncate"
                        title={project.camera_gear}
                      >
                        {project.camera_gear || 'Sony Full Frame / Profoto Studio Strobe'}
                      </p>
                    </div>
                  </div>

                  {/* Deliverables List */}
                  {project.deliverables && project.deliverables.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-white/8">
                      <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#A9AEA4]">
                        Project Deliverables
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                        {project.deliverables.map((item, i) => (
                          <div
                            key={i}
                            className="flex items-center gap-2.5 text-xs text-[#F6F7F3]/90"
                          >
                            <div className="w-4 h-4 rounded-full bg-[#C5FF3D]/15 flex items-center justify-center text-[#C5FF3D] shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </div>
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Navigation Between Projects */}
                  {onSelectProject && (prevProject || nextProject) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-4 border-t border-white/8">
                      {prevProject ? (
                        <button
                          type="button"
                          onClick={() => onSelectProject(prevProject)}
                          className="min-h-[48px] p-3 rounded-2xl bg-[#090A08] border border-white/8 hover:border-[#C5FF3D]/40 text-left flex items-center gap-2.5 transition-colors cursor-pointer min-w-0"
                        >
                          <ArrowLeft className="w-4 h-4 text-[#C5FF3D] shrink-0" />
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-[#A9AEA4] block">
                              Previous Project
                            </span>
                            <span className="text-xs font-semibold text-[#F6F7F3] truncate block">
                              {prevProject.title}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="hidden sm:block" />
                      )}

                      {nextProject ? (
                        <button
                          type="button"
                          onClick={() => onSelectProject(nextProject)}
                          className="min-h-[48px] p-3 rounded-2xl bg-[#090A08] border border-white/8 hover:border-[#C5FF3D]/40 text-right flex items-center justify-end gap-2.5 transition-colors cursor-pointer min-w-0"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-medium text-[#A9AEA4] block">
                              Next Project
                            </span>
                            <span className="text-xs font-semibold text-[#F6F7F3] truncate block">
                              {nextProject.title}
                            </span>
                          </div>
                          <ArrowRight className="w-4 h-4 text-[#C5FF3D] shrink-0" />
                        </button>
                      ) : (
                        <div className="hidden sm:block" />
                      )}
                    </div>
                  )}

                  {/* Action Row */}
                  <div className="pt-5 border-t border-white/8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
                    <span className="text-xs text-[#A0A49B]">
                      Planning a similar shoot for your brand or event?
                    </span>
                    <Button
                      variant="primary"
                      size="md"
                      hasArrow
                      className="w-full sm:w-auto justify-center"
                      onClick={() => {
                        onClose();
                        onOpenBookingModal(project.title);
                      }}
                    >
                      Request a Proposal for This Style
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
