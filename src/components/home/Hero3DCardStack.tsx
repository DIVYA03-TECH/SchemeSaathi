import { Award, Briefcase, Wrench } from 'lucide-react';
import { useState, type MouseEvent } from 'react';

interface PreviewCardItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  matchPercent: number;
  depthZ: number;
  offsetX: number;
  offsetY: number;
  floatDelay: string;
  tagBg: string;
  tagText: string;
  icon: typeof Award;
}

const PREVIEW_CARDS: PreviewCardItem[] = [
  {
    id: 'preview-scholarship',
    title: 'Post-Matric Scholarship',
    subtitle: 'National Scholarship Portal · Tuition + Maintenance',
    category: 'Scholarship',
    matchPercent: 96,
    depthZ: 56,
    offsetX: -12,
    offsetY: -8,
    floatDelay: '0s',
    tagBg: 'bg-[#E8F5EE] text-[#123B2A]',
    tagText: 'Rule-verified',
    icon: Award,
  },
  {
    id: 'preview-internship',
    title: 'PM Internship Scheme',
    subtitle: 'Ministry of Corporate Affairs · ₹5,000/mo + Grant',
    category: 'Internship',
    matchPercent: 91,
    depthZ: 28,
    offsetX: 18,
    offsetY: 4,
    floatDelay: '0.8s',
    tagBg: 'bg-[#FDEAE7] text-[#123B2A]',
    tagText: '12 Months Paid',
    icon: Briefcase,
  },
  {
    id: 'preview-apprentice',
    title: 'NATS Apprenticeship',
    subtitle: 'Board of Practical Training · Graduate & Diploma',
    category: 'Apprenticeship',
    matchPercent: 84,
    depthZ: 0,
    offsetX: 4,
    offsetY: 16,
    floatDelay: '1.6s',
    tagBg: 'bg-[#FEF0D1] text-[#123B2A]',
    tagText: 'Govt Certified',
    icon: Wrench,
  },
];

function MatchMiniRing({ percent }: { percent: number }) {
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percent / 100);

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 46 46"
        className="h-12 w-12 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="23"
          cy="23"
          r={radius}
          fill="none"
          stroke="#FFF9EC"
          strokeWidth="4.5"
        />
        <circle
          cx="23"
          cy="23"
          r={radius}
          fill="none"
          stroke="#198754"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span className="absolute text-[11px] font-extrabold text-[#123B2A] tabular-nums">
        {percent}%
      </span>
    </div>
  );
}

export default function Hero3DCardStack() {
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState({ rx: 7, ry: -18 });

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width - 0.5;
    const relY = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: 2 - relY * 8,
      ry: -4 + relX * 10,
    });
  };

  const handleMouseEnter = () => {
    setHovered(true);
    setTilt({ rx: 2, ry: -4 });
  };

  const handleMouseLeave = () => {
    setHovered(false);
    setTilt({ rx: 7, ry: -18 });
  };

  return (
    <div
      className="ss-hero-perspective relative mx-auto w-full max-w-[440px] py-4 select-none"
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      aria-label="Sample SchemeSaathi eligibility match preview cards"
    >
      <div
        className="ss-hero-stack-3d flex flex-col gap-3.5 sm:gap-4"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {PREVIEW_CARDS.map((card, index) => {
          const Icon = card.icon;
          const cardShiftX = hovered ? 0 : card.offsetX;
          const cardZ = hovered ? (2 - index) * 14 : card.depthZ;

          return (
            <div
              key={card.id}
              className="ss-float-card"
              style={{
                animation: `ss-float-card 4.8s ease-in-out ${card.floatDelay} infinite`,
                transformStyle: 'preserve-3d',
              }}
            >
              <div
                className="rounded-[20px] border border-[#E5DEC9] bg-white/96 p-4 text-[#123B2A] shadow-[0_18px_36px_-18px_rgba(18,59,42,0.22)] backdrop-blur-sm transition-all duration-300 hover:border-[#198754]"
                style={{
                  transform: `translate3d(${cardShiftX}px, 0px, ${cardZ}px)`,
                }}
              >
                <div className="flex items-center justify-between gap-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={[
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]',
                        index === 0
                          ? 'bg-[#198754] text-white'
                          : index === 1
                            ? 'bg-[#F3A69A] text-[#123B2A]'
                            : 'bg-[#FEF0D1] text-[#123B2A]',
                      ].join(' ')}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={[
                            'inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                            card.tagBg,
                          ].join(' ')}
                        >
                          {card.category}
                        </span>
                        <span className="text-[11px] font-semibold text-[#123B2A]">
                          {card.tagText}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-display text-sm font-bold text-[#123B2A] sm:text-[15px]">
                        {card.title}
                      </p>
                      <p className="truncate text-xs text-[#355E4B]">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <MatchMiniRing percent={card.matchPercent} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
