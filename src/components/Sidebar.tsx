import { Copy, GripVertical, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useState, type DragEvent, type KeyboardEvent } from 'react';
import { canvasMetricsOf } from '../lib/canvas';
import {
  ACCENT_PRESETS,
  normalizeHexColor,
  TEMPLATE_INFO,
} from '../lib/style';
import {
  BODY_FONTS,
  HEADLINE_FONTS,
  type BodyFont,
  type HeadlineFont,
} from '../lib/typography';
import { cn, padIndex, slideLabel, slideSecondary } from '../lib/utils';
import type { Project, ProjectSettings, Slide } from '../types/project';
import { ScaledSlide } from './slides/ScaledSlide';
import { TextInput } from './ui/fields';

interface SidebarProps {
  project: Project;
  selectedId: string;
  onSelect: (id: string) => void;
  onOpenAddSlide: () => void;
  onReorder: (draggedId: string, targetId: string) => void;
  onMoveSlide: (id: string, delta: number) => void;
  onDuplicateSlide: (id: string) => void;
  onDeleteSlide: (id: string) => void;
  onSettingsChange: (patch: Partial<ProjectSettings>) => void;
}

interface FontChoice {
  family: string;
  label: string;
  vibe: string;
  stack: string;
  weight?: number;
}

interface FontPickerProps {
  label: string;
  hint: string;
  kind: 'headline' | 'body';
  options: readonly FontChoice[];
  value: string;
  onChange: (family: string) => void;
}

/** Compact radio grid that previews each bundled font in its own typeface. */
function FontPicker({ label, hint, kind, options, value, onChange }: FontPickerProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="field-label">{label}</span>
        <span className="text-[10px] text-slate-500">{hint}</span>
      </div>
      <div
        role="radiogroup"
        aria-label={`${label} picker`}
        data-font-picker={kind}
        className="mt-2 grid grid-cols-2 gap-1.5"
      >
        {options.map((option) => {
          const selected = option.family === value;
          return (
            <button
              key={option.family}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${label} ${option.family}`}
              title={`${option.label} - ${option.vibe}`}
              data-font-family={option.family}
              onClick={() => onChange(option.family)}
              className={cn(
                'flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-all duration-150',
                selected
                  ? 'border-accent/70 bg-accent/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                  : 'border-white/[0.08] bg-white/[0.025] text-slate-300 hover:border-white/[0.18] hover:bg-white/[0.05]',
              )}
            >
              <span
                aria-hidden="true"
                className="w-6 shrink-0 text-center text-[17px] leading-none"
                style={{ fontFamily: option.stack, fontWeight: option.weight ?? 600 }}
              >
                Aa
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[10.5px] font-semibold leading-tight">
                  {option.label}
                </span>
                <span className="mt-0.5 block truncate text-[8px] font-medium uppercase leading-tight tracking-[0.06em] opacity-60">
                  {option.vibe}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Sidebar({
  project,
  selectedId,
  onSelect,
  onOpenAddSlide,
  onReorder,
  onMoveSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onSettingsChange,
}: SidebarProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const { settings, slides } = project;
  const accent = settings.accentColor;
  const canvasDimensions = canvasMetricsOf(settings).preset.dimensions;

  const handleDragStart = (event: DragEvent<HTMLDivElement>, slideId: string) => {
    if ((event.target as HTMLElement).closest('[data-no-drag]')) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', slideId);
    setDraggedId(slideId);
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    event.preventDefault();
    if (draggedId && draggedId !== targetId) {
      onReorder(draggedId, targetId);
    }
  };

  const handleCardKeyDown = (event: KeyboardEvent<HTMLDivElement>, slide: Slide) => {
    if (!event.altKey) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      onMoveSlide(slide.id, -1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      onMoveSlide(slide.id, 1);
    } else if (event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      onDuplicateSlide(slide.id);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onDeleteSlide(slide.id);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      onSelect(slide.id);
    }
  };

  return (
    <aside
      className="panel-surface relative z-20 flex w-[302px] shrink-0 flex-col border-r border-white/[0.06] max-[1320px]:w-[268px]"
      aria-label="Slide deck and project settings"
    >
      {/* Deck header */}
      <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-slate-200">
              Slide deck
            </span>
            <span className="rounded-full border border-white/[0.07] bg-white/[0.045] px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-400">
              {slides.length}
            </span>
          </div>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500">
            Drag to reorder · Alt+↑↓ on a card
          </p>
        </div>
        <button
          type="button"
          className="btn btn-accent btn-sm shrink-0 !h-[34px] !px-3"
          onClick={onOpenAddSlide}
          title="Add a slide from a template"
        >
          <Plus size={14} strokeWidth={2.4} />
          Add slide
        </button>
      </div>

      {/* Reorderable thumbnails */}
      <div className="studio-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {slides.map((slide, index) => {
          const active = slide.id === selectedId;
          const dragging = draggedId === slide.id;
          const info = TEMPLATE_INFO[slide.type];
          return (
            <div
              key={slide.id}
              draggable
              onDragStart={(event) => handleDragStart(event, slide.id)}
              onDragEnter={(event) => handleDragEnter(event, slide.id)}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDraggedId(null);
              }}
              onDragEnd={() => setDraggedId(null)}
              onKeyDown={(event) => handleCardKeyDown(event, slide)}
              className={cn(
                'group relative mb-1.5 flex items-center gap-1.5 rounded-xl border py-2 pl-0.5 pr-1.5 transition-all duration-150',
                active
                  ? 'border-accent/55 bg-accent/[0.085] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_12px_28px_-18px_rgb(var(--accent-rgb))]'
                  : 'border-transparent hover:border-white/[0.075] hover:bg-white/[0.032]',
                dragging && 'border-accent/70 bg-accent/[0.12] opacity-60',
              )}
              data-slide-card={slide.id}
            >
              <span
                className="flex h-9 w-[18px] shrink-0 cursor-grab items-center justify-center text-slate-600 transition group-hover:text-slate-400 active:cursor-grabbing"
                title="Drag to reorder"
                aria-hidden="true"
              >
                <GripVertical size={14} />
              </span>

              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5 text-left"
                onClick={() => onSelect(slide.id)}
                aria-label={`Select slide ${index + 1}: ${info.label} — ${slideLabel(slide)}`}
                aria-current={active ? 'true' : undefined}
              >
                <span
                  className={cn(
                    'relative block w-[52px] shrink-0 overflow-hidden rounded-md border bg-ink-900 shadow-[0_8px_18px_rgba(0,0,0,0.45)]',
                    active ? 'border-white/20' : 'border-white/[0.08]',
                  )}
                >
                  <ScaledSlide
                    slide={slide}
                    settings={settings}
                    projectName={project.name}
                    index={index}
                    total={slides.length}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[9.5px] font-bold tabular-nums tracking-[0.04em] text-slate-500">
                      {padIndex(index + 1)}
                    </span>
                    <span
                      className="truncate text-[9.5px] font-bold uppercase tracking-[0.11em]"
                      style={{ color: active ? accent : 'rgba(148,163,184,0.72)' }}
                    >
                      {info.label}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-[12.5px] font-semibold leading-tight text-slate-100">
                    {slideLabel(slide)}
                  </span>
                  <span className="mt-1 block truncate text-[10.5px] leading-tight text-slate-500">
                    {slideSecondary(slide)}
                  </span>
                </span>
              </button>

              <div
                data-no-drag
                className={cn(
                  'flex shrink-0 flex-col gap-0.5 transition-opacity duration-150',
                  active
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
                )}
              >
                <button
                  type="button"
                  className="icon-btn !h-6 !w-6 !rounded-md"
                  title="Duplicate slide"
                  aria-label={`Duplicate slide ${index + 1}`}
                  onClick={() => onDuplicateSlide(slide.id)}
                >
                  <Copy size={12} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-danger !h-6 !w-6 !rounded-md"
                  title={slides.length <= 1 ? 'A project needs at least one slide' : 'Delete slide'}
                  aria-label={`Delete slide ${index + 1}`}
                  disabled={slides.length <= 1}
                  onClick={() => onDeleteSlide(slide.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          );
        })}
        <div className="px-2 pb-1 pt-2 text-center text-[10px] leading-relaxed text-slate-600">
          Slides export in this order · {canvasDimensions} each
        </div>
      </div>

      {/* Global project settings */}
      <div className="studio-scroll glass-highlight max-h-[72%] shrink-0 overflow-y-auto border-t border-white/[0.06] bg-white/[0.018] px-4 pb-4 pt-3.5">
        <div className="mb-3 flex items-center gap-2">
          <SlidersHorizontal size={13} className="text-accent" />
          <span className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-slate-300">
            Project settings
          </span>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-[minmax(0,1fr)_72px] gap-2">
            <label className="block min-w-0">
              <span className="field-label">Brand name</span>
              <TextInput
                className="!mt-1.5 !min-h-[34px] !py-1.5"
                value={settings.brandName}
                maxLength={48}
                spellCheck={false}
                placeholder="THE ALBUMS COLLECTOR"
                onChange={(event) => onSettingsChange({ brandName: event.target.value.toUpperCase() })}
              />
            </label>
            <label className="block min-w-0">
              <span className="field-label">Year</span>
              <TextInput
                className="!mt-1.5 !min-h-[34px] !py-1.5 text-center font-bold tabular-nums"
                value={settings.year}
                maxLength={12}
                spellCheck={false}
                placeholder="Optional"
                title="Leave blank to hide the year from slides"
                onChange={(event) => onSettingsChange({ year: event.target.value })}
              />
            </label>
          </div>

          <FontPicker
            label="Headline font"
            hint="Titles, kickers & ranks"
            kind="headline"
            options={HEADLINE_FONTS}
            value={settings.headlineFont}
            onChange={(family) => onSettingsChange({ headlineFont: family as HeadlineFont })}
          />

          <FontPicker
            label="Body font"
            hint="Copy, metadata & UI"
            kind="body"
            options={BODY_FONTS}
            value={settings.bodyFont}
            onChange={(family) => onSettingsChange({ bodyFont: family as BodyFont })}
          />

          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="field-label">Accent color</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-slate-500">
                {accent}
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected = accent === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-label={`Use ${preset.name} accent color`}
                    aria-pressed={selected}
                    title={preset.name}
                    className={cn(
                      'h-[22px] w-[22px] rounded-full border border-white/20 transition-transform hover:scale-110',
                      selected && 'accent-swatch-check',
                    )}
                    style={{ backgroundColor: preset.value, color: preset.value }}
                    onClick={() => onSettingsChange({ accentColor: preset.value })}
                  />
                );
              })}
              <label
                className="relative flex h-[22px] w-[22px] cursor-pointer items-center justify-center overflow-hidden rounded-full border border-white/25 transition-transform hover:scale-110"
                title="Custom accent color"
                style={{
                  background:
                    'conic-gradient(from 0deg, #ff5f6d, #ffc371, #47d18c, #35c2ff, #6c5ce7, #e056fd, #ff5f6d)',
                }}
              >
                <input
                  type="color"
                  aria-label="Custom accent color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  value={accent}
                  onChange={(event) =>
                    onSettingsChange({ accentColor: normalizeHexColor(event.target.value) })
                  }
                />
                {ACCENT_PRESETS.some((preset) => preset.value === accent) ? (
                  <Plus size={11} className="pointer-events-none text-white drop-shadow" />
                ) : (
                  <span
                    className="pointer-events-none h-3.5 w-3.5 rounded-full border-2 border-[#0D0F16]"
                    style={{ backgroundColor: accent }}
                  />
                )}
              </label>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
