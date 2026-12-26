import {
  ArrowRight,
  ExternalLink,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { usePortal } from '../../context/PortalContext';
import {
  getLocalizedPortal,
  getSortedCategoryPortals,
  type PortalOwnership,
  type TrackKey,
} from '../../data/recommendedPortals';
import VoiceSearchButton from '../common/VoiceSearchButton';

const TRACK_TITLE_KEYS: Record<TrackKey, string> = {
  schemes: 'tracks.schemes.title',
  scholarships: 'tracks.scholarships.title',
  internships: 'tracks.internships.title',
  apprenticeships: 'tracks.apprenticeships.title',
};

interface RecommendedWebsitesPanelProps {
  selectedTrack: TrackKey;
  onSelectTrack: (track: TrackKey) => void;
  onClose?: () => void;
}

export default function RecommendedWebsitesPanel({
  selectedTrack,
  onSelectTrack,
  onClose,
}: RecommendedWebsitesPanelProps) {
  const { t, i18n } = useTranslation();
  const { profileData } = usePortal();
  const [searchQuery, setSearchQuery] = useState('');
  const [ownershipFilter, setOwnershipFilter] = useState<'All' | PortalOwnership>(
    'All',
  );

  const results = getSortedCategoryPortals(
    selectedTrack,
    profileData,
    searchQuery,
    ownershipFilter,
  );

  const hasProfileHints = Boolean(
    profileData.state || profileData.highestQualification,
  );

  const selectedTrackTitle = t(TRACK_TITLE_KEYS[selectedTrack]);

  return (
    <motion.div
      key={selectedTrack}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="mt-8 rounded-[24px] border border-[#E5DEC9] bg-white p-5 shadow-[0_14px_34px_-16px_rgba(18,59,42,0.16)] sm:p-7 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
    >
      <div className="flex flex-col gap-4 border-b border-[#E5DEC9] pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#75B9B3]/20">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
              <Sparkles className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
              {t('tracks.recommendedWebsites')}
            </span>
            <span className="text-xs font-semibold text-[#123B2A] dark:text-[#75B9B3]">
              {selectedTrackTitle}
            </span>
            {hasProfileHints && (
              <span className="rounded-full bg-[#FEF0D1] px-2.5 py-0.5 text-[11px] font-semibold text-[#123B2A] dark:text-[#123B2A]">
                {t('tracks.sortedForProfile')}
              </span>
            )}
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-[#123B2A] sm:text-2xl dark:text-white">
            {t('tracks.verifiedPortalsHeading', { track: selectedTrackTitle })}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/profile?type=${selectedTrack}`}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[14px] bg-[#198754] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#146C43] whitespace-nowrap"
          >
            <span>
              {t('tracks.checkTrackEligibility', { track: selectedTrackTitle })}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recommended websites panel"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] border border-[#E5DEC9] text-[#355E4B] transition-colors hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:border-[#75B9B3]/25 dark:text-[#75B9B3] dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Track Switcher + Search + Voice + Ownership Filter */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(TRACK_TITLE_KEYS) as TrackKey[]).map((track) => {
            const active = track === selectedTrack;
            return (
              <button
                key={track}
                type="button"
                onClick={() => onSelectTrack(track)}
                className={[
                  'rounded-[14px] px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  active
                    ? 'bg-[#198754] text-white'
                    : 'bg-[#FAF8F0] text-[#355E4B] hover:bg-[#E8F5EE] hover:text-[#123B2A] dark:bg-[#0C261B]/60 dark:text-[#FAF8F0] dark:hover:bg-[#123B2A]/60',
                ].join(' ')}
              >
                {t(TRACK_TITLE_KEYS[track])}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1.5">
            <div className="relative min-w-[205px] flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#355E4B] dark:text-[#75B9B3]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('tracks.searchPortalsPlaceholder')}
                aria-label={t('tracks.searchPortalsPlaceholder')}
                className="h-10 w-full rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] pl-9 pr-3 text-xs font-medium text-[#123B2A] placeholder:text-[#355E4B]/70 focus:border-[#198754] focus:bg-white focus:outline-none dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white dark:placeholder:text-[#FAF8F0]/60"
              />
            </div>

            <VoiceSearchButton
              size="sm"
              onTranscript={(text) => setSearchQuery(text)}
            />
          </div>

          <div
            role="group"
            aria-label="Filter by portal ownership"
            className="inline-flex rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] p-1 dark:border-[#75B9B3]/25 dark:bg-[#0C261B]"
          >
            {(['All', 'Government', 'Private'] as const).map((filterOption) => {
              const active = ownershipFilter === filterOption;
              const labelKey =
                filterOption === 'All'
                  ? 'tracks.all'
                  : filterOption === 'Government'
                    ? 'tracks.government'
                    : 'tracks.private';
              return (
                <button
                  key={filterOption}
                  type="button"
                  onClick={() => setOwnershipFilter(filterOption)}
                  className={[
                    'rounded-[10px] px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-[#198754] text-white shadow-xs'
                      : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3] dark:hover:text-white',
                  ].join(' ')}
                >
                  {t(labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Portal Grid */}
      {results.length === 0 ? (
        <div className="mt-6 rounded-[18px] border border-dashed border-[#E5DEC9] bg-[#FAF8F0] px-5 py-8 text-center dark:border-[#75B9B3]/25 dark:bg-[#0C261B]/60">
          <p className="text-sm font-semibold text-[#123B2A] dark:text-white">
            {t('tracks.noPortalsFound')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setOwnershipFilter('All');
            }}
            className="mt-2 text-xs font-bold text-[#198754] underline underline-offset-2 dark:text-[#75B9B3] cursor-pointer"
          >
            {t('tracks.clearFilters')}
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {results.map(({ portal, matchTags }) => {
            const loc = getLocalizedPortal(portal, i18n.language);
            return (
              <article
                key={portal.id}
                className="group flex flex-col justify-between rounded-[18px] border border-[#E5DEC9] bg-[#FAF8F0]/75 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#198754] hover:bg-white hover:shadow-md dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/80 dark:hover:border-[#198754] dark:hover:bg-[#123B2A]/70"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={[
                        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                        portal.ownership === 'Government'
                          ? 'bg-[#E8F5EE] text-[#123B2A]'
                          : 'bg-[#FEF0D1] text-[#123B2A] dark:text-[#123B2A]',
                      ].join(' ')}
                    >
                      {portal.ownership === 'Government'
                        ? t('tracks.government')
                        : t('tracks.private')}
                    </span>
                    <span className="text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                      {portal.domain}
                    </span>
                  </div>

                  <h4 className="mt-2.5 font-display text-base font-bold text-[#123B2A] dark:text-white">
                    {loc.name}
                  </h4>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
                    {loc.description}
                  </p>

                  {matchTags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {matchTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[#123B2A] px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5DEC9]/80 pt-3 dark:border-[#75B9B3]/15">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]/85">
                      {loc.scopeLabel}
                    </span>
                    {portal.lastVerified && (
                      <span className="text-[10px] text-[#355E4B]/80 tabular-nums dark:text-[#75B9B3]/65">
                        {t('tracks.lastVerified')}: {portal.lastVerified}
                      </span>
                    )}
                  </div>
                  <a
                    href={portal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[12px] bg-[#198754] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#146C43]"
                  >
                    <span>{t('tracks.visitSite')}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
