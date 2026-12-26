import {
  ArrowRight,
  ExternalLink,
  List,
  Map as MapIcon,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../context/PortalContext';
import { INDIA_REGIONS, type IndiaRegionInfo } from '../../data/indiaStatesData';
import {
  getLocalizedPortal,
  RECOMMENDED_PORTALS,
} from '../../data/recommendedPortals';
import {
  fetchPublicOpportunities,
  type PublicOpportunityRecord,
} from '../../services/opportunityService';
import VoiceSearchButton from '../common/VoiceSearchButton';

function getDensityFill(count: number, isHoveredOrActive: boolean): string {
  if (isHoveredOrActive) return '#123B2A';
  if (count >= 16) return '#198754';
  if (count >= 15) return '#75B9B3';
  if (count >= 14) return '#FEF0D1';
  return '#FAF8F0';
}

function getDensityTextFill(count: number, isHoveredOrActive: boolean): string {
  if (isHoveredOrActive || count >= 16) return '#FFFFFF';
  return '#123B2A';
}

export default function IndiaMapSection() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { updateProfileField } = usePortal();

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredRegion, setHoveredRegion] = useState<IndiaRegionInfo | null>(
    null,
  );
  const [selectedRegion, setSelectedRegion] = useState<IndiaRegionInfo | null>(
    null,
  );
  const [stateRecords, setStateRecords] = useState<PublicOpportunityRecord[]>(
    [],
  );
  const [loadingStateRecords, setLoadingStateRecords] = useState(false);

  const regionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const region of INDIA_REGIONS) {
      const portalsForState = RECOMMENDED_PORTALS.filter(
        (p) =>
          !p.stateTag ||
          p.stateTag.toLowerCase() === region.name.toLowerCase() ||
          p.states?.includes(region.name),
      ).length;
      map[region.id] = portalsForState + region.stateSpecificBoost;
    }
    return map;
  }, []);

  const filteredRegions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return INDIA_REGIONS;
    return INDIA_REGIONS.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.kind.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const matchingIds = useMemo(
    () => new Set(filteredRegions.map((r) => r.id)),
    [filteredRegions],
  );

  useEffect(() => {
    if (!selectedRegion) {
      setStateRecords([]);
      return;
    }
    const controller = new AbortController();
    setLoadingStateRecords(true);
    fetchPublicOpportunities({
      state: selectedRegion.name,
      limit: 6,
      signal: controller.signal,
    })
      .then((res) => {
        setStateRecords(res.items);
      })
      .catch(() => {
        setStateRecords([]);
      })
      .finally(() => {
        setLoadingStateRecords(false);
      });

    return () => controller.abort();
  }, [selectedRegion]);

  const handleSelectRegion = (region: IndiaRegionInfo) => {
    setSelectedRegion(region);
  };

  const handleRegionKeyDown = (
    e: KeyboardEvent<SVGElement>,
    region: IndiaRegionInfo,
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelectRegion(region);
    }
  };

  const handleCheckForState = (stateName: string) => {
    updateProfileField('state', stateName);
    navigate('/profile');
  };

  const portalsForSelected = useMemo(() => {
    if (!selectedRegion) return [];
    return RECOMMENDED_PORTALS.filter(
      (p) =>
        !p.stateTag ||
        p.stateTag.toLowerCase() === selectedRegion.name.toLowerCase() ||
        p.states?.includes(selectedRegion.name),
    ).sort((a, b) => {
      const aMatch =
        a.stateTag?.toLowerCase() === selectedRegion.name.toLowerCase() ? 1 : 0;
      const bMatch =
        b.stateTag?.toLowerCase() === selectedRegion.name.toLowerCase() ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [selectedRegion]);

  return (
    <section
      id="explore-by-state"
      aria-label={t('map.heading')}
      className="py-14 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
              <MapPin className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
              <span>{t('map.badge')}</span>
            </span>
            <h2 className="mt-3 font-display text-3xl font-extrabold text-[#123B2A] sm:text-4xl dark:text-white">
              {t('map.heading')}
            </h2>
            <p className="mt-2 text-sm text-[#355E4B] sm:text-base dark:text-[#FAF8F0]/85">
              {t('map.subtitle')} Explore state-specific government schemes,
              state scholarships, and state-wise internships across 28 States
              &amp; 8 UTs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#355E4B] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('map.searchPlaceholder')}
                  aria-label={t('map.searchPlaceholder')}
                  className="h-10 w-48 rounded-[14px] border border-[#E5DEC9] bg-white pl-9 pr-3 text-xs font-medium text-[#123B2A] placeholder:text-[#355E4B]/65 focus:border-[#198754] focus:outline-none sm:w-56 dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-white"
                />
              </div>
              <VoiceSearchButton
                size="sm"
                onTranscript={(text) => setSearchQuery(text)}
              />
            </div>

            <div
              role="group"
              aria-label="Map or list fallback"
              className="inline-flex rounded-[14px] border border-[#E5DEC9] bg-white p-1 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
            >
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                  viewMode === 'map'
                    ? 'bg-[#198754] text-white'
                    : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3]',
                ].join(' ')}
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('map.mapView')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                  viewMode === 'list'
                    ? 'bg-[#198754] text-white'
                    : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#75B9B3]',
                ].join(' ')}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('map.listView')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Map or Accessible List Fallback */}
          <div className="rounded-[24px] border border-[#E5DEC9] bg-white p-4 shadow-[0_14px_34px_-16px_rgba(18,59,42,0.16)] sm:p-6 lg:col-span-7 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            {viewMode === 'map' ? (
              <div className="relative">
                {/* Density Legend + Hover Tooltip */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#355E4B] dark:text-[#FAF8F0]">
                    <span>{t('map.low')}</span>
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="h-3 w-4 rounded-xs bg-[#FAF8F0] border border-[#123B2A]/20" />
                      <span className="h-3 w-4 rounded-xs bg-[#FEF0D1]" />
                      <span className="h-3 w-4 rounded-xs bg-[#75B9B3]" />
                      <span className="h-3 w-4 rounded-xs bg-[#198754]" />
                    </span>
                    <span>{t('map.high')}</span>
                  </div>

                  <div
                    role="status"
                    aria-live="polite"
                    className="min-h-[26px] rounded-full bg-[#FAF8F0] px-3 py-1 text-[11px] font-bold text-[#123B2A] dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                  >
                    {hoveredRegion
                      ? `${hoveredRegion.name} · ${t('map.schemesCount', {
                          count: regionCounts[hoveredRegion.id] ?? 14,
                        })}`
                      : selectedRegion
                        ? `${selectedRegion.name} · ${t('map.schemesCount', {
                            count: regionCounts[selectedRegion.id] ?? 14,
                          })}`
                        : t('map.selectPrompt')}
                  </div>
                </div>

                <div className="mx-auto max-w-[540px]">
                  <svg
                    viewBox="0 0 600 640"
                    className="h-auto w-full select-none"
                    role="img"
                    aria-label="Interactive map of India covering all 28 States and 8 Union Territories"
                  >
                    {INDIA_REGIONS.map((region) => {
                      const count = regionCounts[region.id] ?? 14;
                      const isActive =
                        selectedRegion?.id === region.id ||
                        hoveredRegion?.id === region.id;
                      const dimmed =
                        searchQuery.trim().length > 0 &&
                        !matchingIds.has(region.id);
                      const fill = getDensityFill(count, isActive);
                      const textFill = getDensityTextFill(count, isActive);

                      return (
                        <g
                          key={region.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${region.name} (${region.kind}), ${t(
                            'map.schemesCount',
                            { count },
                          )}`}
                          onClick={() => handleSelectRegion(region)}
                          onKeyDown={(e) => handleRegionKeyDown(e, region)}
                          onMouseEnter={() => setHoveredRegion(region)}
                          onMouseLeave={() => setHoveredRegion(null)}
                          onFocus={() => setHoveredRegion(region)}
                          onBlur={() => setHoveredRegion(null)}
                          style={{
                            opacity: dimmed ? 0.25 : 1,
                            transform: isActive ? 'scale(1.015)' : 'scale(1)',
                            transformOrigin: `${region.labelX}px ${region.labelY}px`,
                            transition: 'all 160ms ease',
                          }}
                          className="cursor-pointer outline-none focus-visible:stroke-[#123B2A]"
                        >
                          <path
                            d={region.path}
                            fill={fill}
                            stroke={
                              selectedRegion?.id === region.id
                                ? '#123B2A'
                                : '#ffffff'
                            }
                            strokeWidth={
                              selectedRegion?.id === region.id ? 2.5 : 1.5
                            }
                          />
                          <text
                            x={region.labelX}
                            y={region.labelY + 3}
                            textAnchor="middle"
                            fill={textFill}
                            fontSize={region.isCallout ? '8' : '9.5'}
                            fontWeight="800"
                            pointerEvents="none"
                          >
                            {region.id}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
            ) : (
              <div className="max-h-[540px] overflow-y-auto pr-1">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredRegions.map((region) => {
                    const count = regionCounts[region.id] ?? 14;
                    const active = selectedRegion?.id === region.id;
                    return (
                      <button
                        key={region.id}
                        type="button"
                        onClick={() => handleSelectRegion(region)}
                        className={[
                          'flex items-center justify-between rounded-[14px] border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                          active
                            ? 'border-[#198754] bg-[#E8F5EE] text-[#123B2A]'
                            : 'border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A] hover:border-[#198754] hover:bg-[#E8F5EE]/55 dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-white',
                        ].join(' ')}
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate text-xs font-bold">
                            {region.name}
                          </p>
                          <p className="text-[10px] text-[#355E4B] dark:text-[#75B9B3]/80">
                            {region.kind}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold text-[#123B2A] tabular-nums">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Slide-in / Persistent State Detail Drawer */}
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait">
              {selectedRegion ? (
                <motion.aside
                  key={selectedRegion.id}
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.22 }}
                  aria-label={selectedRegion.name}
                  className="flex h-full flex-col justify-between rounded-[24px] border-2 border-[#198754]/40 bg-white p-6 shadow-[0_18px_36px_-16px_rgba(18,59,42,0.18)] dark:border-[#75B9B3]/60 dark:bg-[#123B2A]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center rounded-full bg-[#E8F5EE] px-2.5 py-0.5 text-[11px] font-bold text-[#123B2A]">
                          {selectedRegion.kind} · {selectedRegion.id}
                        </span>
                        <h3 className="mt-2 font-display text-2xl font-extrabold text-[#123B2A] dark:text-white">
                          {selectedRegion.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedRegion(null)}
                        aria-label="Close state panel"
                        className="rounded-full p-1.5 text-[#355E4B] hover:bg-[#FAF8F0] dark:text-[#75B9B3] cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Official State Portal Link */}
                    <div className="mt-4 rounded-[16px] border border-[#E5DEC9] bg-[#FAF8F0] p-3.5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#123B2A] dark:text-[#75B9B3]">
                        {t('map.statePortal')}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#123B2A] dark:text-white">
                          {selectedRegion.portalName}
                        </p>
                        <a
                          href={selectedRegion.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-[10px] bg-[#198754] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#146C43]"
                        >
                          <span>{t('map.openStatePortal')}</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>

                    {/* Applicable Listings (Backend Verified + Curated Portals) */}
                    <div className="mt-4 space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                      {loadingStateRecords ? (
                        <p className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]">
                          Loading verified {selectedRegion.name} opportunities...
                        </p>
                      ) : (
                        stateRecords.map((rec) => (
                          <div
                            key={rec.id}
                            className="rounded-[14px] border border-[#E5DEC9] bg-white p-3 text-xs dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-full bg-[#FEF0D1] px-2 py-0.5 text-[10px] font-bold text-[#123B2A]">
                                {rec.category}
                              </span>
                              <span className="text-[10px] text-[#355E4B] dark:text-[#75B9B3]/80">
                                {rec.applicationDeadline}
                              </span>
                            </div>
                            <p className="mt-1 font-bold text-[#123B2A] dark:text-white">
                              {rec.title}
                            </p>
                            <a
                              href={rec.officialApplicationUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#198754] hover:text-[#146C43] hover:underline dark:text-[#75B9B3]"
                            >
                              <span>{t('tracks.visitSite')}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </div>
                        ))
                      )}

                      {portalsForSelected.slice(0, 6).map((portal) => {
                        const loc = getLocalizedPortal(portal, i18n.language);
                        return (
                          <div
                            key={portal.id}
                            className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] p-3 text-xs dark:border-[#75B9B3]/20 dark:bg-[#0C261B]/70"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold text-[#123B2A]">
                                {portal.category}
                              </span>
                              <span className="text-[10px] font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                                {portal.stateTag || 'All India'}
                              </span>
                            </div>
                            <p className="mt-1 font-bold text-[#123B2A] dark:text-white">
                              {loc.name}
                            </p>
                            <a
                              href={portal.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#198754] hover:text-[#146C43] hover:underline dark:text-[#75B9B3]"
                            >
                              <span>{t('tracks.visitSite')}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/recommendations?type=schemes&state=${encodeURIComponent(selectedRegion.name)}`,
                        )
                      }
                      className="cursor-pointer rounded-[11px] border border-[#E5DEC9] bg-[#FAF8F0] px-2 py-2 text-[11px] font-semibold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                    >
                      State Schemes
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/recommendations?type=scholarships&state=${encodeURIComponent(selectedRegion.name)}`,
                        )
                      }
                      className="cursor-pointer rounded-[11px] border border-[#E5DEC9] bg-[#FAF8F0] px-2 py-2 text-[11px] font-semibold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                    >
                      Scholarships
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/recommendations?type=internships&state=${encodeURIComponent(selectedRegion.name)}`,
                        )
                      }
                      className="cursor-pointer rounded-[11px] border border-[#E5DEC9] bg-[#FAF8F0] px-2 py-2 text-[11px] font-semibold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#E8F5EE] dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
                    >
                      Internships
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCheckForState(selectedRegion.name)}
                    className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#146C43] cursor-pointer"
                  >
                    <span>
                      {t('hero.ctaPrimary')} · {selectedRegion.name}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </motion.aside>
              ) : (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-[24px] border border-dashed border-[#E5DEC9] bg-white/85 p-8 text-center dark:border-[#75B9B3]/25 dark:bg-[#123B2A]/60">
                  <span className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#E8F5EE] text-[#198754]">
                    <MapPin className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-extrabold text-[#123B2A] dark:text-white">
                    {t('map.heading')}
                  </h3>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/80">
                    {t('map.selectPrompt')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0] px-4 py-2 text-xs font-bold text-[#123B2A] hover:bg-[#E8F5EE] dark:bg-[#0C261B] dark:text-[#E8F5EE] cursor-pointer"
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('map.listView')} (28 + 8)</span>
                  </button>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
