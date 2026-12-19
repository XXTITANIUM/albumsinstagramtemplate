import { ChevronDown, ChevronUp, Disc3, Info, Plus, Trash2 } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { createTop5Item } from '../lib/factories';
import { isVideoSrc } from '../lib/media';
import { TEMPLATE_INFO } from '../lib/style';
import { cn, padIndex } from '../lib/utils';
import {
  HYPE_LEVELS,
  type CoverSlide,
  type EditorialSlide,
  type FeaturedSlide,
  type HypeLevel,
  type ShowcaseSlide,
  type Slide,
  type Top5Item,
  type Top5Slide,
} from '../types/project';
import { ImageDropzone } from './ui/ImageDropzone';
import { Field, RangeField, ScoreField, Select, TextArea, TextInput, Toggle } from './ui/fields';

interface InspectorProps {
  slide: Slide | undefined;
  index: number;
  total: number;
  onChange: (next: Slide) => void;
  onError: (message: string) => void;
}

const headlineTextareaStyle: CSSProperties = {
  fontFamily: 'Anton, Impact, "Arial Narrow", sans-serif',
  fontSize: 19,
  lineHeight: 1.2,
  letterSpacing: '0.01em',
  textTransform: 'uppercase',
};

function InspectorSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="border-b border-white/[0.06] pb-5 last:border-b-0 last:pb-1 [&+&]:pt-5">
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-300">{title}</h3>
        {hint ? <span className="text-right text-[10.5px] text-slate-500">{hint}</span> : null}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

interface WatermarkControlProps {
  value: number;
  defaultValue: number;
  label: string;
  description: string;
  onChange: (value: number) => void;
}

function WatermarkControl({ value, defaultValue, label, description, onChange }: WatermarkControlProps) {
  const enabled = value > 0;
  return (
    <div className="space-y-4 rounded-xl border border-white/[0.07] bg-white/[0.022] p-3.5">
      <Toggle
        checked={enabled}
        label={label}
        description={description}
        onChange={(next) => onChange(next ? defaultValue : 0)}
      />
      {enabled ? (
        <RangeField
          label="Watermark opacity"
          value={value}
          min={0.04}
          max={0.38}
          step={0.01}
          display={`${Math.round(value * 100)}%`}
          onChange={onChange}
        />
      ) : null}
    </div>
  );
}

interface VideoSoundControlProps {
  sound: boolean;
  volume: number;
  onChange: (patch: { videoSound?: boolean; videoVolume?: number }) => void;
}

/** Per-slide audio controls shown when the backdrop field holds a video. */
function VideoSoundControl({ sound, volume, onChange }: VideoSoundControlProps) {
  return (
    <div className="space-y-4 rounded-xl border border-white/[0.07] bg-white/[0.022] p-3.5">
      <Toggle
        checked={sound}
        label="Play video with sound"
        description="Unmutes this slide's looping video in the live workspace preview and in MP4 exports. Thumbnails, template previews and PNG exports stay silent."
        onChange={(videoSound) => onChange({ videoSound })}
      />
      {sound ? (
        <RangeField
          label="Video volume"
          value={volume}
          min={0}
          max={1}
          step={0.05}
          display={`${Math.round(volume * 100)}%`}
          onChange={(next) => onChange({ videoVolume: Math.round(next * 100) / 100 })}
        />
      ) : null}
    </div>
  );
}

function hintText(text: string) {
  return <p className="text-[11px] leading-relaxed text-slate-500">{text}</p>;
}

function CoverEditor({
  slide,
  onChange,
  onError,
}: {
  slide: CoverSlide;
  onChange: (next: CoverSlide) => void;
  onError: (message: string) => void;
}) {
  const opacity = slide.watermarkOpacity ?? 0.26;
  return (
    <>
      <InspectorSection title="Headline">
        <Field label="Cover headline" hint="One line per row · auto-fits">
          <TextArea
            rows={4}
            value={slide.headline}
            maxLength={400}
            spellCheck={false}
            placeholder={'THE BEST\nROCK\nALBUMS\nOF THE YEAR'}
            style={headlineTextareaStyle}
            onChange={(event) => onChange({ ...slide, headline: event.target.value })}
          />
        </Field>
        {hintText('Extra or longer rows shrink automatically so the headline always fits the 1080 × 1080 canvas.')}
      </InspectorSection>

      <InspectorSection title="Background">
        <ImageDropzone
          variant="wide"
          allowVideo
          title={slide.backgroundImage ? 'Replace backdrop photo or video' : 'Drop a backdrop photo or video'}
          description="Optional · photo or video shown dimmed behind the headline"
          value={slide.backgroundImage}
          onChange={(backgroundImage) => onChange({ ...slide, backgroundImage })}
          onError={onError}
        />
        {isVideoSrc(slide.backgroundImage) ? (
          <VideoSoundControl
            sound={Boolean(slide.videoSound)}
            volume={slide.videoVolume ?? 1}
            onChange={(patch) => onChange({ ...slide, ...patch })}
          />
        ) : null}
        {slide.backgroundImage ? (
          <RangeField
            label="Backdrop opacity"
            value={opacity}
            min={0.04}
            max={0.5}
            step={0.01}
            display={`${Math.round(opacity * 100)}%`}
            onChange={(watermarkOpacity) => onChange({ ...slide, watermarkOpacity })}
          />
        ) : (
          hintText('With no photo or video, the cover uses the dark arc-glow template with soft purple light in the top-right corner.')
        )}
      </InspectorSection>
    </>
  );
}

function ShowcaseEditor({
  slide,
  onChange,
  onError,
}: {
  slide: ShowcaseSlide;
  onChange: (next: ShowcaseSlide) => void;
  onError: (message: string) => void;
}) {
  return (
    <>
      <InspectorSection title="Artwork">
        <ImageDropzone
          title={slide.coverImage ? 'Replace album cover' : 'Drop album cover or click to browse'}
          description="Square artwork works best · PNG, JPG, WEBP or SVG"
          value={slide.coverImage}
          onChange={(coverImage) => onChange({ ...slide, coverImage })}
          onError={onError}
        />
      </InspectorSection>

      <InspectorSection title="Billing">
        <Field label="Album title">
          <TextInput
            value={slide.title}
            maxLength={140}
            placeholder="American Football"
            onChange={(event) => onChange({ ...slide, title: event.target.value })}
          />
        </Field>
        <Field label="Artist name" hint="Shown uppercase">
          <TextInput
            value={slide.artist}
            maxLength={120}
            spellCheck={false}
            placeholder="AMERICAN FOOTBALL"
            onChange={(event) => onChange({ ...slide, artist: event.target.value.toUpperCase() })}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="Backdrop">
        <ImageDropzone
          variant="wide"
          allowVideo
          title={slide.backgroundImage ? 'Replace backdrop image or video' : 'Use a custom backdrop image or video'}
          description="Optional · photo or video; defaults to a blurred copy of the album cover"
          value={slide.backgroundImage}
          onChange={(backgroundImage) => onChange({ ...slide, backgroundImage })}
          onError={onError}
        />
        {isVideoSrc(slide.backgroundImage) ? (
          <VideoSoundControl
            sound={Boolean(slide.videoSound)}
            volume={slide.videoVolume ?? 1}
            onChange={(patch) => onChange({ ...slide, ...patch })}
          />
        ) : null}
        <WatermarkControl
          value={slide.watermarkOpacity ?? 0.16}
          defaultValue={0.16}
          label="Blurred cover watermark"
          description="Oversized, blurred backdrop filling the canvas behind the cover."
          onChange={(watermarkOpacity) => onChange({ ...slide, watermarkOpacity })}
        />
      </InspectorSection>
    </>
  );
}

function EditorialEditor({
  slide,
  onChange,
  onError,
}: {
  slide: EditorialSlide;
  onChange: (next: EditorialSlide) => void;
  onError: (message: string) => void;
}) {
  return (
    <>
      <InspectorSection title="Photo">
        <ImageDropzone
          variant="wide"
          allowVideo
          title={slide.backgroundImage ? 'Replace editorial photo or video' : 'Drop a portrait or editorial photo or video'}
          description="Full-bleed background · photo or video"
          value={slide.backgroundImage}
          onChange={(backgroundImage) => onChange({ ...slide, backgroundImage })}
          onError={onError}
        />
        {isVideoSrc(slide.backgroundImage) ? (
          <VideoSoundControl
            sound={Boolean(slide.videoSound)}
            volume={slide.videoVolume ?? 1}
            onChange={(patch) => onChange({ ...slide, ...patch })}
          />
        ) : null}
      </InspectorSection>

      <InspectorSection title="Story">
        <Field label="Date line" hint="Small label above the headline">
          <TextInput
            value={slide.dateLabel}
            maxLength={100}
            placeholder="WEEK 49 · FRIDAY, DECEMBER 4"
            onChange={(event) => onChange({ ...slide, dateLabel: event.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Headline" hint="One line per row · auto-fits">
          <TextArea
            rows={3}
            value={slide.headline}
            maxLength={400}
            spellCheck={false}
            placeholder={'NEW ALBUMS\nOUT TODAY'}
            style={headlineTextareaStyle}
            onChange={(event) => onChange({ ...slide, headline: event.target.value })}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="Footer branding">
        {hintText('The footer uses your project Brand name and highlights ALBUMS in the accent color. Edit it under Project settings in the left sidebar.')}
      </InspectorSection>
    </>
  );
}

function FeaturedEditor({
  slide,
  onChange,
  onError,
}: {
  slide: FeaturedSlide;
  onChange: (next: FeaturedSlide) => void;
  onError: (message: string) => void;
}) {
  return (
    <>
      <InspectorSection title="Photos">
        <ImageDropzone
          variant="wide"
          allowVideo
          title={slide.backgroundImage ? 'Replace band photo or video' : 'Drop a band or artist photo or video'}
          description="Full-bleed hero · photo or video, rendered in monochrome"
          value={slide.backgroundImage}
          onChange={(backgroundImage) => onChange({ ...slide, backgroundImage })}
          onError={onError}
        />
        {isVideoSrc(slide.backgroundImage) ? (
          <VideoSoundControl
            sound={Boolean(slide.videoSound)}
            volume={slide.videoVolume ?? 1}
            onChange={(patch) => onChange({ ...slide, ...patch })}
          />
        ) : null}
        <ImageDropzone
          title={slide.coverImage ? 'Replace cover thumbnail' : 'Drop the cover thumbnail'}
          description="Shown bottom-left with a thin white border"
          value={slide.coverImage}
          onChange={(coverImage) => onChange({ ...slide, coverImage })}
          onError={onError}
        />
      </InspectorSection>

      <InspectorSection title="Billing">
        <Field label="Artist name">
          <TextInput
            value={slide.artist}
            maxLength={120}
            spellCheck={false}
            placeholder="LUMEN PARK"
            onChange={(event) => onChange({ ...slide, artist: event.target.value.toUpperCase() })}
          />
        </Field>
        <Field label="Album title">
          <TextInput
            value={slide.title}
            maxLength={140}
            placeholder="Neon Weather"
            onChange={(event) => onChange({ ...slide, title: event.target.value })}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="Metadata">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Genre">
            <TextInput
              value={slide.genre}
              maxLength={40}
              placeholder="SYNTH ROCK"
              onChange={(event) => onChange({ ...slide, genre: event.target.value.toUpperCase() })}
            />
          </Field>
          <Field label="Country">
            <TextInput
              value={slide.country}
              maxLength={40}
              placeholder="AUSTRALIA"
              onChange={(event) => onChange({ ...slide, country: event.target.value.toUpperCase() })}
            />
          </Field>
        </div>
        <Field label="Hype level" hint="Colored pill">
          <Select
            value={slide.hype}
            aria-label="Hype level"
            onChange={(event) => onChange({ ...slide, hype: event.target.value as HypeLevel })}
          >
            {HYPE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </Select>
        </Field>
        <ScoreField
          value={slide.projection}
          onChange={(projection) => onChange({ ...slide, projection })}
        />
      </InspectorSection>
    </>
  );
}

function Top5Editor({
  slide,
  onChange,
  onError,
}: {
  slide: Top5Slide;
  onChange: (next: Top5Slide) => void;
  onError: (message: string) => void;
}) {
  const items = slide.items;
  const [expandedId, setExpandedId] = useState<string | null>(items[0]?.id ?? null);
  // Batch replace / project load can swap every item id. Fall back to the first row
  // instead of leaving the whole repeater collapsed with a stale id.
  const openId =
    expandedId === null || items.some((item) => item.id === expandedId)
      ? expandedId
      : (items[0]?.id ?? null);

  const updateItem = (itemId: string, patch: Partial<Top5Item>) => {
    onChange({
      ...slide,
      items: items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    });
  };

  const removeItem = (itemId: string) => {
    if (items.length <= 1) return;
    const nextItems = items.filter((item) => item.id !== itemId);
    onChange({ ...slide, items: nextItems });
    if (openId === itemId) setExpandedId(nextItems[0]?.id ?? null);
  };

  const addItem = () => {
    if (items.length >= 5) return;
    const nextItem = createTop5Item({ title: 'New album', artist: 'ARTIST NAME' });
    onChange({ ...slide, items: [...items, nextItem] });
    setExpandedId(nextItem.id);
  };

  return (
    <>
      <InspectorSection title="Heading">
        <Field label="Section heading" hint="Leave empty to hide">
          <TextInput
            value={slide.heading ?? ''}
            maxLength={80}
            placeholder="TOP 5 ALBUMS"
            onChange={(event) => onChange({ ...slide, heading: event.target.value.toUpperCase() })}
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="Backdrop">
        <ImageDropzone
          variant="wide"
          allowVideo
          title={slide.backgroundImage ? 'Replace backdrop image or video' : 'Drop a backdrop image or video'}
          description="Optional · photo or video; falls back to the first album cover"
          value={slide.backgroundImage}
          onChange={(backgroundImage) => onChange({ ...slide, backgroundImage })}
          onError={onError}
        />
        {isVideoSrc(slide.backgroundImage) ? (
          <VideoSoundControl
            sound={Boolean(slide.videoSound)}
            volume={slide.videoVolume ?? 1}
            onChange={(patch) => onChange({ ...slide, ...patch })}
          />
        ) : null}
        <WatermarkControl
          value={slide.watermarkOpacity ?? 0.12}
          defaultValue={0.12}
          label="Faint backdrop watermark"
          description="Blurred, oversized image behind the five rows."
          onChange={(watermarkOpacity) => onChange({ ...slide, watermarkOpacity })}
        />
      </InspectorSection>

      <section>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-300">
              Albums in this ranking
            </h3>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Edit up to five albums. Click a row to expand it.
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-white/[0.07] bg-white/[0.04] px-2.5 py-1 text-[10px] font-bold tabular-nums text-slate-400">
            {items.length} / 5
          </span>
        </div>

        <div className="space-y-2">
          {items.map((item, index) => {
            const open = openId === item.id;
            return (
              <div
                key={item.id}
                className={cn(
                  'overflow-hidden rounded-xl border transition-colors duration-150',
                  open
                    ? 'border-accent/40 bg-accent/[0.035]'
                    : 'border-white/[0.07] bg-white/[0.022] hover:border-white/[0.13]',
                )}
              >
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
                  aria-expanded={open}
                  onClick={() => setExpandedId(open ? null : item.id)}
                >
                  <span
                    className="w-6 shrink-0 font-display text-[22px] leading-none"
                    style={{ color: index === 0 ? 'rgb(var(--accent-rgb))' : 'rgba(255,255,255,0.26)' }}
                  >
                    {padIndex(index + 1)}
                  </span>
                  <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-md border border-white/10 bg-ink-800">
                    {item.coverImage?.trim() ? (
                      <img
                        src={item.coverImage}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-slate-600">
                        <Disc3 size={16} />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-slate-100">
                      {item.title.trim() || 'Album title'}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                      {item.artist.trim() || 'Artist name'}
                    </span>
                  </span>
                  {open ? (
                    <ChevronUp size={15} className="shrink-0 text-slate-500" />
                  ) : (
                    <ChevronDown size={15} className="shrink-0 text-slate-500" />
                  )}
                </button>

                {open ? (
                  <div className="space-y-4 border-t border-white/[0.06] px-3.5 pb-4 pt-4">
                    <ImageDropzone
                      title="Drop album cover or click to browse"
                      description="Square artwork works best"
                      value={item.coverImage}
                      onChange={(coverImage) => updateItem(item.id, { coverImage })}
                      onError={onError}
                    />
                    <Field label="Artist name">
                      <TextInput
                        value={item.artist}
                        maxLength={120}
                        spellCheck={false}
                        placeholder="ARTIST NAME"
                        onChange={(event) =>
                          updateItem(item.id, { artist: event.target.value.toUpperCase() })
                        }
                      />
                    </Field>
                    <Field label="Album title">
                      <TextInput
                        value={item.title}
                        maxLength={140}
                        placeholder="Album title"
                        onChange={(event) => updateItem(item.id, { title: event.target.value })}
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Genre">
                        <TextInput
                          value={item.genre}
                          maxLength={40}
                          placeholder="DREAM POP"
                          onChange={(event) =>
                            updateItem(item.id, { genre: event.target.value.toUpperCase() })
                          }
                        />
                      </Field>
                      <Field label="Country">
                        <TextInput
                          value={item.country}
                          maxLength={40}
                          placeholder="USA"
                          onChange={(event) =>
                            updateItem(item.id, { country: event.target.value.toUpperCase() })
                          }
                        />
                      </Field>
                    </div>
                    <Field label="Hype level" hint="Colored pill">
                      <Select
                        value={item.hype}
                        aria-label={`Hype level for ${item.title || 'album'}`}
                        onChange={(event) =>
                          updateItem(item.id, { hype: event.target.value as HypeLevel })
                        }
                      >
                        {HYPE_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <ScoreField
                      value={item.projection}
                      onChange={(projection) => updateItem(item.id, { projection })}
                    />
                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        disabled={items.length <= 1}
                        onClick={() => removeItem(item.id)}
                      >
                        <Trash2 size={13} />
                        Remove album
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-subtle mt-3 w-full border-dashed"
          disabled={items.length >= 5}
          onClick={addItem}
        >
          <Plus size={14} />
          {items.length >= 5 ? 'Top 5 is full — remove an album first' : 'Add album'}
        </button>
      </section>
    </>
  );
}

/** Contextual data editor for the selected slide's template. */
export function Inspector({ slide, index, total, onChange, onError }: InspectorProps) {
  if (!slide) return null;
  const info = TEMPLATE_INFO[slide.type];

  let editor: ReactNode;
  switch (slide.type) {
    case 'cover':
      editor = <CoverEditor slide={slide} onChange={onChange} onError={onError} />;
      break;
    case 'showcase':
      editor = <ShowcaseEditor slide={slide} onChange={onChange} onError={onError} />;
      break;
    case 'editorial':
      editor = <EditorialEditor slide={slide} onChange={onChange} onError={onError} />;
      break;
    case 'featured':
      editor = <FeaturedEditor slide={slide} onChange={onChange} onError={onError} />;
      break;
    case 'top5':
      editor = <Top5Editor key={slide.id} slide={slide} onChange={onChange} onError={onError} />;
      break;
    default:
      editor = null;
  }

  return (
    <aside
      className="panel-surface relative z-20 flex w-[352px] shrink-0 flex-col border-l border-white/[0.06] max-[1320px]:w-[322px]"
      aria-label="Slide inspector"
    >
      <div className="relative shrink-0 overflow-hidden border-b border-white/[0.06] px-5 pb-4 pt-4">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-70"
          style={{
            background:
              'radial-gradient(ellipse 70% 100% at 100% 0%, rgb(var(--accent-rgb) / 0.16), transparent 72%)',
          }}
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-slate-500">
              Inspector
            </div>
            <h2 className="mt-1.5 truncate text-[16px] font-semibold tracking-[-0.012em] text-white">
              {info.label}
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[10px] font-bold tabular-nums tracking-[0.08em] text-accent">
            SLIDE {padIndex(index + 1)} / {padIndex(total)}
          </span>
        </div>
        <p className="relative mt-1.5 text-[11.5px] leading-relaxed text-slate-500">{info.description}</p>
      </div>

      <div key={slide.id} className="studio-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {editor}
      </div>

      <div className="flex shrink-0 items-start gap-2 border-t border-white/[0.06] bg-white/[0.018] px-5 py-3 text-[10.5px] leading-relaxed text-slate-500">
        <Info size={12} className="mt-0.5 shrink-0 text-slate-600" />
        <span>
          Changes update the preview instantly and autosave to this device. Accent and year come from
          Project settings.
        </span>
      </div>
    </aside>
  );
}
