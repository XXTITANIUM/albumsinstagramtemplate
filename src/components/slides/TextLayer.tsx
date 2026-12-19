import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type TextLayerAlign,
} from '../../types/project';
import {
  clampLayerX,
  clampLayerY,
  type ResolvedTextLayer,
} from '../../lib/textLayers';
import { splitLines } from '../../lib/utils';

export interface SnapGuides {
  x?: number;
  y?: number;
}

export interface SlideTextEditingValue {
  /** True only inside the live workspace preview (never in thumbnails/exports). */
  enabled: boolean;
  selectedLayerId: string | null;
  onSelectLayer?: (layerId: string | null) => void;
  onMoveLayer?: (layerId: string, x: number, y: number) => void;
  setSnapGuides?: (guides: SnapGuides) => void;
}

export const SlideTextEditingContext = createContext<SlideTextEditingValue>({
  enabled: false,
  selectedLayerId: null,
});

interface TextLayerProps {
  layer: ResolvedTextLayer;
  /** Layer box width in canvas pixels; defaults to the layer's width. */
  width?: number;
  /** Typography/colour styles applied to the inner text block. */
  style?: CSSProperties;
  /** Extra styles for the positioned wrapper (z-index etc.). */
  wrapperStyle?: CSSProperties;
  /** Custom content (e.g. metadata row). Defaults to the layer text lines. */
  children?: ReactNode;
  /** Horizontal squeeze applied to headlines (keeps layout width in the box). */
  scaleX?: number;
}

interface SnapAxisResult {
  delta: number;
  guide?: number;
}

function snapAxis(ownLines: number[], targetLines: number[], threshold: number): SnapAxisResult {
  let bestDelta = 0;
  let bestAbs = Number.POSITIVE_INFINITY;
  let guide: number | undefined;
  for (const own of ownLines) {
    for (const target of targetLines) {
      const delta = target - own;
      const abs = Math.abs(delta);
      if (abs <= threshold && abs < bestAbs) {
        bestAbs = abs;
        bestDelta = delta;
        guide = target;
      }
    }
  }
  return { delta: bestDelta, guide };
}

/** Canvas-space alignment targets: canvas edges/centre + every other text layer. */
function collectSnapTargets(
  canvas: HTMLElement,
  canvasRect: DOMRect,
  scale: number,
  exclude: HTMLElement,
  canvasHeight: number,
): { x: number[]; y: number[] } {
  const x = [0, CANVAS_WIDTH / 2, CANVAS_WIDTH];
  const y = [0, canvasHeight / 2, canvasHeight];
  canvas.querySelectorAll<HTMLElement>('[data-text-layer]').forEach((element) => {
    if (element === exclude) return;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) return;
    const left = (rect.left - canvasRect.left) / scale;
    const top = (rect.top - canvasRect.top) / scale;
    const right = left + rect.width / scale;
    const bottom = top + rect.height / scale;
    x.push(left, (left + right) / 2, right);
    y.push(top, (top + bottom) / 2, bottom);
  });
  return { x, y };
}

const CORNER_HANDLES: Array<{ key: string; style: CSSProperties }> = [
  { key: 'nw', style: { left: -8, top: -8 } },
  { key: 'ne', style: { right: -8, top: -8 } },
  { key: 'sw', style: { left: -8, bottom: -8 } },
  { key: 'se', style: { right: -8, bottom: -8 } },
];

function alignToCss(align: TextLayerAlign): CSSProperties['textAlign'] {
  return align;
}

/**
 * One absolutely positioned, editable text layer. In the workspace preview it
 * can be clicked to select, dragged to move with snap/alignment guides, and
 * exposes selection outline + corner handles. Everywhere else it is inert and
 * renders the exact same text placement for pixel-identical exports.
 */
export function TextLayer({
  layer,
  width,
  style,
  wrapperStyle,
  children,
  scaleX,
}: TextLayerProps) {
  const editing = useContext(SlideTextEditingContext);
  const interactive = Boolean(editing.enabled);
  const selected = interactive && editing.selectedLayerId === layer.id;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const boxWidth = width ?? layer.width;

  useEffect(
    () => () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    },
    [],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive || event.button !== 0) return;
    const wrapper = wrapperRef.current;
    const canvas = wrapper?.closest<HTMLElement>('[data-slide-canvas]');
    if (!wrapper || !canvas) return;
    event.stopPropagation();
    event.preventDefault();
    editing.onSelectLayer?.(layer.id);

    const canvasRect = canvas.getBoundingClientRect();
    const scale = canvasRect.width / CANVAS_WIDTH || 1;
    const canvasHeight = canvasRect.height / scale || CANVAS_HEIGHT;
    const selfRect = wrapper.getBoundingClientRect();
    const ownWidth = selfRect.width / scale || boxWidth;
    const ownHeight = selfRect.height / scale || layer.fontSize * layer.lineHeight;
    const targets = collectSnapTargets(canvas, canvasRect, scale, wrapper, canvasHeight);
    const threshold = Math.max(6, 8 / scale);
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const startX = layer.x;
    const startY = layer.y;

    cleanupRef.current?.();

    const handleMove = (moveEvent: PointerEvent) => {
      let nextX = startX + (moveEvent.clientX - startClientX) / scale;
      let nextY = startY + (moveEvent.clientY - startClientY) / scale;

      const snapX = snapAxis(
        [nextX, nextX + ownWidth / 2, nextX + ownWidth],
        targets.x,
        threshold,
      );
      nextX += snapX.delta;
      const snapY = snapAxis(
        [nextY, nextY + ownHeight / 2, nextY + ownHeight],
        targets.y,
        threshold,
      );
      nextY += snapY.delta;

      nextX = Math.round(clampLayerX(nextX, ownWidth) * 10) / 10;
      nextY = Math.round(clampLayerY(nextY, canvasHeight) * 10) / 10;
      editing.onMoveLayer?.(layer.id, nextX, nextY);
      editing.setSnapGuides?.({ x: snapX.guide, y: snapY.guide });
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleEnd);
      window.removeEventListener('pointercancel', handleEnd);
      editing.setSnapGuides?.({});
      cleanupRef.current = null;
    };
    const handleEnd = () => cleanup();

    cleanupRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleEnd);
    window.addEventListener('pointercancel', handleEnd);
  };

  // Split after trimming so blank lines never leave huge gaps; override text
  // with only whitespace renders an empty block.
  const lines = splitLines(layer.text);

  return (
    <div
      ref={wrapperRef}
      data-text-layer={layer.id}
      data-selected={selected ? 'true' : undefined}
      onPointerDown={interactive ? handlePointerDown : undefined}
      style={{
        position: 'absolute',
        left: layer.x,
        top: layer.y,
        width: boxWidth,
        zIndex: 20,
        textAlign: alignToCss(layer.align),
        cursor: interactive ? 'move' : undefined,
        pointerEvents: interactive ? 'auto' : 'none',
        touchAction: interactive ? 'none' : undefined,
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...wrapperStyle,
      }}
    >
      <div
        style={{
          display: 'block',
          width: scaleX ? boxWidth / scaleX : 'auto',
          transform: scaleX ? `scaleX(${scaleX})` : undefined,
          transformOrigin: 'top left',
          textAlign: alignToCss(layer.align),
          fontSize: layer.fontSize,
          lineHeight: layer.lineHeight,
          ...style,
        }}
      >
        {children ??
          (lines.length > 0 ? (
            lines.map((line, index) => <div key={`${line}-${index}`}>{line}</div>)
          ) : (
            <span />
          ))}
      </div>

      {selected ? (
        <div
          data-text-selection-outline=""
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: -7,
            border: '2px solid #A78BFA',
            borderRadius: 8,
            pointerEvents: 'none',
            boxShadow: '0 0 0 1px rgba(7,8,13,0.6), 0 0 0 5px rgba(167,139,250,0.16)',
          }}
        >
          {CORNER_HANDLES.map(({ key, style: handleStyle }) => (
            <span
              key={key}
              data-text-handle={key}
              style={{
                position: 'absolute',
                width: 14,
                height: 14,
                borderRadius: 4,
                background: '#FFFFFF',
                border: '2.5px solid #7C6CF0',
                boxShadow: '0 3px 8px rgba(0,0,0,0.55)',
                pointerEvents: 'none',
                ...handleStyle,
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
