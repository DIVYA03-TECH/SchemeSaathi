import { ArrowRight, ChevronDown, Globe, LogIn, Menu, Moon, Sun, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { usePortal } from '../context/PortalContext';
import { useTheme } from '../context/ThemeContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { SchemeSaathiLogoMark } from './home/CivicVisualMotifs';

interface PortalHeaderProps {
  currentStep?: 1 | 2 | 3;
}

const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/categories', key: 'nav.findSchemes', end: false },
  { to: '/select', key: 'nav.explore', end: false },
  { to: '/profile', key: 'nav.eligibility', end: false },
  { to: '/recommendations', key: 'nav.matches', end: false },
  { to: '/saved', key: 'nav.saved', end: false, isSaved: true },
] as const;

export default function PortalHeader({ currentStep }: PortalHeaderProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { opportunityType, savedOpportunities, currentUser } = usePortal();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const ctaTarget = opportunityType
    ? `/profile?type=${encodeURIComponent(opportunityType)}`
    : '/profile';

  const currentLang =
    SUPPORTED_LANGUAGES.find((l) => l.code === i18n.language)?.code ?? 'en';

  const userFirstName = currentUser?.name?.trim().split(/\s+/)[0] || '';

  const handleHashAnchor = (anchorId: string) => {
    setMobileMenuOpen(false);
    if (location.pathname === '/') {
      const target = document.getElementById(anchorId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    navigate(`/#${anchorId}`);
  };

  return (
    <header
      className={[
        'sticky top-0 z-40 border-b border-[#E5DEC9] bg-[#FFFDF8]/95 text-[#123B2A] backdrop-blur-md transition-shadow duration-200 dark:border-[#75B9B3]/25 dark:bg-[#0C261B]/95 dark:text-[#FFF9EC]',
        scrolled ? 'shadow-md shadow-[#123B2A]/8' : 'shadow-none',
      ].join(' ')}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/assets/aistudio/image_bf004e66.png"
            alt="State Emblem of India"
            className="hidden h-9 w-auto shrink-0 object-contain brightness-[1.15] contrast-[1.4] mix-blend-multiply sm:block dark:invert dark:mix-blend-screen"
          />
          <span
            aria-hidden="true"
            className="hidden h-7 w-px bg-[#E5DEC9] sm:block dark:bg-[#75B9B3]/30"
          />
          <Link
            to="/"
            className="font-display flex items-center gap-2 text-base font-bold tracking-tight text-[#123B2A] whitespace-nowrap shrink-0 sm:text-lg dark:text-[#FFF9EC]"
          >
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#E5DEC9] bg-white shadow-2xs dark:border-[#75B9B3]/30 dark:bg-[#123B2A]"
            >
              <SchemeSaathiLogoMark className="h-7 w-7" />
            </span>
            <span>{t('brand')}</span>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1.5 lg:flex xl:gap-2 whitespace-nowrap shrink-0"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 xl:text-[13px]',
                  isActive
                    ? 'bg-[#123B2A] font-semibold text-white shadow-xs dark:bg-[#198754] dark:text-white'
                    : 'text-[#355E4B] hover:bg-[#E8F5EE] hover:text-[#123B2A] dark:text-[#FAF8F0]/85 dark:hover:bg-[#123B2A] dark:hover:text-[#F5A623]',
                ].join(' ')
              }
            >
              {() => (
                <>
                  <span>{t(item.key)}</span>
                  {'isSaved' in item && item.isSaved && (
                    <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#FEF0D1] px-1.5 py-0.5 text-[10px] font-bold text-[#123B2A] tabular-nums ring-1 ring-[#F5A623]/35">
                      {savedOpportunities.length}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => handleHashAnchor('how-it-works')}
            className="inline-flex items-center py-2 text-[12px] font-medium text-[#355E4B] transition-colors hover:text-[#198754] whitespace-nowrap shrink-0 xl:text-[13px] dark:text-[#FAF8F0]/80 dark:hover:text-[#F5A623] cursor-pointer"
          >
            {t('nav.aboutUs', 'About Us')}
          </button>

          <button
            type="button"
            onClick={() => handleHashAnchor('trusted-portals')}
            className="inline-flex items-center py-2 text-[12px] font-medium text-[#355E4B] transition-colors hover:text-[#198754] whitespace-nowrap shrink-0 xl:text-[13px] dark:text-[#FAF8F0]/80 dark:hover:text-[#F5A623] cursor-pointer"
          >
            {t('nav.help', 'Help')}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {currentStep && (
            <span className="hidden rounded-full bg-[#E8F5EE] px-2.5 py-1 text-xs font-bold text-[#123B2A] tabular-nums xl:inline whitespace-nowrap dark:bg-[#123B2A] dark:text-[#FEF0D1]">
              {currentStep}/3
            </span>
          )}

          {/* Language Switcher Dropdown */}
          <div className="relative flex items-center">
            <Globe
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#198754] dark:text-[#75B9B3]"
              aria-hidden="true"
            />
            <select
              value={currentLang}
              onChange={(e) => void i18n.changeLanguage(e.target.value)}
              aria-label={t('nav.language')}
              className="h-9 max-w-[112px] appearance-none rounded-[12px] border border-[#E5DEC9] bg-white pr-6 pl-7 text-xs font-semibold text-[#123B2A] transition-colors hover:border-[#198754] focus:outline-none focus:ring-2 focus:ring-[#198754] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FFF9EC] cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option
                  key={lang.code}
                  value={lang.code}
                  className="bg-white text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FFF9EC]"
                >
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#355E4B] dark:text-[#75B9B3]"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? t('nav.switchLight') : t('nav.switchDark')}
            title={isDark ? t('nav.switchLight') : t('nav.switchDark')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#E5DEC9] bg-white text-[#355E4B] transition-colors hover:border-[#198754] hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#F5A623] dark:hover:bg-[#1A4E38] cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <Link
            to="/login"
            aria-label={currentUser ? currentUser.name : t('nav.login', 'Login')}
            className="inline-flex h-9 items-center gap-1.5 rounded-[12px] border border-[#E5DEC9] bg-white px-2.5 sm:px-3 text-xs font-semibold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FFF9EC] whitespace-nowrap shrink-0"
          >
            {currentUser ? (
              <>
                <User className="h-3.5 w-3.5 text-[#198754] dark:text-[#75B9B3]" aria-hidden="true" />
                <span className="max-w-[74px] truncate sm:max-w-[92px]">
                  {userFirstName}
                </span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5 text-[#198754] dark:text-[#75B9B3]" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {t('nav.login', 'Login')}
                </span>
              </>
            )}
          </Link>

          <Link
            to={ctaTarget}
            className="hidden min-h-[38px] items-center gap-1.5 rounded-full bg-[#198754] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#146C43] active:translate-y-px md:inline-flex whitespace-nowrap shrink-0"
          >
            <span>{t('nav.findMatches')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-[#E5DEC9] bg-white text-[#123B2A] transition-colors hover:bg-[#FAF8F0] dark:border-[#75B9B3]/30 dark:bg-[#123B2A] dark:text-[#FFF9EC] lg:hidden cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[#E5DEC9] bg-[#FFF9EC] px-4 py-3 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] lg:hidden">
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col space-y-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  [
                    'flex min-h-[44px] items-center justify-between rounded-[12px] px-3.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#E8F5EE] font-semibold text-[#123B2A] dark:bg-[#123B2A] dark:text-[#F5A623]'
                      : 'text-[#355E4B] hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:text-[#FAF8F0]',
                  ].join(' ')
                }
              >
                <span>{t(item.key)}</span>
                {'isSaved' in item && item.isSaved && (
                  <span className="rounded-full bg-[#FEF0D1] px-2 py-0.5 text-xs font-bold text-[#123B2A] tabular-nums">
                    {savedOpportunities.length}
                  </span>
                )}
              </NavLink>
            ))}

            <button
              type="button"
              onClick={() => handleHashAnchor('how-it-works')}
              className="flex min-h-[44px] items-center justify-between rounded-[12px] px-3.5 py-2 text-left text-sm font-medium text-[#355E4B] transition-colors hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:text-[#FAF8F0] cursor-pointer"
            >
              <span>{t('nav.aboutUs', 'About Us')}</span>
            </button>

            <button
              type="button"
              onClick={() => handleHashAnchor('trusted-portals')}
              className="flex min-h-[44px] items-center justify-between rounded-[12px] px-3.5 py-2 text-left text-sm font-medium text-[#355E4B] transition-colors hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:text-[#FAF8F0] cursor-pointer"
            >
              <span>{t('nav.help', 'Help')}</span>
            </button>

            <NavLink
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                [
                  'flex min-h-[44px] items-center justify-between rounded-[12px] px-3.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#E8F5EE] font-semibold text-[#123B2A] dark:bg-[#123B2A] dark:text-[#F5A623]'
                    : 'text-[#355E4B] hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:text-[#FAF8F0]',
                ].join(' ')
              }
            >
              <span>
                {currentUser
                  ? `${currentUser.name} (${t('auth.account', 'Account')})`
                  : t('nav.login', 'Login / Sign Up')}
              </span>
              <LogIn className="h-4 w-4" aria-hidden="true" />
            </NavLink>
            <Link
              to={ctaTarget}
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#198754] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#146C43]"
            >
              <span>{t('nav.findMatches')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
