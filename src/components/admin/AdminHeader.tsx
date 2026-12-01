import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  Menu,
  ChevronDown,
  X,
} from 'lucide-react';

export interface AdminHeaderProps {
  title: string;
  description?: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  adminName?: string;
  adminEmail?: string;
  avatarUrl?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onRevalidateCache?: () => void;
  onViewPublicSite: () => void;
  onOpenMobileMenu: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  title,
  description,
  primaryAction,
  adminName = 'Studio Admin',
  avatarUrl,
  searchQuery,
  onSearchChange,
  onRefresh,
  onRevalidateCache,
  onViewPublicSite,
  onOpenMobileMenu,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  return (
    <header className="sticky top-0 z-30 lg:static px-3.5 sm:px-6 lg:px-8 pt-[max(0.5rem,env(safe-area-inset-top))] sm:pt-3.5 pb-2.5 sm:pb-3.5 shrink-0 bg-white/95 lg:bg-white backdrop-blur-md lg:backdrop-blur-none border-b border-zinc-100/80">
      {/* Main Single-Row Bar (Never wraps or clips on 320px-1440px) */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 min-h-[44px]">
        {/* Left: Mobile Menu Button + Single Consistent Title & Optional Description */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open sidebar menu"
            className="md:hidden w-11 h-11 -ml-1.5 rounded-xl text-zinc-700 hover:bg-zinc-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-xl lg:text-[22px] font-extrabold text-[#141519] tracking-tight leading-tight font-sans truncate">
              {title}
            </h1>
            {description && (
              <p className="hidden md:block text-[11px] font-medium text-zinc-400 truncate leading-snug">
                {description}
              </p>
            )}
          </div>
        </div>

        {/* Right: Desktop/Tablet Primary Action + Search + Sync + Photographer Profile Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold hover:bg-zinc-800 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              {primaryAction.icon}
              <span>{primaryAction.label}</span>
            </button>
          )}

          {searchOpen ? (
            <div className="flex items-center gap-1.5 px-2.5 h-11 sm:h-9 rounded-full bg-[#F4F6FA] text-xs text-zinc-800 w-[min(10.5rem,44vw)] sm:w-48 lg:w-52">
              <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search..."
                className="bg-transparent border-none outline-none w-full min-w-0 text-xs text-zinc-800 placeholder:text-zinc-400"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={() => {
                  onSearchChange('');
                  setSearchOpen(false);
                }}
                className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center text-zinc-400 hover:text-zinc-700 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              title="Search"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-[#F4F6FA] hover:bg-zinc-200/70 text-[#141519] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 stroke-[2.2]" />
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Notifications & Sync"
            title="Synchronize website data"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-full bg-[#F4F6FA] hover:bg-zinc-200/70 text-[#141519] flex items-center justify-center transition-colors relative cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4 sm:w-3.5 sm:h-3.5 stroke-[2.2]" />
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-rose-500 absolute top-2 right-2 sm:top-1.5 sm:right-1.5 ring-2 ring-[#F4F6FA]"
            />
          </button>

          {/* Photographer Profile Pill (Tap-toggle friendly on mobile/tablet + hover on desktop) */}
          <div ref={profileRef} className="relative md:group/profile shrink-0">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-expanded={profileOpen}
              aria-label="Account menu"
              className="h-11 sm:h-9 flex items-center gap-1.5 sm:gap-2 bg-[#F4F6FA] hover:bg-zinc-200/70 rounded-full pl-1.5 pr-2.5 sm:pl-1 sm:pr-3 transition-colors cursor-pointer"
            >
              <img
                src={avatarUrl || '/icon.svg'}
                alt={adminName}
                className="w-7 h-7 rounded-full object-cover object-top bg-[#141519] shrink-0"
              />
              <span className="text-xs font-extrabold text-[#141519] tracking-tight hidden sm:inline whitespace-nowrap">
                {adminName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#141519] stroke-[2.5] shrink-0" />
            </button>

            <div
              className={`absolute right-0 top-full pt-2 transition-all z-50 ${
                profileOpen
                  ? 'opacity-100 pointer-events-auto'
                  : 'opacity-0 pointer-events-none md:group-hover/profile:opacity-100 md:group-hover/profile:pointer-events-auto'
              }`}
            >
              <div className="bg-white rounded-2xl shadow-xl border border-zinc-200/80 p-1.5 min-w-[205px] text-xs font-bold text-zinc-700">
                {onRevalidateCache && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onRevalidateCache();
                    }}
                    className="w-full min-h-[42px] text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 cursor-pointer"
                  >
                    Publish Website Changes
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onRefresh();
                  }}
                  className="w-full min-h-[42px] text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 cursor-pointer"
                >
                  Refresh CMS Data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onViewPublicSite();
                  }}
                  className="w-full min-h-[42px] text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 cursor-pointer text-zinc-900"
                >
                  View Live Website
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Mobile Primary Action Row (< 640px) — Keeps top utility bar uncluttered */}
      {primaryAction && (
        <div className="sm:hidden pt-2 mt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
          {description ? (
            <p className="text-[11px] font-medium text-zinc-400 truncate min-w-0 flex-1">
              {description}
            </p>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold hover:bg-zinc-800 transition-colors cursor-pointer shadow-xs shrink-0 whitespace-nowrap"
          >
            {primaryAction.icon}
            <span>{primaryAction.label}</span>
          </button>
        </div>
      )}
    </header>
  );
};
