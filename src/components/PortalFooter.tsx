import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { RECOMMENDED_PORTALS } from '../data/recommendedPortals';
import { SchemeSaathiLogoMark } from './home/CivicVisualMotifs';

export default function PortalFooter() {
  const { t } = useTranslation();

  return (
    <footer className="mt-12 border-t border-[#198754]/30 bg-[#123B2A] text-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#0A1F16] dark:text-[#FFF9EC]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3 lg:col-span-1">
            <Link
              to="/"
              className="font-display inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-white shadow-xs"
              >
                <SchemeSaathiLogoMark className="h-7 w-7" />
              </span>
              <span>{t('brand')}</span>
            </Link>
            <p className="text-xs leading-relaxed text-[#FAF8F0]/80">
              {t('footer.tagline')}
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs font-semibold text-[#F5A623]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#75B9B3]" aria-hidden="true" />
              <span>{t('footer.verifiedLabel')}</span>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {t('footer.workflow')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#FAF8F0]/85">
              <li>
                <Link to="/" className="transition-colors hover:text-[#F5A623] hover:underline">
                  {t('nav.home')}
                </Link>
              </li>
              <li>
                <Link
                  to="/select"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('nav.explore')}
                </Link>
              </li>
              <li>
                <Link
                  to="/profile?type=all"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('nav.eligibility')}
                </Link>
              </li>
              <li>
                <Link
                  to="/recommendations?type=all"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('nav.matches')}
                </Link>
              </li>
              <li>
                <Link
                  to="/saved"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('nav.saved')}
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('nav.login', 'Login / Sign Up')}
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('nav.admin')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {t('footer.categories')}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#FAF8F0]/85">
              <li>
                <Link
                  to="/profile?type=schemes"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('tracks.schemes.title')}
                </Link>
              </li>
              <li>
                <Link
                  to="/profile?type=scholarships"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('tracks.scholarships.title')}
                </Link>
              </li>
              <li>
                <Link
                  to="/profile?type=internships"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('tracks.internships.title')}
                </Link>
              </li>
              <li>
                <Link
                  to="/profile?type=apprenticeships"
                  className="transition-colors hover:text-[#F5A623] hover:underline"
                >
                  {t('tracks.apprenticeships.title')}
                </Link>
              </li>
              <li>
                <Link
                  to="/categories"
                  className="font-semibold text-[#75B9B3] transition-colors hover:text-[#F5A623] hover:underline"
                >
                  All 10 Welfare Categories →
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white">
              {t('footer.portals')}
            </h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-[#FAF8F0]/80">
              {RECOMMENDED_PORTALS.map((portal) => (
                <li key={portal.id}>
                  <a
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#F5A623] hover:underline"
                  >
                    <span className="truncate">{portal.name}</span>
                    <ExternalLink
                      className="h-3 w-3 shrink-0 opacity-75"
                      aria-hidden="true"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-white/15 pt-6 text-xs text-[#FAF8F0]/80 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p>{t('footer.bottomNote')}</p>
            <span className="hidden text-white/30 sm:inline" aria-hidden="true">
              |
            </span>
            <Link to="/#how-it-works" className="hover:text-[#F5A623] hover:underline">
              FAQs
            </Link>
            <Link to="/#trusted-portals" className="hover:text-[#F5A623] hover:underline">
              Contact Us
            </Link>
            <Link to="/categories" className="hover:text-[#F5A623] hover:underline">
              Disclaimer
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-medium text-[#F5A623]">{t('footer.policy')}</span>
            <div className="flex items-center gap-2" aria-label="Official public information channels">
              <a
                href="https://www.youtube.com/@MyGovIndia"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="MyGov YouTube"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:border-[#F5A623] hover:text-[#F5A623]"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
                </svg>
              </a>
              <a
                href="https://x.com/mygovindia"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="MyGov X / Twitter"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:border-[#F5A623] hover:text-[#F5A623]"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                  <path d="M18.9 2H22l-6.8 7.8L23 22h-6.1l-4.8-6.3L6.6 22H3.5l7.2-8.3L3 2h6.3l4.3 5.7L18.9 2Zm-1.1 18h1.7L8.4 3.9H6.5L17.8 20Z" />
                </svg>
              </a>
              <a
                href="https://www.linkedin.com/company/digitalindia/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Digital India LinkedIn"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:border-[#F5A623] hover:text-[#F5A623]"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                  <path d="M6.9 8.5v12H3v-12h3.9ZM4.9 3.5A2.2 2.2 0 1 1 5 7.9a2.2 2.2 0 0 1-.1-4.4ZM21 13.7v6.8h-3.9v-6.3c0-1.6-.6-2.7-2-2.7-1.1 0-1.7.7-2 1.4-.1.3-.1.6-.1 1v6.6H9.1s.1-10.7 0-12h3.9v1.7c.5-.8 1.4-2 3.5-2 2.6 0 4.5 1.7 4.5 5.5Z" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
