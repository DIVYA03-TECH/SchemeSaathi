import { INDIA_REGIONS } from '../../data/indiaStatesData';

const SPOKE_ANGLES = Array.from({ length: 24 }, (_, idx) => idx * 15);

/**
 * Clean SchemeSaathi emblem (saffron sprout & deep green open hands motif).
 */
export function SchemeSaathiLogoMark({
  className = 'h-9 w-9',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <circle cx="24" cy="11" r="4.5" fill="#F59E0B" />
      <path
        d="M24 38 C24 28 24 22 24 18"
        stroke="#198754"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M24 28 C16 27 11 22 9 15 C16 15 21 19 24 26 Z"
        fill="#198754"
      />
      <path
        d="M24 28 C32 27 37 22 39 15 C32 15 27 19 24 26 Z"
        fill="#123B2A"
      />
      <path
        d="M11 31 C14 38 19 41 24 41 C29 41 34 38 37 31"
        stroke="#F58220"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Editorial checklist & verified green shield illustration for the mint-green Eligibility Banner.
 */
export function EligibilityChecklistIllustration({
  className = 'h-24 w-28',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 132 108"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      {/* Subtle Foliage Behind */}
      <path
        d="M26 86 C14 78 10 62 16 48 C24 58 28 70 28 84 Z"
        fill="#198754"
        fillOpacity="0.22"
      />
      <path
        d="M32 88 C24 72 26 56 36 44 C40 56 38 72 34 86 Z"
        fill="#123B2A"
        fillOpacity="0.16"
      />
      {/* Clipboard Body */}
      <rect
        x="30"
        y="16"
        width="62"
        height="76"
        rx="10"
        fill="#FFFFFF"
        stroke="#123B2A"
        strokeWidth="2.5"
      />
      {/* Clipboard Clip */}
      <rect
        x="48"
        y="9"
        width="26"
        height="12"
        rx="5"
        fill="#198754"
        stroke="#123B2A"
        strokeWidth="2"
      />
      <circle cx="61" cy="14" r="2" fill="#FFF9EC" />
      {/* Checklist Rows */}
      {[34, 52, 70].map((y, idx) => (
        <g key={y}>
          <rect
            x="40"
            y={y}
            width="11"
            height="11"
            rx="3"
            fill={idx < 2 ? '#E8F5EE' : '#FEF0D1'}
            stroke="#198754"
            strokeWidth="1.6"
          />
          <path
            d={`M42.5 ${y + 5.5} L44.8 ${y + 8} L49 ${y + 3}`}
            stroke={idx < 2 ? '#198754' : '#F58220'}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="57"
            y1={y + 5.5}
            x2={idx === 1 ? '81' : '84'}
            y2={y + 5.5}
            stroke="#123B2A"
            strokeOpacity="0.45"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      ))}
      {/* Green Verification Shield Badge */}
      <path
        d="M96 52 L114 58 V71 C114 82 106 90 96 94 C86 90 78 82 78 71 V58 L96 52 Z"
        fill="#198754"
        stroke="#FFFFFF"
        strokeWidth="2.5"
      />
      <path
        d="M89 72 L94 77 L104 66"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Geometric 24-spoke Ashoka Chakra decorative watermark.
 * Intended purely as a low-opacity background texture (aria-hidden).
 */
export function AshokaChakraWatermark({
  className = 'h-64 w-64',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <circle
        cx="100"
        cy="100"
        r="88"
        stroke="currentColor"
        strokeWidth="5"
      />
      <circle
        cx="100"
        cy="100"
        r="80"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="100" cy="100" r="16" stroke="currentColor" strokeWidth="4" />
      <circle cx="100" cy="100" r="6" fill="currentColor" />
      {SPOKE_ANGLES.map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const x1 = 100 + Math.cos(rad) * 16;
        const y1 = 100 + Math.sin(rad) * 16;
        const x2 = 100 + Math.cos(rad) * 79;
        const y2 = 100 + Math.sin(rad) * 79;
        const dotRad = ((deg + 7.5) * Math.PI) / 180;
        const dx = 100 + Math.cos(dotRad) * 78;
        const dy = 100 + Math.sin(dotRad) * 78;
        return (
          <g key={deg}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx={dx} cy={dy} r="2.2" fill="currentColor" />
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Tasteful decorative architectural ornament inspired by the Lion Capital of Ashoka,
 * preserving classic symmetry and proportions without official seal text/rings.
 */
export function AshokaLionOrnament({
  className = 'h-12 w-10',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 152"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      {/* Center Lion (Frontal) */}
      <path
        d="M60 12 C48 12 41 21 41 33 C41 44 45 55 46 69 L46 86 L74 86 L74 69 C75 55 79 44 79 33 C79 21 72 12 60 12 Z"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="53.5" cy="28" r="2.2" fill="currentColor" />
      <circle cx="66.5" cy="28" r="2.2" fill="currentColor" />
      <path
        d="M54 36 Q60 41 66 36"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Left Lion (Profile) */}
      <path
        d="M41 24 C29 22 20 29 19 41 C18 48 22 52 27 52 C25 60 27 72 30 86 L44 86"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="29" cy="34" r="2" fill="currentColor" />
      {/* Right Lion (Profile) */}
      <path
        d="M79 24 C91 22 100 29 101 41 C102 48 98 52 93 52 C95 60 93 72 90 86 L76 86"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="91" cy="34" r="2" fill="currentColor" />
      {/* Mane & Paw accents */}
      <path
        d="M48 48 Q60 54 72 48 M49 58 Q60 64 71 58 M50 68 Q60 73 70 68"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Circular Abacus Drum */}
      <rect
        x="22"
        y="86"
        width="76"
        height="26"
        rx="8"
        stroke="currentColor"
        strokeWidth="3"
      />
      {/* Central Dharma Wheel on Abacus */}
      <circle cx="60" cy="99" r="9" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="60" cy="99" r="2.2" fill="currentColor" />
      <path
        d="M60 90 L60 108 M51 99 L69 99 M53.6 92.6 L66.4 105.4 M66.4 92.6 L53.6 105.4"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      {/* Side Relief Motifs on Abacus */}
      <circle cx="37" cy="99" r="4" stroke="currentColor" strokeWidth="2" />
      <circle cx="83" cy="99" r="4" stroke="currentColor" strokeWidth="2" />
      {/* Inverted Bell Lotus Base */}
      <path
        d="M28 112 C24 123 20 130 16 136 L104 136 C100 130 96 123 92 112 Z"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M40 112 L34 136 M52 112 L49 136 M68 112 L71 136 M80 112 L86 136"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

/**
 * Wide Hero Architectural Backdrop inspired by Rashtrapati Bhavan,
 * integrated with flowing Saffron, White, and India Green Tricolour waves
 * and a soft Ashoka Chakra watermark on warm cream.
 */
export function HeroRashtrapatiBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Flowing Saffron, White & Green Tricolour Wave — Subtle Top Accent */}
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-32 w-full opacity-35 sm:h-40 dark:opacity-20"
      >
        <path
          d="M0,38 C320,108 620,-18 960,52 C1180,96 1330,66 1440,34 L1440,0 L0,0 Z"
          fill="#FF9933"
          fillOpacity="0.14"
        />
        <path
          d="M0,58 C340,124 640,4 975,70 C1195,112 1340,84 1440,54 L1440,18 C1325,48 1185,78 960,36 C625,-30 320,90 0,24 Z"
          fill="#FFFFFF"
          fillOpacity="0.45"
        />
        <path
          d="M0,76 C355,138 660,24 990,86 C1205,126 1345,100 1440,72 L1440,48 C1335,78 1190,104 972,62 C645,-2 340,116 0,52 Z"
          fill="#138808"
          fillOpacity="0.12"
        />
      </svg>

      {/* Smaller, Softer 24-Spoke Ashoka Chakra Watermark on Top-Left */}
      <AshokaChakraWatermark className="absolute -left-14 -top-4 h-48 w-48 text-[#000080]/[0.025] sm:-left-6 sm:top-2 sm:h-56 sm:w-56 dark:text-[#75B9B3]/[0.05]" />

      {/* Faint Rashtrapati / Parliament Architectural Silhouette along Bottom Edge */}
      <svg
        viewBox="0 0 1440 380"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[150px] w-full text-[#B3783A] opacity-[0.055] sm:h-[185px] dark:text-[#75B9B3] dark:opacity-[0.05]"
        fill="none"
      >
        {/* Horizon Ground Steps */}
        <line
          x1="0"
          y1="364"
          x2="1440"
          y2="364"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <line
          x1="120"
          y1="348"
          x2="1320"
          y2="348"
          stroke="currentColor"
          strokeWidth="1.5"
        />

        {/* Central Rashtrapati Bhavan Dome, Drum & Lotus Spire */}
        <path
          d="M720 34 L720 56 M712 48 L728 48"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M698 76 C698 60 710 54 720 54 C730 54 742 60 742 76"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M636 146 C636 94 674 74 720 74 C766 74 804 94 804 146 Z"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="2.4"
        />
        {/* Drum Colonnade under the Dome */}
        <rect
          x="616"
          y="146"
          width="208"
          height="58"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="currentColor"
          strokeWidth="2"
        />
        {[636, 660, 684, 708, 732, 756, 780, 804].map((x) => (
          <line
            key={x}
            x1={x}
            y1="150"
            x2={x}
            y2="200"
            stroke="currentColor"
            strokeWidth="2"
          />
        ))}
        {/* Flanking Chhatris */}
        <path
          d="M578 164 C578 144 594 136 604 136 C614 136 626 144 626 164 Z"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <rect
          x="582"
          y="164"
          width="40"
          height="40"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M814 164 C814 144 826 136 836 136 C846 136 862 144 862 164 Z"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <rect
          x="818"
          y="164"
          width="40"
          height="40"
          stroke="currentColor"
          strokeWidth="1.6"
        />

        {/* Wide Horizontal Palace Cornice & Two-Tier Sandstone Facade */}
        <rect
          x="140"
          y="204"
          width="1160"
          height="144"
          fill="currentColor"
          fillOpacity="0.09"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <line
          x1="128"
          y1="216"
          x2="1312"
          y2="216"
          stroke="currentColor"
          strokeWidth="2"
        />
        <line
          x1="140"
          y1="286"
          x2="1300"
          y2="286"
          stroke="currentColor"
          strokeWidth="1.8"
        />

        {/* Central Portico Arch */}
        <rect
          x="674"
          y="222"
          width="92"
          height="126"
          fill="currentColor"
          fillOpacity="0.15"
          stroke="currentColor"
          strokeWidth="2.2"
        />
        <path
          d="M688 348 L688 268 C688 242 752 242 752 268 L752 348"
          stroke="currentColor"
          strokeWidth="2.4"
        />

        {/* Repeating Wing Arches Left & Right */}
        {[
          178, 224, 270, 316, 362, 408, 454, 500, 546, 592, 638, 782, 828, 874,
          920, 966, 1012, 1058, 1104, 1150, 1196, 1242,
        ].map((x) => (
          <g key={x}>
            <rect
              x={x}
              y="228"
              width="14"
              height="18"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d={`M${x} 280 L${x} 260 C${x} 252 ${x + 14} 252 ${x + 14} 260 L${x + 14} 280`}
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d={`M${x - 2} 348 L${x - 2} 308 C${x - 2} 296 ${x + 16} 296 ${x + 16} 308 L${x + 16} 348`}
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </g>
        ))}

        {/* Ceremonial Courtyard Lamps */}
        {[240, 1200].map((x) => (
          <g key={x}>
            <path
              d={`M${x - 10} 364 L${x - 6} 294 L${x + 6} 294 L${x + 10} 364 Z`}
              fill="currentColor"
              fillOpacity="0.22"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <rect
              x={x - 9}
              y="272"
              width="18"
              height="22"
              rx="2"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <path
              d={`M${x - 13} 272 L${x} 256 L${x + 13} 272 Z`}
              fill="currentColor"
              fillOpacity="0.24"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          </g>
        ))}
      </svg>

      {/* Gentle Bottom Tricolour Wave Accent */}
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-10 w-full opacity-65 dark:opacity-35"
      >
        <path
          d="M0,48 C360,12 720,72 1080,34 C1260,14 1370,26 1440,38 L1440,80 L0,80 Z"
          fill="#138808"
          fillOpacity="0.09"
        />
      </svg>
    </div>
  );
}

/**
 * Subtle Saffron, White, and India Green hairline Tricolour accent divider.
 */
export function TricolourDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`mx-auto flex w-full max-w-6xl items-center gap-3 px-4 sm:px-6 lg:px-8 ${className}`}
    >
      <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#E5DEC9] dark:to-[#75B9B3]/25" />
      <div className="flex h-1 w-28 overflow-hidden rounded-full border border-[#E5DEC9]/80 shadow-2xs dark:border-[#75B9B3]/30">
        <span className="flex-1 bg-[#FF9933]" />
        <span className="flex-1 bg-[#FFFFFF]" />
        <span className="flex-1 bg-[#138808]" />
      </div>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#E5DEC9] dark:to-[#75B9B3]/25" />
    </div>
  );
}

/**
 * Faint cartographic India map outline watermark built from verified state/UT paths.
 */
export function FaintIndiaMapWatermark({
  className = 'h-72 w-72',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 600 680"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      {INDIA_REGIONS.map((region) => (
        <path
          key={region.id}
          d={region.path}
          fill="currentColor"
          fillOpacity="0.35"
          stroke="currentColor"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

/**
 * Decorative four-pillar editorial illustration strip inspired by Indian civic architecture
 * representing Agriculture, Healthcare, Education, and Employment.
 */
export function SectorCivicIllustrationsBand() {
  const pillars = [
    {
      title: 'Agriculture & Farmers',
      caption: 'PM-KISAN · Crop Insurance · KCC',
      bgTint: 'bg-[#E8F5EE] dark:bg-[#0C261B]',
      renderArt: () => (
        <svg viewBox="0 0 120 72" aria-hidden="true" className="h-14 w-24">
          <circle cx="90" cy="20" r="10" fill="#F5A623" fillOpacity="0.38" />
          <path
            d="M12 60 Q60 44 108 60"
            stroke="#198754"
            strokeWidth="2.5"
            fill="#198754"
            fillOpacity="0.12"
          />
          <path
            d="M36 58 L36 22 M36 42 L26 34 M36 34 L46 26 M36 26 L27 18"
            stroke="#123B2A"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M62 56 L62 18 M62 40 L52 32 M62 32 L72 24 M62 24 L53 16"
            stroke="#198754"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M84 58 L84 36 C84 30 96 30 96 36 L96 58"
            stroke="#123B2A"
            strokeWidth="2"
            fill="#FEF0D1"
          />
        </svg>
      ),
    },
    {
      title: 'Healthcare & Wellness',
      caption: 'Ayushman Bharat · PMBJP · Maternal Care',
      bgTint: 'bg-[#FDEAE7] dark:bg-[#0C261B]',
      renderArt: () => (
        <svg viewBox="0 0 120 72" aria-hidden="true" className="h-14 w-24">
          <path
            d="M30 60 L30 28 C30 16 90 16 90 28 L90 60 Z"
            fill="#FFFFFF"
            fillOpacity="0.85"
            stroke="#123B2A"
            strokeWidth="2"
          />
          <path
            d="M44 18 C44 10 76 10 76 18"
            fill="#F3A69A"
            fillOpacity="0.55"
            stroke="#123B2A"
            strokeWidth="2"
          />
          <rect
            x="56"
            y="29"
            width="8"
            height="20"
            rx="2"
            fill="#198754"
          />
          <rect
            x="50"
            y="35"
            width="20"
            height="8"
            rx="2"
            fill="#198754"
          />
          <line
            x1="20"
            y1="60"
            x2="100"
            y2="60"
            stroke="#123B2A"
            strokeWidth="2.2"
          />
        </svg>
      ),
    },
    {
      title: 'Education & Scholarships',
      caption: 'NSP Grants · Fellowships · Research',
      bgTint: 'bg-[#FEF0D1] dark:bg-[#0C261B]',
      renderArt: () => (
        <svg viewBox="0 0 120 72" aria-hidden="true" className="h-14 w-24">
          <path
            d="M22 56 L22 30 L98 30 L98 56"
            fill="#FFFFFF"
            fillOpacity="0.8"
            stroke="#123B2A"
            strokeWidth="2"
          />
          <path
            d="M40 30 C40 16 80 16 80 30"
            fill="#F5A623"
            fillOpacity="0.4"
            stroke="#123B2A"
            strokeWidth="2"
          />
          <path
            d="M34 56 L34 36 M50 56 L50 36 M70 56 L70 36 M86 56 L86 36"
            stroke="#123B2A"
            strokeWidth="2"
          />
          <path
            d="M44 48 Q60 40 76 48"
            stroke="#198754"
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
          />
          <line
            x1="16"
            y1="56"
            x2="104"
            y2="56"
            stroke="#123B2A"
            strokeWidth="2.2"
          />
        </svg>
      ),
    },
    {
      title: 'Employment & Skills',
      caption: 'MGNREGA · PMKVY · NAPS / NATS',
      bgTint: 'bg-[#E6F4F2] dark:bg-[#0C261B]',
      renderArt: () => (
        <svg viewBox="0 0 120 72" aria-hidden="true" className="h-14 w-24">
          <circle
            cx="42"
            cy="36"
            r="14"
            fill="#75B9B3"
            fillOpacity="0.45"
            stroke="#123B2A"
            strokeWidth="2"
          />
          <circle cx="42" cy="36" r="5" fill="#FFF9EC" stroke="#123B2A" strokeWidth="1.8" />
          <path
            d="M66 56 L66 42 L78 42 L78 30 L92 30 L92 20 L102 20 L102 56 Z"
            fill="#198754"
            fillOpacity="0.24"
            stroke="#123B2A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line
            x1="18"
            y1="56"
            x2="106"
            y2="56"
            stroke="#123B2A"
            strokeWidth="2.2"
          />
        </svg>
      ),
    },
  ] as const;

  return (
    <div
      aria-label="Government welfare visual themes: Agriculture, Healthcare, Education, Employment"
      className="mt-7 grid grid-cols-2 gap-3.5 lg:grid-cols-4"
    >
      {pillars.map((item) => (
        <div
          key={item.title}
          className={`flex items-center gap-3 rounded-[18px] border border-[#E5DEC9] ${item.bgTint} px-4 py-3 shadow-2xs dark:border-[#75B9B3]/25`}
        >
          <div className="shrink-0">{item.renderArt()}</div>
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#123B2A] dark:text-white">
              {item.title}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-medium text-[#355E4B] dark:text-[#75B9B3]">
              {item.caption}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
