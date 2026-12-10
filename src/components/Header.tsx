// src/components/Header.tsx
// Strict 3-zone Top Bar Contract (Brand — 4-5 nav links — 1 primary action) + Mobile Drawer
import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { ActiveRoute, AuthUser } from '../types/evhub.ts';

interface HeaderProps {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  user: AuthUser | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function Header({
  activeRoute,
  onNavigate,
  user,
  onOpenAuth,
  onSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ route: ActiveRoute; label: string }> = [
    { route: 'home', label: 'Home' },
    { route: 'marketplace', label: 'Marketplace' },
    { route: 'chargers', label: 'Charging Points' },
    { route: 'community', label: 'Community' },
  ];

  const portalLabel =
    user?.role === 'admin'
      ? 'Admin Console'
      : user?.role === 'cpo'
        ? 'CPO Portal'
        : 'Member Portal';

  const handleLinkClick = (route: ActiveRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E8EE]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element Brand wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="font-display text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          EV Hub
        </a>

        {/* Zone 2: Clean single-line typography navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <a
                key={item.route}
                href={`#${item.route}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.route);
                }}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#0F172A] border-[#0B6E4F]'
                    : 'border-transparent hover:text-[#0F172A] hover:border-[#CBD5E1]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button (Desktop) + Mobile menu trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleLinkClick('portal')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {portalLabel}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#E2E8EE] text-[#0F172A] hover:bg-[#F1F4F6] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2E8EE] bg-white px-4 py-4 space-y-2">
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {navItems.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleLinkClick(item.route)}
                  className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-[#F1F4F6] text-[#0B6E4F] font-semibold'
                      : 'text-[#334155] hover:bg-[#F8FAFB]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-[#E2E8EE] flex flex-col gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleLinkClick('portal')}
                  className="w-full py-3 px-4 rounded-lg text-sm font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] min-h-[44px]"
                >
                  Open {portalLabel} ({user.fullName})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSignOut();
                    setMobileOpen(false);
                  }}
                  className="w-full py-3 px-4 rounded-lg text-sm font-medium text-[#334155] border border-[#E2E8EE] hover:bg-[#F8FAFB] min-h-[44px]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="w-full py-3 px-4 rounded-lg text-sm font-semibold text-white bg-[#0B6E4F] hover:bg-[#08543C] min-h-[44px]"
              >
                Sign In / Register
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
