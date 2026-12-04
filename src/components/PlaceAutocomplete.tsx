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
  hideLabel?: boolean;
}

export function PlaceAutocomplete({
  label,
  placeholder,
  value,
  onSelect,
  onTextChange,
  accentColor = 'teal',
  hideLabel = false,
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
        className={hideLabel ? 'visually-hidden' : 'mb-1.5 block text-xs font-medium text-[var(--muted)]'}
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <MapPin
          className={`pointer-events-none absolute left-3.5 h-4 w-4 ${
            accentColor === 'teal' ? 'text-[var(--brand)]' : 'text-[var(--relay)]'
          }`}
        />
        <input
          id={inputId}
          name={inputId}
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
          className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--card)] py-2.5 pr-9 pl-10 text-sm font-medium text-[var(--ink)] placeholder:font-normal placeholder:text-[var(--muted)] transition focus:border-[var(--relay)] focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onTextChange('');
              setIsOpen(true);
            }}
            aria-label={`Șterge ${label}`}
            className="absolute right-2.5 rounded-md p-1 text-[var(--muted)] hover:bg-[var(--subtle)] hover:text-[var(--ink)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && options.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--card)] p-1 shadow-xl"
        >
          {options.map((opt, idx) => (
            <li key={opt.id} role="option" aria-selected={idx === activeIndex}>
              <button
                type="button"
                onClick={() => choose(opt)}
                className={`flex w-full flex-col rounded-lg px-3 py-2 text-left transition ${
                  idx === activeIndex
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
                    : 'hover:bg-[var(--subtle)]'
                }`}
              >
                <span className="text-sm font-medium text-[var(--ink)]">{opt.label}</span>
                {opt.subtitle && (
                  <span className="text-xs text-[var(--muted)]">{opt.subtitle}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
