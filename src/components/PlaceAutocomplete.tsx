import { useEffect, useId, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import type { PlaceOption } from '../types/commute';
import { searchPlaces } from '../engine/routingService';

interface PlaceAutocompleteProps {
  label: string;
  placeholder: string;
  value: string;
  onSelect: (place: PlaceOption) => void;
  onTextChange: (text: string) => void;
  accentColor?: 'teal' | 'indigo';
}

export function PlaceAutocomplete({
  label,
  placeholder,
  value,
  onSelect,
  onTextChange,
  accentColor = 'teal',
}: PlaceAutocompleteProps) {
  const inputId = useId();
  const listId = useId();
  const [options, setOptions] = useState<PlaceOption[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!isOpen) return;
      const results = await searchPlaces(value);
      if (!cancelled) {
        setOptions(results);
        setActiveIndex(-1);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, isOpen]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const choose = (place: PlaceOption) => {
    onSelect(place);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={inputId}
        className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <MapPin
          className={`pointer-events-none absolute left-3 h-4 w-4 ${
            accentColor === 'teal' ? 'text-teal-500' : 'text-indigo-500'
          }`}
        />
        <input
          id={inputId}
          type="text"
          value={value}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={isOpen && options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onTextChange(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (!isOpen || options.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) => (prev + 1) % options.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) => (prev <= 0 ? options.length - 1 : prev - 1));
            } else if (e.key === 'Enter' && activeIndex >= 0) {
              e.preventDefault();
              choose(options[activeIndex]);
            } else if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pr-9 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-teal-500 focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onTextChange('');
              setIsOpen(true);
            }}
            aria-label={`Șterge ${label}`}
            className="absolute right-2.5 rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && options.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-xl"
        >
          {options.map((opt, idx) => (
            <li key={opt.id} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                onClick={() => choose(opt)}
                className={`flex w-full flex-col rounded-lg px-3 py-2 text-left transition ${
                  idx === activeIndex
                    ? 'bg-teal-500/15 text-teal-600 dark:text-teal-300'
                    : 'hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <span className="text-sm font-medium text-[var(--text-primary)]">{opt.label}</span>
                {opt.subtitle && (
                  <span className="text-xs text-[var(--text-secondary)]">{opt.subtitle}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
