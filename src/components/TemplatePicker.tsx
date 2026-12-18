import { Check, LayoutTemplate, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { createTemplateSamples } from '../data/demo';
import { TEMPLATE_INFO } from '../lib/style';
import { cn } from '../lib/utils';
import { SLIDE_TYPES, type ProjectSettings, type SlideType } from '../types/project';
import { ScaledSlide } from './slides/ScaledSlide';
import { Modal } from './ui/Modal';

interface TemplatePickerProps {
  open: boolean;
  settings: ProjectSettings;
  projectName: string;
  onClose: () => void;
  onAdd: (type: SlideType) => void;
}

/** "Add slide" gallery: choose one of the five templates with a live sample preview. */
export function TemplatePicker({ open, settings, projectName, onClose, onAdd }: TemplatePickerProps) {
  const [selected, setSelected] = useState<SlideType>('showcase');
  const samples = useMemo(() => createTemplateSamples(), []);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a slide"
      subtitle="Pick a layout. It is appended to the end of the carousel with editable placeholder content — every field stays live in the inspector."
      icon={<LayoutTemplate size={19} />}
      widthClass="max-w-[1180px]"
      footer={
        <>
          <span className="mr-auto hidden text-[11.5px] text-slate-500 sm:block">
            New slides use your project year, brand name and accent color.
          </span>
          <button type="button" className="btn btn-subtle btn-lg" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-accent btn-lg"
            onClick={() => onAdd(selected)}
          >
            <Plus size={15} strokeWidth={2.4} />
            Add {TEMPLATE_INFO[selected].label} slide
          </button>
        </>
      }
    >
      <div
        role="radiogroup"
        aria-label="Slide templates"
        className="grid grid-cols-2 gap-4 p-6 md:grid-cols-3 lg:grid-cols-5"
      >
        {SLIDE_TYPES.map((type, index) => {
          const info = TEMPLATE_INFO[type];
          const active = selected === type;
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${info.label} template — ${info.description}`}
              onClick={() => setSelected(type)}
              onDoubleClick={() => onAdd(type)}
              className={cn(
                'group relative flex flex-col rounded-2xl border p-2 text-left transition-all duration-150',
                active
                  ? 'border-accent/70 bg-accent/[0.08] shadow-[0_18px_44px_-24px_rgb(var(--accent-rgb)),inset_0_1px_0_rgba(255,255,255,0.06)]'
                  : 'border-white/[0.075] bg-white/[0.022] hover:-translate-y-0.5 hover:border-white/[0.17] hover:bg-white/[0.045]',
              )}
            >
              <div className="relative overflow-hidden rounded-xl border border-white/[0.07] shadow-[0_18px_36px_-22px_rgba(0,0,0,0.95)]">
                <ScaledSlide
                  slide={samples[type]}
                  settings={settings}
                  projectName={projectName}
                  index={index}
                  total={SLIDE_TYPES.length}
                />
                <span
                  className={cn(
                    'absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border transition-all duration-150',
                    active
                      ? 'border-accent bg-accent text-white shadow-[0_6px_16px_-4px_rgb(var(--accent-rgb))]'
                      : 'border-white/20 bg-black/45 text-transparent backdrop-blur-sm group-hover:border-white/40',
                  )}
                  aria-hidden="true"
                >
                  {active ? <Check size={13} strokeWidth={3} /> : <Plus size={13} strokeWidth={2.6} />}
                </span>
              </div>

              <div className="px-1.5 pb-1.5 pt-3">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[10px] font-bold tabular-nums tracking-[0.08em]"
                    style={{ color: active ? 'rgb(var(--accent-rgb))' : 'rgba(100,116,139,0.9)' }}
                  >
                    {info.number}
                  </span>
                  <span className="truncate text-[9.5px] font-bold uppercase tracking-[0.13em] text-slate-500">
                    {info.eyebrow}
                  </span>
                </div>
                <div className="mt-1 truncate text-[13.5px] font-semibold tracking-[-0.01em] text-slate-100">
                  {info.label}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                  {info.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
