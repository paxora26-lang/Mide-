import React, { useEffect } from 'react';
import {
  LayoutGrid,
  FileText,
  Camera,
  FolderKanban,
  Package,
  Image as ImageIcon,
  Users,
  Settings,
  LogOut,
  ExternalLink,
  X,
} from 'lucide-react';

export type AdminTab =
  | 'overview'
  | 'pages'
  | 'portfolio'
  | 'categories'
  | 'packages'
  | 'media'
  | 'customers'
  | 'settings';

export interface AdminSidebarProps {
  currentTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
  onViewPublicSite: () => void;
  customersBadgeCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface SidebarNavItem {
  id: AdminTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentTab,
  onSelectTab,
  onLogout,
  onViewPublicSite,
  customersBadgeCount = 0,
  mobileOpen,
  onCloseMobile,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  // Phase 2: Simplified 8-item main navigation
  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      description: 'Studio summary & quick actions',
      icon: LayoutGrid,
    },
    {
      id: 'pages',
      label: 'Pages',
      description: 'Edit Home, About, Services & Contact sections',
      icon: FileText,
    },
    {
      id: 'portfolio',
      label: 'Portfolio',
      description: 'Manage photography projects & galleries',
      icon: Camera,
    },
    {
      id: 'categories',
      label: 'Categories',
      description: 'Create, rename & reorder portfolio categories',
      icon: FolderKanban,
    },
    {
      id: 'packages',
      label: 'Packages',
      description: 'Pricing packages & session deliverables',
      icon: Package,
    },
    {
      id: 'media',
      label: 'Media Library',
      description: 'Upload & organize studio photographs',
      icon: ImageIcon,
    },
    {
      id: 'customers',
      label: 'Customers',
      description: 'Inquiries, bookings, leads & subscribers',
      icon: Users,
      badge: customersBadgeCount > 0 ? customersBadgeCount : undefined,
    },
    {
      id: 'settings',
      label: 'Settings',
      description: 'Contact, WhatsApp, SEO, theme & activity',
      icon: Settings,
    },
  ];

  const handleSelect = (tab: AdminTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const sidebarContent = (isMobileDrawer: boolean) => {
    return (
      <div
        className={`${
          isMobileDrawer
            ? 'w-[min(17.5rem,85vw)] h-dvh pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-[#1B1C20] overflow-y-auto overscroll-contain'
            : 'w-[72px] h-full py-3.5 bg-[#141519]'
        } text-zinc-400 flex flex-col justify-between items-center shrink-0 select-none z-40`}
      >
        {/* Top Brand Squircle */}
        <div className={`w-full px-3 flex items-center ${isMobileDrawer ? 'justify-between' : 'justify-center'}`}>
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            title="Overview"
            aria-label="Overview"
            className={`flex items-center gap-2.5 cursor-pointer min-h-[44px] ${isMobileDrawer ? '' : 'mx-auto'}`}
          >
            <span className="w-10 h-10 rounded-[14px] bg-[#F5ECD7] text-[#141519] flex items-center justify-center shadow-sm hover:scale-105 transition-transform shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                <path d="M12 2L6 7.5v4.2L12 6.2l6 5.5V7.5L12 2zm0 6.8L6 14.3v4.2l6-5.5 6 5.5v-4.2L12 8.8zm0 6.8l-6 5.4h4.2l1.8-1.6 1.8 1.6H18l-6-5.4z" />
              </svg>
            </span>
            {isMobileDrawer && (
              <span className="text-sm font-extrabold text-white tracking-tight">
                Studio CMS
              </span>
            )}
          </button>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation drawer"
              className="w-11 h-11 rounded-xl text-zinc-400 hover:text-white hover:bg-white/8 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* 8 Primary CMS Navigation Items */}
        <nav
          aria-label="CMS Main Navigation"
          className={`flex flex-col items-center w-full px-2.5 my-auto ${
            isMobileDrawer ? 'gap-2' : 'gap-1.5'
          }`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentTab === item.id;

            if (!isMobileDrawer) {
              return (
                <div
                  key={item.id}
                  className="relative group/nav flex items-center justify-center w-full"
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer relative ${
                      active
                        ? 'text-[#141519] bg-[#C5FF3D] shadow-sm font-bold'
                        : 'text-zinc-400 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] stroke-[1.9]" />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#BBD7FF] text-[#141519] text-[11px] font-black flex items-center justify-center border-2 border-[#141519]">
                        {item.badge}
                      </span>
                    )}
                  </button>

                  {/* Clean Hover Label Tooltip */}
                  <div className="absolute left-full pl-3 top-1/2 -translate-y-1/2 opacity-0 pointer-events-none group-hover/nav:opacity-100 transition-all duration-150 z-50">
                    <div className="bg-[#1B1C20] text-white rounded-xl px-3 py-2 shadow-xl border border-zinc-700/80 whitespace-nowrap">
                      <p className="text-xs font-extrabold leading-none">{item.label}</p>
                      <p className="text-[11px] text-zinc-400 mt-1">{item.description}</p>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C5FF3D] text-[#1B1C20]'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-white text-[11px] font-extrabold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions: View Live Site & Sign Out */}
        <div className="w-full px-2.5 flex flex-col items-center gap-1.5 pt-3 border-t border-white/8 md:border-none md:pt-0">
          {isMobileDrawer ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onViewPublicSite();
                }}
                className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
              >
                <ExternalLink className="w-4 h-4 shrink-0" />
                <span>View Live Website</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onLogout();
                }}
                className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-zinc-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div className="relative group/site flex items-center justify-center w-full">
                <button
                  type="button"
                  onClick={onViewPublicSite}
                  aria-label="View Live Website"
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4 stroke-[1.9]" />
                </button>
                <div className="absolute left-full pl-3 top-1/2 -translate-y-1/2 opacity-0 pointer-events-none group-hover/site:opacity-100 transition-all duration-150 z-50">
                  <div className="bg-[#1B1C20] text-white rounded-xl px-3 py-1.5 shadow-xl border border-zinc-700/80 text-xs font-bold whitespace-nowrap">
                    View Live Website
                  </div>
                </div>
              </div>

              <div className="relative group/logout flex items-center justify-center w-full">
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign Out"
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-zinc-500 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 stroke-[1.9]" />
                </button>
                <div className="absolute left-full pl-3 top-1/2 -translate-y-1/2 opacity-0 pointer-events-none group-hover/logout:opacity-100 transition-all duration-150 z-50">
                  <div className="bg-[#1B1C20] text-rose-400 rounded-xl px-3 py-1.5 shadow-xl border border-zinc-700/80 text-xs font-bold whitespace-nowrap">
                    Sign Out
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside className="hidden md:flex shrink-0 h-full">{sidebarContent(false)}</aside>

      {mobileOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10">{sidebarContent(true)}</div>
        </div>
      )}
    </>
  );
};
