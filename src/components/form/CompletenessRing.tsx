export default function CompletenessRing({
  percentage,
}: {
  percentage: number;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="flex items-center gap-3 rounded-[16px] border border-[#E5DEC9] bg-white px-3.5 py-2 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
      aria-label={`Profile completeness ${clamped} percent`}
    >
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 54 54"
          className="h-12 w-12 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="27"
            cy="27"
            r={radius}
            fill="none"
            stroke="#F5A623"
            strokeOpacity="0.35"
            strokeWidth="5"
          />
          <circle
            cx="27"
            cy="27"
            r={radius}
            fill="none"
            stroke="#198754"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-300 dark:stroke-[#F5A623]"
          />
        </svg>
        <span className="absolute text-[11px] font-extrabold text-[#123B2A] tabular-nums dark:text-white">
          {clamped}%
        </span>
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#123B2A] dark:text-[#75B9B3]">
          Profile completeness
        </p>
        <p className="text-xs font-medium text-[#355E4B] dark:text-[#FAF8F0]/85">
          {clamped >= 80
            ? 'Great detail for accurate matches'
            : 'More details refine your rank'}
        </p>
      </div>
    </div>
  );
}
