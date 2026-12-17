import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  CSSProperties,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { clamp, cn } from '../../lib/utils';

interface FieldProps {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, hint, children, className }: FieldProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="field-label">{label}</span>
        {hint ? <span className="text-right text-[10.5px] text-slate-500">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

type TextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> & { className?: string };

export function TextInput({ className, ...props }: TextInputProps) {
  return <input {...props} className={cn('field-input', className)} />;
}

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> & {
  className?: string;
};

export function TextArea({ className, rows = 3, ...props }: TextAreaProps) {
  return <textarea {...props} rows={rows} className={cn('field-input', className)} />;
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> & { className?: string };

export function Select({ className, children, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select {...props} className={cn('field-input', className)}>
        {children}
      </select>
      <ChevronDown
        size={14}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
      />
    </div>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

/** Accessible switch row used for backdrop watermark settings. */
export function Toggle({ checked, onChange, label, description }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 text-left"
    >
      <span className="min-w-0">
        <span className="block text-[12.5px] font-semibold leading-snug text-slate-100">{label}</span>
        {description ? (
          <span className="mt-1 block text-[11px] leading-relaxed text-slate-500">{description}</span>
        ) : null}
      </span>
      <span
        className={cn(
          'relative h-[22px] w-[38px] shrink-0 rounded-full border transition-colors duration-150',
          checked ? 'border-accent/70 bg-accent' : 'border-white/10 bg-white/10',
        )}
      >
        <span
          className={cn(
            'absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-all duration-150',
            checked ? 'left-[18px]' : 'left-[3px]',
          )}
        />
      </span>
    </button>
  );
}

interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (value: number) => void;
  hint?: string;
}

function rangeFill(value: number, min: number, max: number): string {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return `${clamp(percent, 0, 100)}%`;
}

/** Labelled slider with a readout pill; used for watermark opacity. */
export function RangeField({ label, value, min, max, step = 0.01, display, onChange, hint }: RangeFieldProps) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="field-label">
          {label}
          {hint ? <span className="ml-2 font-medium normal-case tracking-normal text-slate-500">{hint}</span> : null}
        </span>
        <span className="rounded-md border border-white/[0.06] bg-white/[0.04] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-300">
          {display}
        </span>
      </div>
      <input
        type="range"
        className="studio-range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ '--range-fill': rangeFill(value, min, max) } as CSSProperties}
      />
    </div>
  );
}

interface ScoreFieldProps {
  value: number;
  onChange: (value: number) => void;
}

/** Projection score control: slider plus compact numeric input, constrained to 1–100. */
export function ScoreField({ value, onChange }: ScoreFieldProps) {
  const [draft, setDraft] = useState(String(value));

  // Keep the draft in sync when the slider, another field, or a slide switch changes the value.
  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const update = (next: number) => {
    if (!Number.isFinite(next)) return;
    onChange(clamp(Math.round(next), 1, 100));
  };

  const handleDraftChange = (raw: string) => {
    setDraft(raw);
    // Let the field sit empty (or temporarily out of range) while typing; commit only real numbers.
    if (raw.trim() === '') return;
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) update(parsed);
  };

  const handleDraftBlur = () => {
    const parsed = Number(draft);
    const next =
      draft.trim() === '' || !Number.isFinite(parsed) ? value : clamp(Math.round(parsed), 1, 100);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="field-label">Projection score</span>
        <span className="text-[10.5px] text-slate-500">1–100 · drives the pill color</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          className="studio-range min-w-0 flex-1"
          aria-label="Projection score slider"
          min={1}
          max={100}
          step={1}
          value={value}
          onChange={(event) => update(Number(event.target.value))}
          style={{ '--range-fill': rangeFill(value, 1, 100) } as CSSProperties}
        />
        <input
          type="number"
          className="field-input score-input !min-h-[34px] w-[64px] shrink-0 px-2 py-1 text-center font-bold tabular-nums"
          aria-label="Projection score"
          min={1}
          max={100}
          step={1}
          value={draft}
          onChange={(event) => handleDraftChange(event.target.value)}
          onBlur={handleDraftBlur}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </div>
    </div>
  );
}
