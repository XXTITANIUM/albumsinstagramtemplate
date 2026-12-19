import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  ChevronUp,
  Disc3,
  Info,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { createTop5Item } from '../lib/factories';
import { isVideoSrc } from '../lib/media';
import { TEMPLATE_INFO } from '../lib/style';
import {
  TEXT_LAYER_LIMITS,
  clearSlideLayerTextOverride,
  clearSlideLayerTextOverrides,
  findTextLayer,
  type ResolvedTextLayer,
  type TextLayerPatch,
} from '../lib/textLayers';
import { cn, padIndex } from '../lib/utils';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  HYPE_LEVELS,
  type CoverSlide,
  type EditorialSlide,
  type FeaturedSlide,
  type HypeLevel,
  type ShowcaseSlide,
  type Slide,
  type TextLayerAlign,
  type Top5Item,
  type Top5Slide,
} from '../types/project';
import { ImageDropzone } from './ui/ImageDropzone';
import {
  Field,
  NumberField,
  NumberRangeField,
  RangeField,
  ScoreField,
  Select,
  TextArea,
  TextInput,
  Toggle,
} from './ui/fields';

interface InspectorProps {
  slide: Slide | undefined;
  layers: ResolvedTextLayer[];
  selectedLayerId: string | null;
  index: number;
  total: number;
  onChange: (next: Slide) => void;
  onPatchTextLayer: (layerId: string, patch: TextLayerPatch) => void;
  onResetTextLayer: (layerId: string) => void;
  onSelectTextLayer: (layerId: string | null) => void;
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

/**
 * Value shown by a template text field: an explicit canvas text override wins
 * (so the field never shows stale copy), otherwise the raw template field is
 * shown verbatim so typing spaces / new lines stays natural.
 */
function fieldText(slide: Slide, layers: ResolvedTextLayer[], layerId: string, rawValue: string): string {
  const overrideText = slide.textOverrides?.[layerId]?.text;
  if (overrideText === undefined) return rawValue;
  return findTextLayer(layers, layerId)?.text ?? overrideText;
}

/* -------------------------------------------------------------------------- */
/* Selected text inspector                                                    */
/* -------------------------------------------------------------------------- */

const ALIGN_OPTIONS: Array<{
  value: TextLayerAlign;
  label: string;
  icon: typeof AlignLeft;
}> = [
  { value: 'left', label: 'Left', icon: AlignLeft },
  { value: 'center', label: 'Center', icon: AlignCenter },
  { value: 'right', label: 'Right', icon: AlignRight },
];

interface SelectedTextPanelProps {
  layer: ResolvedTextLayer;
  onPatch: (patch: TextLayerPatch) => void;
  onReset: () => void;
  onClose: () => void;
}

function SelectedTextPanel({ layer, onPatch, onReset, onClose }: SelectedTextPanelProps) {
  const minX = -layer.width + 60;
  const maxX = CANVAS_WIDTH - 60;
  const lineCount = Math.max(1, Math.min(4, layer.text.split(/\r?\n/).length));

  return (
    <InspectorSection
      title="Selected text"
      hint={layer.group === 'Chrome' ? 'Slide chrome' : 'Slide layer'}
    >
      <div
        className="space-y-4 rounded-xl border border-accent/25 bg-accent/[0.055] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        data-selected-text-panel={layer.id}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[12px] font-semibold text-slate-100">{layer.label}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500">
              <span className="truncate font-mono">{layer.id}</span>
              {layer.overridden ? (
                <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-accent">
                  Custom
                </span>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            className="icon-btn !h-6 !w-6 shrink-0 !rounded-md"
            title="Deselect text (Esc)"
            aria-label="Deselect text layer"
            onClick={onClose}
          >
            <X size={12} />
          </button>
        </div>

        {layer.textEditable ? (
          <Field label="Text content" hint="Saved with this slide">
            <TextArea
              rows={lineCount}
              value={layer.text}
              maxLength={400}
              spellCheck={false}
              aria-label="Selected text content"
              style={{ fontSize: 12.5, lineHeight: 1.45 }}
              onChange={(event) => onPatch({ text: event.target.value })}
            />
          </Field>
        ) : (
          <p className="text-[11px] leading-relaxed text-slate-500">
            This line is generated from the metadata fields below. You can still move, resize, align
            and restyle its text box here or directly on the canvas.
          </p>
        )}

        <NumberRangeField
          label="Font size"
          ariaLabel="Font size"
          value={layer.fontSize}
          min={TEXT_LAYER_LIMITS.minFontSize}
          max={TEXT_LAYER_LIMITS.maxFontSize}
          step={1}
          decimals={1}
          unit="px"
          onChange={(fontSize) => onPatch({ fontSize })}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <NumberField
            label="X position"
            ariaLabel="X position"
            value={layer.x}
            min={minX}
            max={maxX}
            step={1}
            decimals={1}
            unit="px"
            onChange={(x) => onPatch({ x })}
          />
          <NumberField
            label="Y position"
            ariaLabel="Y position"
            value={layer.y}
            min={TEXT_LAYER_LIMITS.minY}
            max={CANVAS_HEIGHT - 24}
            step={1}
            decimals={1}
            unit="px"
            onChange={(y) => onPatch({ y })}
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="field-label">Text alignment</span>
            <span className="text-[10.5px] text-slate-500">Inside the text box</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-white/[0.07] bg-black/20 p-1">
            {ALIGN_OPTIONS.map(({ value, label, icon: Icon }) => {
              const active = layer.align === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-label={`Align ${label.toLowerCase()}`}
                  aria-pressed={active}
                  title={`Align ${label.toLowerCase()}`}
                  onClick={() => onPatch({ align: value })}
                  className={cn(
                    'flex h-8 items-center justify-center gap-1.5 rounded-md text-[10.5px] font-semibold transition-colors duration-150',
                    active
                      ? 'bg-accent/20 text-white shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.5)]'
                      : 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-200',
                  )}
                >
                  <Icon size={13} />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <NumberRangeField
          label="Line height"
          ariaLabel="Line height"
          value={layer.lineHeight}
          min={TEXT_LAYER_LIMITS.minLineHeight}
          max={TEXT_LAYER_LIMITS.maxLineHeight}
          step={0.05}
          decimals={2}
          onChange={(lineHeight) => onPatch({ lineHeight })}
        />

        <button
          type="button"
          className="btn btn-subtle w-full"
          title="Restore this text layer's template position, font size, alignment and line height"
          onClick={onReset}
        >
          <RotateCcw size={13} />
          Reset Position &amp; Size
        </button>
      </div>
    </InspectorSection>
  );
}

/* -------------------------------------------------------------------------- */
/* Template editors                                                           */
/* -------------------------------------------------------------------------- */

function CoverEditor({
  slide,
  layers,
  onChange,
  onError,
}: {
  slide: CoverSlide;
  layers: ResolvedTextLayer[];
  onChange: (next: Slide) => void;
  onError: (message: string) => void;
}) {
  const opacity = slide.watermarkOpacity ?? 0.26;
  return (
    <>
      <InspectorSection title="Headline">
        <Field label="Cover headline" hint="One line per row · auto-fits">
          <TextArea
            rows={4}
            value={fieldText(slide, layers, 'headline', slide.headline)}
            maxLength={400}
            spellCheck={false}
            placeholder={'THE BEST\nROCK\nALBUMS\nOF THE YEAR'}
            style={headlineTextareaStyle}
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverride(
                  { ...slide, headline: event.target.value },
                  'headline',
                ),
              )
            }
          />
        </Field>
        {hintText('Extra or longer rows shrink automatically so the headline always fits the 1080 × 1350 canvas.')}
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
          hintText('With no photo or video, the cover uses the dark purple-glow template with soft violet light in the top-right corner.')
        )}
      </InspectorSection>
    </>
  );
}

function ShowcaseEditor({
  slide,
  layers,
  onChange,
  onError,
}: {
  slide: ShowcaseSlide;
  layers: ResolvedTextLayer[];
  onChange: (next: Slide) => void;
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
            value={fieldText(slide, layers, 'title', slide.title)}
            maxLength={140}
            placeholder="American Football"
            onChange={(event) =>
              onChange(clearSlideLayerTextOverride({ ...slide, title: event.target.value }, 'title'))
            }
          />
        </Field>
        <Field label="Artist name" hint="Shown uppercase">
          <TextInput
            value={fieldText(slide, layers, 'artist', slide.artist)}
            maxLength={120}
            spellCheck={false}
            placeholder="AMERICAN FOOTBALL"
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverride(
                  { ...slide, artist: event.target.value.toUpperCase() },
                  'artist',
                ),
              )
            }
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
  layers,
  onChange,
  onError,
}: {
  slide: EditorialSlide;
  layers: ResolvedTextLayer[];
  onChange: (next: Slide) => void;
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
            value={fieldText(slide, layers, 'date', slide.dateLabel)}
            maxLength={100}
            placeholder="WEEK 49 · FRIDAY, DECEMBER 4"
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverride(
                  { ...slide, dateLabel: event.target.value.toUpperCase() },
                  'date',
                ),
              )
            }
          />
        </Field>
        <Field label="Headline" hint="One line per row · auto-fits">
          <TextArea
            rows={3}
            value={fieldText(slide, layers, 'headline', slide.headline)}
            maxLength={400}
            spellCheck={false}
            placeholder={'NEW ALBUMS\nOUT TODAY'}
            style={headlineTextareaStyle}
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverride(
                  { ...slide, headline: event.target.value },
                  'headline',
                ),
              )
            }
          />
        </Field>
      </InspectorSection>

      <InspectorSection title="Footer branding">
        {hintText('The footer uses your project Brand name and highlights ALBUMS in the accent color. Edit it under Project settings in the left sidebar, or select it on the canvas.')}
      </InspectorSection>
    </>
  );
}

function FeaturedEditor({
  slide,
  layers,
  onChange,
  onError,
}: {
  slide: FeaturedSlide;
  layers: ResolvedTextLayer[];
  onChange: (next: Slide) => void;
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
            value={fieldText(slide, layers, 'artist', slide.artist)}
            maxLength={120}
            spellCheck={false}
            placeholder="LUMEN PARK"
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverride(
                  { ...slide, artist: event.target.value.toUpperCase() },
                  'artist',
                ),
              )
            }
          />
        </Field>
        <Field label="Album title">
          <TextInput
            value={fieldText(slide, layers, 'title', slide.title)}
            maxLength={140}
            placeholder="Neon Weather"
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverride({ ...slide, title: event.target.value }, 'title'),
              )
            }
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
  layers,
  onChange,
  onError,
}: {
  slide: Top5Slide;
  layers: ResolvedTextLayer[];
  onChange: (next: Slide) => void;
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
    const index = items.findIndex((item) => item.id === itemId);
    const nextSlide: Top5Slide = {
      ...slide,
      items: items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    };
    const clearedIds: string[] = [];
    if (index >= 0) {
      if ('artist' in patch) clearedIds.push(`row.${index}.artist`);
      if ('title' in patch) clearedIds.push(`row.${index}.title`);
    }
    onChange(clearSlideLayerTextOverrides(nextSlide, clearedIds));
  };

  const removeItem = (itemId: string) => {
    if (items.length <= 1) return;
    const removedIndex = items.findIndex((item) => item.id === itemId);
    let nextSlide: Top5Slide = {
      ...slide,
      items: items.filter((item) => item.id !== itemId),
    };
    if (removedIndex >= 0) {
      // Row-indexed overrides shift up after a removal; drop text overrides so
      // the remaining rows always mirror their item fields.
      const clearedIds: string[] = [];
      for (let index = removedIndex; index < 5; index += 1) {
        clearedIds.push(`row.${index}.artist`, `row.${index}.title`);
      }
      nextSlide = clearSlideLayerTextOverrides(nextSlide, clearedIds) as Top5Slide;
    }
    onChange(nextSlide);
    if (openId === itemId) setExpandedId(nextSlide.items[0]?.id ?? null);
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
            value={fieldText(slide, layers, 'heading', slide.heading ?? '')}
            maxLength={80}
            placeholder="TOP 5 ALBUMS"
            onChange={(event) =>
              onChange(
                clearSlideLayerTextOverrides(
                  { ...slide, heading: event.target.value.toUpperCase() },
                  ['heading', 'shortlist'],
                ),
              )
            }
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
                        value={fieldText(slide, layers, `row.${index}.artist`, item.artist)}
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
                        value={fieldText(slide, layers, `row.${index}.title`, item.title)}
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
export function Inspector({
  slide,
  layers,
  selectedLayerId,
  index,
  total,
  onChange,
  onPatchTextLayer,
  onResetTextLayer,
  onSelectTextLayer,
  onError,
}: InspectorProps) {
  if (!slide) return null;
  const info = TEMPLATE_INFO[slide.type];
  const selectedLayer = findTextLayer(layers, selectedLayerId);

  let editor: ReactNode;
  switch (slide.type) {
    case 'cover':
      editor = <CoverEditor slide={slide} layers={layers} onChange={onChange} onError={onError} />;
      break;
    case 'showcase':
      editor = <ShowcaseEditor slide={slide} layers={layers} onChange={onChange} onError={onError} />;
      break;
    case 'editorial':
      editor = <EditorialEditor slide={slide} layers={layers} onChange={onChange} onError={onError} />;
      break;
    case 'featured':
      editor = <FeaturedEditor slide={slide} layers={layers} onChange={onChange} onError={onError} />;
      break;
    case 'top5':
      editor = (
        <Top5Editor
          key={slide.id}
          slide={slide}
          layers={layers}
          onChange={onChange}
          onError={onError}
        />
      );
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
        {selectedLayer ? (
          <SelectedTextPanel
            key={`${slide.id}:${selectedLayer.id}`}
            layer={selectedLayer}
            onPatch={(patch) => onPatchTextLayer(selectedLayer.id, patch)}
            onReset={() => onResetTextLayer(selectedLayer.id)}
            onClose={() => onSelectTextLayer(null)}
          />
        ) : null}
        {editor}
      </div>

      <div className="flex shrink-0 items-start gap-2 border-t border-white/[0.06] bg-white/[0.018] px-5 py-3 text-[10.5px] leading-relaxed text-slate-500">
        <Info size={12} className="mt-0.5 shrink-0 text-slate-600" />
        <span>
          Click any text directly on the canvas to move, resize or align it. Changes update the
          preview instantly and autosave to this device; accent and year come from Project settings.
        </span>
      </div>
    </aside>
  );
}
