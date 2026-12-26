import { Plus, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import TextInput from './TextInput';

interface SkillsInputProps {
  id: string;
  skills: string[];
  onChange: (nextSkills: string[]) => void;
  hasError?: boolean;
  placeholder?: string;
}

export default function SkillsInput({
  id,
  skills,
  onChange,
  hasError = false,
  placeholder = 'Type a skill (e.g., Python, React, SQL) and press Enter',
}: SkillsInputProps) {
  const [draft, setDraft] = useState('');

  const addSkillsFromString = (raw: string) => {
    const candidates = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (candidates.length === 0) return;

    const existingLower = new Set(skills.map((s) => s.toLowerCase()));
    const additions: string[] = [];

    for (const candidate of candidates) {
      const normalized = candidate.toLowerCase();
      if (!existingLower.has(normalized)) {
        existingLower.add(normalized);
        additions.push(candidate);
      }
    }

    if (additions.length > 0) {
      onChange([...skills, ...additions]);
    }
    setDraft('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addSkillsFromString(draft);
    }
  };

  const removeSkill = (skillToRemove: string) => {
    onChange(skills.filter((skill) => skill !== skillToRemove));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <TextInput
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) addSkillsFromString(draft);
          }}
          hasError={hasError}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => addSkillsFromString(draft)}
          disabled={!draft.trim()}
          className={[
            'inline-flex min-h-[44px] items-center gap-1.5 rounded-[14px] border px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754] focus-visible:ring-offset-2',
            draft.trim()
              ? 'cursor-pointer border-[#198754] bg-[#198754] text-white hover:bg-[#146C43]'
              : 'cursor-not-allowed border-[#E5DEC9] bg-[#FAF8F0] text-[#355E4B]/50 dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-[#FAF8F0]/40',
          ].join(' ')}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Added skills">
          {skills.map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-[#E8F5EE] px-3 py-1 text-xs font-semibold text-[#123B2A] dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-[#FAF8F0]"
            >
              <span>{skill}</span>
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                aria-label={`Remove ${skill}`}
                className="cursor-pointer rounded-full p-0.5 text-[#123B2A] transition-colors hover:bg-[#FDEAE7] dark:text-[#75B9B3]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
