import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BatchImportModal } from './components/BatchImportModal';
import { ExportStage, type ExportStageHandle } from './components/ExportStage';
import { Inspector } from './components/Inspector';
import { NewProjectModal } from './components/NewProjectModal';
import { Sidebar } from './components/Sidebar';
import { TemplatePicker } from './components/TemplatePicker';
import { Toolbar, type ExportProgress } from './components/Toolbar';
import { Toasts, type ToastItem, type ToastTone } from './components/ui/Toasts';
import { Workspace } from './components/Workspace';
import { createDemoProject } from './data/demo';
import { CANVAS_PRESETS, canvasFormatOf, canvasMetricsOf } from './lib/canvas';
import { slideExportFileName } from './lib/export';
import { isVideoSrc } from './lib/media';
import {
  carouselVideoFileName,
  hasExplicitVideoTrim,
  resolveVideoEdit,
  slideVideoFileName,
  videoMimeLabel,
} from './lib/videoEdit';
import {
  batchAlbumToTop5Item,
  normalizeProject,
  parseProjectJson,
  ProjectValidationError,
} from './lib/validate';
import {
  clearSlideLayerTextOverrides,
  findTextLayer,
  patchSlideTextLayer,
  resetSlideTextLayerGeometry,
  resolveSlideTextLayers,
  setSlideTextLayerText,
  type TextLayerPatch,
} from './lib/textLayers';
import {
  copyTextToClipboard,
  openProjectFile,
  savePngFile,
  savePngSequence,
  saveProjectFile,
  saveVideoFile,
} from './lib/platform';
import { slugify } from './lib/utils';
import { clearAutosave, loadAutosave, saveAutosave } from './lib/storage';
import {
  createBlankProject,
  duplicateSlide as cloneSlide,
  createShowcaseSlide,
  createSlide,
  createTop5Slide,
  moveItem,
} from './lib/factories';
import { hexToRgbTriplet, TEMPLATE_INFO } from './lib/style';
import type {
  BatchImportAlbum,
  BatchImportMode,
  CanvasFormat,
  Project,
  ProjectSettings,
  Slide,
  SlideType,
  Top5Slide,
  VideoFormat,
} from './types/project';

const MAX_SLIDES = 80;

function errorMessage(error: unknown): string {
  if (error instanceof ProjectValidationError || error instanceof Error) return error.message;
  return String(error);
}

function formatSecondsLabel(seconds: number): string {
  const rounded = Math.round(seconds * 10) / 10;
  return `${Number.isFinite(rounded) ? rounded : 0}s`;
}

/** Short toast summary for one exported slide video (dimensions + length + container). */
function videoExportSummary(slide: Slide, format: VideoFormat, width: number, height: number): string {
  const edit = resolveVideoEdit(slide.videoEdit);
  const label = videoMimeLabel(format);
  const dimensions = `${width} × ${height}`;
  if (!isVideoSrc(slide.backgroundImage)) return `${dimensions}, 5s ${label}`;
  if (!hasExplicitVideoTrim(edit)) return `${dimensions}, 5s ${label}`;
  if (edit.trimEnd === null) return `${dimensions}, trimmed ${label}`;
  const rangeSeconds = Math.max(0.1, edit.trimEnd - Math.max(0, edit.trimStart));
  const outputSeconds = rangeSeconds / edit.speed;
  return `${dimensions}, ${formatSecondsLabel(outputSeconds)} ${label}`;
}

interface ToastApi {
  toasts: ToastItem[];
  push: (message: string, tone?: ToastTone) => void;
  dismiss: (id: number) => void;
}

function useToasts(): ToastApi {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const push = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    setToasts((previous) => [...previous.slice(-3), { id, message, tone }]);
    const timers = timersRef.current;
    const timer = window.setTimeout(
      () => {
        timers.delete(id);
        setToasts((previous) => previous.filter((toast) => toast.id !== id));
      },
      tone === 'error' ? 7200 : 4400,
    );
    timers.set(id, timer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return { toasts, push, dismiss };
}

function pluckSlide(project: Project, index: number): Slide | undefined {
  if (project.slides.length === 0) return undefined;
  const safe = ((index % project.slides.length) + project.slides.length) % project.slides.length;
  return project.slides[safe];
}

/**
 * Albums Collector Studio — main workspace.
 * Owns the project document, selection, autosave, export pipeline and dialogs.
 */
export default function App() {
  const [project, setProject] = useState<Project>(() => createDemoProject());
  const [selectedId, setSelectedId] = useState<string>(
    () => createDemoProject().slides[0]?.id ?? '',
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportProgress | null>(null);
  const exportLockRef = useRef(false);
  const stageRef = useRef<ExportStageHandle>(null);
  const { toasts, push: pushToast, dismiss: dismissToast } = useToasts();

  const selectedIndex = Math.max(
    0,
    project.slides.findIndex((slide) => slide.id === selectedId),
  );
  const selectedSlide = project.slides[selectedIndex];
  const selectedSlideId = selectedSlide?.id;
  const selectedLayers = useMemo(
    () =>
      selectedSlide
        ? resolveSlideTextLayers(selectedSlide, project.settings, project.name)
        : [],
    [selectedSlide, project.settings, project.name],
  );
  const accentTriplet = hexToRgbTriplet(project.settings.accentColor);
  const hasTop5 = useMemo(() => project.slides.some((slide) => slide.type === 'top5'), [project.slides]);

  // Selection is per slide: switching slides clears the selected text layer,
  // and a layer that disappears (e.g. hidden Top 5 heading) is deselected too.
  useEffect(() => {
    setSelectedLayerId(null);
  }, [selectedId]);

  useEffect(() => {
    if (selectedLayerId && !findTextLayer(selectedLayers, selectedLayerId)) {
      setSelectedLayerId(null);
    }
  }, [selectedLayers, selectedLayerId]);

  // ---------- Autosave hydration + persistence ----------
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const saved = await loadAutosave();
        if (!alive) return;
        if (saved) {
          try {
            const restored = normalizeProject(saved);
            setProject(restored);
            setSelectedId(restored.slides[0]?.id ?? '');
            setSelectedLayerId(null);
            pushToast('Restored your autosaved workspace from this device.', 'info');
          } catch {
            await clearAutosave();
          }
        }
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [pushToast]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveAutosave(project).catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project, hydrated]);

  // Keep the OS window title in sync with the project name.
  useEffect(() => {
    const name = project.name.trim();
    document.title = name ? `${name} — Albums Collector Studio` : 'Albums Collector Studio';
  }, [project.name]);

  // Dropping files outside a dropzone must never navigate the window to the file.
  useEffect(() => {
    const preventFileDrop = (event: DragEvent) => {
      if (event.dataTransfer?.types?.includes('Files')) event.preventDefault();
    };
    window.addEventListener('dragover', preventFileDrop);
    window.addEventListener('drop', preventFileDrop);
    return () => {
      window.removeEventListener('dragover', preventFileDrop);
      window.removeEventListener('drop', preventFileDrop);
    };
  }, []);

  // ---------- Selection & navigation ----------
  const goToSlide = useCallback(
    (index: number) => {
      const slide = pluckSlide(project, index);
      if (slide) setSelectedId(slide.id);
    },
    [project],
  );

  // ---------- Slide list operations ----------
  const handleReorder = useCallback((draggedId: string, targetId: string) => {
    if (draggedId === targetId) return;
    setProject((previous) => {
      const from = previous.slides.findIndex((slide) => slide.id === draggedId);
      const to = previous.slides.findIndex((slide) => slide.id === targetId);
      if (from < 0 || to < 0 || from === to) return previous;
      const slides = moveItem(previous.slides, from, to);
      if (slides === previous.slides) return previous;
      return { ...previous, slides };
    });
  }, []);

  const handleMoveSlide = useCallback((id: string, delta: number) => {
    setProject((previous) => {
      const from = previous.slides.findIndex((slide) => slide.id === id);
      const to = from + delta;
      if (from < 0 || to < 0 || to >= previous.slides.length) return previous;
      return { ...previous, slides: moveItem(previous.slides, from, to) };
    });
  }, []);

  const handleDuplicateSlide = useCallback(
    (id: string) => {
      const source = project.slides.find((slide) => slide.id === id);
      if (!source) return;
      if (project.slides.length >= MAX_SLIDES) {
        pushToast(`This project is limited to ${MAX_SLIDES} slides.`, 'error');
        return;
      }
      const clone = cloneSlide(source);
      setProject((previous) => {
        const index = previous.slides.findIndex((slide) => slide.id === id);
        if (index < 0) return previous;
        const slides = [...previous.slides];
        slides.splice(index + 1, 0, clone);
        return { ...previous, slides };
      });
      setSelectedId(clone.id);
      pushToast(`Duplicated the ${TEMPLATE_INFO[clone.type].label} slide.`, 'success');
    },
    [project.slides, pushToast],
  );

  const handleDeleteSlide = useCallback(
    (id: string) => {
      if (project.slides.length <= 1) {
        pushToast('A project needs at least one slide.', 'info');
        return;
      }
      const index = project.slides.findIndex((slide) => slide.id === id);
      if (index < 0) return;
      const remaining = project.slides.filter((slide) => slide.id !== id);
      setProject((previous) => ({ ...previous, slides: remaining }));
      if (selectedId === id) {
        const neighbor = remaining[Math.min(index, remaining.length - 1)];
        if (neighbor) setSelectedId(neighbor.id);
      }
      pushToast('Slide removed from the carousel.', 'info');
    },
    [project.slides, pushToast, selectedId],
  );

  const handleSlideChange = useCallback((next: Slide) => {
    setProject((previous) => ({
      ...previous,
      slides: previous.slides.map((slide) => (slide.id === next.id ? next : slide)),
    }));
  }, []);

  const handleSelectLayer = useCallback((layerId: string | null) => {
    setSelectedLayerId(layerId);
  }, []);

  const handleMoveLayer = useCallback(
    (layerId: string, x: number, y: number) => {
      if (!selectedSlideId) return;
      setProject((previous) => ({
        ...previous,
        slides: previous.slides.map((slide) =>
          slide.id === selectedSlideId
            ? patchSlideTextLayer(slide, previous.settings, previous.name, layerId, { x, y })
            : slide,
        ),
      }));
    },
    [selectedSlideId],
  );

  const handlePatchTextLayer = useCallback(
    (layerId: string, patch: TextLayerPatch) => {
      if (!selectedSlideId) return;
      setProject((previous) => ({
        ...previous,
        slides: previous.slides.map((slide) => {
          if (slide.id !== selectedSlideId) return slide;
          let next = slide;
          if (typeof patch.text === 'string') {
            next = setSlideTextLayerText(
              next,
              previous.settings,
              previous.name,
              layerId,
              patch.text,
            );
          }
          const { text: _text, ...geometry } = patch;
          if (Object.keys(geometry).length > 0) {
            next = patchSlideTextLayer(
              next,
              previous.settings,
              previous.name,
              layerId,
              geometry,
            );
          }
          return next;
        }),
      }));
    },
    [selectedSlideId],
  );

  const handleResetTextLayer = useCallback(
    (layerId: string) => {
      if (!selectedSlideId) return;
      setProject((previous) => ({
        ...previous,
        slides: previous.slides.map((slide) =>
          slide.id === selectedSlideId
            ? resetSlideTextLayerGeometry(slide, previous.settings, previous.name, layerId)
            : slide,
        ),
      }));
    },
    [selectedSlideId],
  );

  const handleSettingsChange = useCallback((patch: Partial<ProjectSettings>) => {
    setProject((previous) => {
      const layerIds: string[] = [];
      if ('year' in patch) layerIds.push('chrome.year');
      if ('brandName' in patch) layerIds.push('chrome.brand', 'footer');
      const slides =
        layerIds.length > 0
          ? previous.slides.map((slide) => clearSlideLayerTextOverrides(slide, layerIds))
          : previous.slides;
      return {
        ...previous,
        slides,
        settings: { ...previous.settings, ...patch },
      };
    });
  }, []);

  const handleStartBlankProject = useCallback(() => {
    const next = createBlankProject(project.settings);
    setProject(next);
    setSelectedId(next.slides[0]?.id ?? '');
    setSelectedLayerId(null);
    setNewProjectOpen(false);
    pushToast('Started a new blank project. Add slides from the template gallery.', 'success');
  }, [project.settings, pushToast]);

  const handleLoadDemoProject = useCallback(() => {
    const demo = createDemoProject();
    setProject(demo);
    setSelectedId(demo.slides[0]?.id ?? '');
    setSelectedLayerId(null);
    setNewProjectOpen(false);
    pushToast('Loaded the six-slide demo project.', 'success');
  }, [pushToast]);

  const handleProjectNameChange = useCallback((name: string) => {
    setProject((previous) => ({
      ...previous,
      name,
      slides: previous.slides.map((slide) =>
        clearSlideLayerTextOverrides(slide, ['chrome.kicker']),
      ),
    }));
  }, []);

  const handleAddSlide = useCallback(
    (type: SlideType) => {
      if (project.slides.length >= MAX_SLIDES) {
        pushToast(`This project is limited to ${MAX_SLIDES} slides.`, 'error');
        return;
      }
      const slide = createSlide(type);
      setProject((previous) => ({ ...previous, slides: [...previous.slides, slide] }));
      setSelectedId(slide.id);
      setTemplatePickerOpen(false);
      pushToast(`Added a new ${TEMPLATE_INFO[type].label} slide at the end.`, 'success');
    },
    [project.slides.length, pushToast],
  );

  // ---------- Batch metadata import ----------
  const handleBatchImport = useCallback(
    (albums: BatchImportAlbum[], mode: BatchImportMode): boolean => {
      if (mode === 'showcases') {
        if (project.slides.length + albums.length > MAX_SLIDES) {
          pushToast(
            `Importing ${albums.length} showcases would exceed the ${MAX_SLIDES}-slide limit. Remove some slides first.`,
            'error',
          );
          return false;
        }
        const newSlides = albums.map((album) =>
          createShowcaseSlide({
            title: album.title,
            artist: album.artist,
            coverImage: album.coverImage,
            backgroundImage: album.backgroundImage,
          }),
        );
        setProject((previous) => ({ ...previous, slides: [...previous.slides, ...newSlides] }));
        if (newSlides[0]) setSelectedId(newSlides[0].id);
        pushToast(
          `Imported ${newSlides.length} album${newSlides.length === 1 ? '' : 's'} as Single Album slides.`,
          'success',
        );
        return true;
      }

      if (mode === 'top5') {
        const groups: Top5Slide[] = [];
        for (let start = 0; start < albums.length; start += 5) {
          const chunk = albums.slice(start, start + 5);
          const part = Math.floor(start / 5) + 1;
          const totalParts = Math.ceil(albums.length / 5);
          groups.push(
            createTop5Slide({
              heading: totalParts > 1 ? `TOP 5 ALBUMS · PART ${part}` : 'TOP 5 ALBUMS',
              items: chunk.map(batchAlbumToTop5Item),
              backgroundImage: chunk.find((album) => album.backgroundImage?.trim())?.backgroundImage,
            }),
          );
        }
        if (project.slides.length + groups.length > MAX_SLIDES) {
          pushToast(
            `Adding ${groups.length} ranking slide${groups.length === 1 ? '' : 's'} would exceed the ${MAX_SLIDES}-slide limit.`,
            'error',
          );
          return false;
        }
        setProject((previous) => ({ ...previous, slides: [...previous.slides, ...groups] }));
        if (groups[0]) setSelectedId(groups[0].id);
        pushToast(
          groups.length === 1
            ? `Created a Top 5 slide from ${albums.length} imported album${albums.length === 1 ? '' : 's'}.`
            : `Created ${groups.length} Top 5 slides from ${albums.length} imported albums.`,
          'success',
        );
        return true;
      }

      // replace-top5: prefer the selected Top 5 slide, otherwise the first one in the deck.
      const selectedTop5 =
        selectedSlide?.type === 'top5' ? (selectedSlide as Top5Slide) : undefined;
      const target =
        selectedTop5 ??
        project.slides.find((slide): slide is Top5Slide => slide.type === 'top5');
      const items = albums.slice(0, 5).map(batchAlbumToTop5Item);
      if (target) {
        setProject((previous) => ({
          ...previous,
          slides: previous.slides.map((slide) =>
            slide.id === target.id && slide.type === 'top5' ? { ...slide, items } : slide,
          ),
        }));
        setSelectedId(target.id);
        pushToast(
          `Replaced the Top 5 ranking with ${items.length} imported album${items.length === 1 ? '' : 's'}.`,
          'success',
        );
        return true;
      }
      if (project.slides.length >= MAX_SLIDES) {
        pushToast(`This project is limited to ${MAX_SLIDES} slides.`, 'error');
        return false;
      }
      const created = createTop5Slide({ heading: 'TOP 5 ALBUMS', items });
      setProject((previous) => ({ ...previous, slides: [...previous.slides, created] }));
      setSelectedId(created.id);
      pushToast(
        `Created a Top 5 slide from ${items.length} imported album${items.length === 1 ? '' : 's'}.`,
        'success',
      );
      return true;
    },
    [project.slides, pushToast, selectedSlide],
  );

  const handleCanvasFormatChange = useCallback(
    (format: CanvasFormat) => {
      const current: CanvasFormat =
        project.settings.canvasFormat === 'square' ? 'square' : 'vertical';
      if (current === format) return;
      setProject((previous) => ({
        ...previous,
        settings:
          format === 'square'
            ? { ...previous.settings, canvasFormat: 'square' }
            : (() => {
                const { canvasFormat: _previousFormat, ...rest } = previous.settings;
                return rest;
              })(),
      }));
      const preset = CANVAS_PRESETS[format];
      pushToast(
        `Canvas set to ${preset.label} ${preset.dimensions}. Text and overlays keep their proportional positions.`,
        'info',
      );
    },
    [project.settings, pushToast],
  );

  // ---------- Export & persistence actions ----------
  const handleExportSlide = useCallback(async () => {
    if (exportLockRef.current) return;
    const stage = stageRef.current;
    const slide = project.slides[selectedIndex];
    if (!stage || !slide) return;
    const metrics = canvasMetricsOf(project.settings);

    exportLockRef.current = true;
    setExporting({ kind: 'single', current: 1, total: 1 });
    try {
      const dataUrl = await stage.renderSlide(selectedIndex);
      const fileName = slideExportFileName(selectedIndex);
      const result = await savePngFile(fileName, dataUrl);
      if (result.saved) {
        pushToast(
          result.path
            ? `Exported ${fileName} (${metrics.preset.dimensions}) to ${result.path}`
            : `Exported ${fileName} (${metrics.preset.dimensions}).`,
          'success',
        );
      } else if (result.canceled) {
        pushToast('Export canceled.', 'info');
      }
    } catch (error) {
      pushToast(`Could not export the slide: ${errorMessage(error)}`, 'error');
    } finally {
      exportLockRef.current = false;
      setExporting(null);
    }
  }, [project.settings, project.slides, pushToast, selectedIndex]);

  const handleExportVideo = useCallback(
    async (format: VideoFormat) => {
      if (exportLockRef.current) return;
      const stage = stageRef.current;
      const slide = project.slides[selectedIndex];
      if (!stage || !slide) return;
      const metrics = canvasMetricsOf(project.settings);
      const label = videoMimeLabel(format);

      exportLockRef.current = true;
      setExporting({ kind: 'mp4', current: 1, total: 1 });
      try {
        const dataUrl = await stage.renderSlideVideo(selectedIndex, { format });
        const fileName = slideVideoFileName(selectedIndex, format);
        const result = await saveVideoFile(fileName, dataUrl, format);
        if (result.saved) {
          const summary = videoExportSummary(slide, format, metrics.width, metrics.height);
          pushToast(
            result.path
              ? `Exported ${fileName} (${summary}) to ${result.path}`
              : `Exported ${fileName} (${summary}).`,
            'success',
          );
        } else if (result.canceled) {
          pushToast('Export canceled.', 'info');
        }
      } catch (error) {
        pushToast(`Could not export the ${label}: ${errorMessage(error)}`, 'error');
      } finally {
        exportLockRef.current = false;
        setExporting(null);
      }
    },
    [project.settings, project.slides, pushToast, selectedIndex],
  );

  const handleExportCarouselVideo = useCallback(
    async (format: VideoFormat, durationMs: number) => {
      if (exportLockRef.current) return;
      const stage = stageRef.current;
      const slideTotal = project.slides.length;
      if (!stage || slideTotal === 0) return;
      const metrics = canvasMetricsOf(project.settings);
      const label = videoMimeLabel(format);

      exportLockRef.current = true;
      setExporting({ kind: 'carousel-video', current: 1, total: slideTotal });
      try {
        const dataUrl = await stage.renderCarouselVideo({ format, durationMs });
        const fileName = carouselVideoFileName(format);
        const result = await saveVideoFile(fileName, dataUrl, format);
        if (result.saved) {
          const summary = `${metrics.width} × ${metrics.height}, ${formatSecondsLabel(durationMs / 1000)} ${label}, ${slideTotal} slide${slideTotal === 1 ? '' : 's'}`;
          pushToast(
            result.path
              ? `Exported ${fileName} (${summary}) to ${result.path}`
              : `Exported ${fileName} (${summary}).`,
            'success',
          );
        } else if (result.canceled) {
          pushToast('Export canceled.', 'info');
        }
      } catch (error) {
        pushToast(`Could not export the carousel ${label}: ${errorMessage(error)}`, 'error');
      } finally {
        exportLockRef.current = false;
        setExporting(null);
      }
    },
    [project.settings, project.slides.length, pushToast],
  );

  const handleExportCarousel = useCallback(async () => {
    if (exportLockRef.current) return;
    const stage = stageRef.current;
    const slides = project.slides;
    if (!stage || slides.length === 0) return;

    exportLockRef.current = true;
    setExporting({ kind: 'carousel', current: 1, total: slides.length });
    try {
      const files: Array<{ name: string; dataUrl: string }> = [];
      for (let index = 0; index < slides.length; index += 1) {
        setExporting({ kind: 'carousel', current: index + 1, total: slides.length });
        // Yield so the toolbar progress counter can repaint between heavy renders.
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
        const dataUrl = await stage.renderSlide(index);
        files.push({ name: slideExportFileName(index), dataUrl });
      }
      const result = await savePngSequence(files);
      if (result.saved) {
        pushToast(
          result.directory
            ? `Exported ${files.length} PNGs (slide-01.png → ${slideExportFileName(slides.length - 1)}) to ${result.directory}`
            : `Exported ${files.length} PNGs (slide-01.png → ${slideExportFileName(slides.length - 1)}).`,
          'success',
        );
      } else if (result.canceled) {
        pushToast('Carousel export canceled.', 'info');
      }
    } catch (error) {
      pushToast(`Could not export the carousel: ${errorMessage(error)}`, 'error');
    } finally {
      exportLockRef.current = false;
      setExporting(null);
    }
  }, [project.slides, pushToast]);

  const handleSaveProject = useCallback(async () => {
    try {
      const content = JSON.stringify(project, null, 2);
      const defaultName = `${slugify(project.name, 'albums-collector-project')}.json`;
      const result = await saveProjectFile(defaultName, content);
      if (result.saved) {
        pushToast(
          result.path ? `Saved project to ${result.path}` : `Saved ${defaultName}.`,
          'success',
        );
      } else if (result.canceled) {
        pushToast('Save canceled.', 'info');
      }
    } catch (error) {
      pushToast(`Could not save the project: ${errorMessage(error)}`, 'error');
    }
  }, [project, pushToast]);

  const handleLoadProject = useCallback(async () => {
    try {
      const picked = await openProjectFile();
      if (!picked) return;
      const loaded = parseProjectJson(picked.content);
      setProject(loaded);
      setSelectedId(loaded.slides[0]?.id ?? '');
      setSelectedLayerId(null);
      pushToast(
        `Loaded “${picked.name}” — ${loaded.slides.length} slide${loaded.slides.length === 1 ? '' : 's'}.`,
        'success',
      );
    } catch (error) {
      pushToast(`Could not load that project: ${errorMessage(error)}`, 'error');
    }
  }, [pushToast]);

  const handleCopyJson = useCallback(async () => {
    try {
      const copied = await copyTextToClipboard(JSON.stringify(project, null, 2));
      pushToast(
        copied
          ? 'Project JSON copied to the clipboard.'
          : 'Clipboard access is unavailable in this environment.',
        copied ? 'success' : 'error',
      );
    } catch (error) {
      pushToast(`Could not copy project JSON: ${errorMessage(error)}`, 'error');
    }
  }, [project, pushToast]);

  // ---------- Keyboard shortcuts ----------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!templatePickerOpen && !importOpen && !newProjectOpen) void handleSaveProject();
        return;
      }

      if (templatePickerOpen || importOpen || newProjectOpen) return;

      if (event.key === 'Escape' && selectedLayerId) {
        event.preventDefault();
        setSelectedLayerId(null);
        return;
      }

      if (isEditing) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToSlide(selectedIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToSlide(selectedIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    goToSlide,
    handleSaveProject,
    importOpen,
    newProjectOpen,
    selectedIndex,
    selectedLayerId,
    templatePickerOpen,
  ]);

  const shellStyle = { '--accent-rgb': accentTriplet } as CSSProperties;

  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[#07080C] text-slate-100"
      style={shellStyle}
      data-app="albums-collector-studio"
    >
      <Toolbar
        projectName={project.name}
        slideCount={project.slides.length}
        canvasFormat={canvasFormatOf(project.settings)}
        exporting={exporting}
        onProjectNameChange={handleProjectNameChange}
        onCanvasFormatChange={handleCanvasFormatChange}
        onNewProject={() => setNewProjectOpen(true)}
        onExportSlide={() => {
          void handleExportSlide();
        }}
        onExportVideo={(format) => {
          void handleExportVideo(format);
        }}
        onExportCarousel={() => {
          void handleExportCarousel();
        }}
        onExportCarouselVideo={(format, durationMs) => {
          void handleExportCarouselVideo(format, durationMs);
        }}
        onSaveProject={() => {
          void handleSaveProject();
        }}
        onLoadProject={() => {
          void handleLoadProject();
        }}
        onCopyJson={() => {
          void handleCopyJson();
        }}
        onOpenBatchImport={() => setImportOpen(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          project={project}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpenAddSlide={() => setTemplatePickerOpen(true)}
          onReorder={handleReorder}
          onMoveSlide={handleMoveSlide}
          onDuplicateSlide={handleDuplicateSlide}
          onDeleteSlide={handleDeleteSlide}
          onSettingsChange={handleSettingsChange}
        />

        <Workspace
          project={project}
          selectedIndex={selectedIndex}
          onNavigate={goToSlide}
          selectedLayerId={selectedLayerId}
          onSelectLayer={handleSelectLayer}
          onMoveLayer={handleMoveLayer}
        />

        <Inspector
          slide={selectedSlide}
          layers={selectedLayers}
          selectedLayerId={selectedLayerId}
          index={selectedIndex}
          total={project.slides.length}
          canvasFormat={canvasFormatOf(project.settings)}
          onChange={handleSlideChange}
          onPatchTextLayer={handlePatchTextLayer}
          onResetTextLayer={handleResetTextLayer}
          onSelectTextLayer={handleSelectLayer}
          onError={(message) => pushToast(message, 'error')}
        />
      </div>

      <TemplatePicker
        open={templatePickerOpen}
        settings={project.settings}
        projectName={project.name}
        onClose={() => setTemplatePickerOpen(false)}
        onAdd={handleAddSlide}
      />

      <BatchImportModal
        open={importOpen}
        hasTop5={hasTop5}
        onClose={() => setImportOpen(false)}
        onImport={handleBatchImport}
      />

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onStartBlank={handleStartBlankProject}
        onLoadDemo={handleLoadDemoProject}
      />

      {/* Off-screen preset render target (1080×1080 or 1080×1350) for PNG/video exports */}
      <ExportStage ref={stageRef} project={project} />

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
