import { useMemo, useRef, useState } from 'react';
import TextInput from './TextInput';

const COMMON_COURSES = [
  'B.Tech Computer Science & Engineering',
  'B.Tech Electronics & Communication',
  'B.Tech Mechanical Engineering',
  'B.Tech Civil Engineering',
  'B.Tech Electrical Engineering',
  'B.Tech Information Technology',
  'B.Sc Computer Science',
  'B.Sc Mathematics / Physics / Chemistry',
  'B.Com (Bachelor of Commerce)',
  'BBA (Bachelor of Business Administration)',
  'BA Economics / Political Science / Arts',
  'BCA (Bachelor of Computer Applications)',
  'MCA (Master of Computer Applications)',
  'MBA Finance / Marketing / HR',
  'M.Tech Data Science / AI',
  'MBBS / BAMS / Nursing / Pharmacy',
  'LLB / Integrated Law',
  'Diploma in Computer / Mechanical / Electrical',
  'ITI Electrician / Fitter / Welder / COPA',
  'Science (PCM / PCB)',
  'Commerce / Humanities',
] as const;

interface CourseAutocompleteInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  requiredMark?: boolean;
  hasError?: boolean;
  isValid?: boolean;
}

export default function CourseAutocompleteInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  requiredMark = false,
  hasError = false,
  isValid = false,
}: CourseAutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const blurTimeoutRef = useRef<number | null>(null);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return COMMON_COURSES.slice(0, 6);
    return COMMON_COURSES.filter((item) =>
      item.toLowerCase().includes(q),
    ).slice(0, 6);
  }, [value]);

  return (
    <div className="relative">
      <TextInput
        id={id}
        type="text"
        value={value}
        floatingLabel={label}
        requiredMark={requiredMark}
        hasError={hasError}
        isValid={isValid}
        placeholder={placeholder}
        onFocus={() => {
          if (blurTimeoutRef.current) {
            window.clearTimeout(blurTimeoutRef.current);
          }
          setOpen(true);
        }}
        onBlur={() => {
          blurTimeoutRef.current = window.setTimeout(() => setOpen(false), 150);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
      />

      {open && suggestions.length > 0 && (
        <div className="absolute left-0 right-0 z-20 mt-1.5 overflow-hidden rounded-[16px] border border-[#E5DEC9] bg-white py-1 shadow-lg dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
          <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#198754] dark:text-[#F5A623]">
            Popular courses &amp; trades
          </p>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(suggestion);
                setOpen(false);
              }}
              className="block w-full px-3.5 py-2 text-left text-xs font-medium text-[#123B2A] transition-colors hover:bg-[#FAF8F0] dark:text-[#FAF8F0] dark:hover:bg-[#0C261B] cursor-pointer"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
