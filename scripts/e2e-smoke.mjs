#!/usr/bin/env node
/**
 * End-to-end smoke test for Albums Collector Studio.
 *
 * Drives the built Electron app with Playwright (no test runner needed):
 *   npm run build && npm run test:e2e
 *
 * Native file dialogs are stubbed in the main process so exports, saves and
 * project loads land in a throwaway temp folder that is removed afterwards.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const screenshotsDir = path.join(root, '.artifacts', 'e2e');

function ensureBuilt() {
  const missing = ['dist/index.html', 'dist-electron/main.js', 'dist-electron/preload.js'].filter(
    (relative) => !fs.existsSync(path.join(root, relative)),
  );
  if (missing.length > 0) {
    console.error(`Missing build output: ${missing.join(', ')}. Run "npm run build" first.`);
    process.exit(1);
  }
}

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'albums-studio-e2e-'));
const userDataDir = path.join(tempRoot, 'user-data');
const outDir = path.join(tempRoot, 'exports');
const carouselDir = path.join(outDir, 'carousel');
const projectFile = path.join(outDir, 'year-in-review-2026.json');
fs.mkdirSync(outDir, { recursive: true });
fs.rmSync(screenshotsDir, { recursive: true, force: true });
fs.mkdirSync(screenshotsDir, { recursive: true });

const pageErrors = [];

async function launchApp() {
  const app = await electron.launch({
    args: [root],
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      ALBUMS_STUDIO_USER_DATA: userDataDir,
    },
  });
  const page = await app.firstWindow({ timeout: 40_000 });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
    console.error('[pageerror]', error.message);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      pageErrors.push(message.text());
      console.error('[console.error]', message.text());
    }
  });
  await page.waitForSelector('[data-preview-frame] [data-slide-canvas]', { timeout: 40_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  return { app, page };
}

const cardLocator = (page) => page.locator('[data-slide-card]');
const inspectorLocator = (page) => page.locator('[aria-label="Slide inspector"]');
const previewCanvas = (page) => page.locator('[data-preview-frame] [data-slide-canvas]');

/** Redirect native save/open dialogs into the throwaway temp folder. */
async function stubFileDialogs(app) {
  await app.evaluate(
    ({ dialog }, dirs) => {
      dialog.showSaveDialog = async (windowOrOptions, maybeOptions) => {
        const options = maybeOptions ?? windowOrOptions;
        return { canceled: false, filePath: dirs.out + '/' + options.defaultPath };
      };
      dialog.showOpenDialog = async (windowOrOptions, maybeOptions) => {
        const options = maybeOptions ?? windowOrOptions;
        if (options.title === 'Open project') {
          return { canceled: false, filePaths: [dirs.project] };
        }
        return { canceled: false, filePaths: [dirs.carousel] };
      };
    },
    { out: outDir, carousel: carouselDir, project: projectFile },
  );
}

async function slideCount(page) {
  return cardLocator(page).count();
}

async function waitForSlideCount(page, expected, timeout = 15_000) {
  await page.waitForFunction(
    (count) => document.querySelectorAll('[data-slide-card]').length === count,
    expected,
    { timeout },
  );
}

async function waitForInspectorSlide(page, index1Based, total) {
  const label = `SLIDE ${String(index1Based).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  await page.waitForFunction(
    (text) => document.querySelector('[aria-label="Slide inspector"]')?.textContent?.includes(text),
    label,
    { timeout: 10_000 },
  );
}

async function waitForPreviewText(page, text, timeout = 10_000) {
  await page.waitForFunction(
    (needle) => {
      const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
      return Boolean(canvas && (canvas.textContent || '').includes(needle));
    },
    text,
    { timeout },
  );
}

async function waitForToast(page, pattern, timeout = 120_000) {
  try {
    await page.waitForFunction(
      ({ source, flags }) => {
        const regex = new RegExp(source, flags);
        return [...document.querySelectorAll('[role="status"], [role="alert"]')].some((node) =>
          regex.test(node.textContent || ''),
        );
      },
      { source: pattern.source, flags: pattern.flags },
      { timeout },
    );
  } catch (error) {
    const visible = await page
      .evaluate(() =>
        [...document.querySelectorAll('[role="status"], [role="alert"]')].map(
          (node) => node.textContent || '',
        ),
      )
      .catch(() => []);
    console.error(`Toast wait failed for ${pattern}. Visible toasts:`, visible);
    throw error;
  }
}

async function clearToasts(page) {
  const buttons = page.locator('[aria-label="Dismiss notification"]');
  const count = await buttons.count();
  for (let index = count - 1; index >= 0; index -= 1) {
    await buttons.nth(index).click({ timeout: 2000 }).catch(() => undefined);
  }
  await page.waitForFunction(
    () => document.querySelectorAll('[role="status"], [role="alert"]').length === 0,
    null,
    { timeout: 5000 },
  );
}

async function selectSlide(page, index) {
  const total = await slideCount(page);
  await cardLocator(page)
    .nth(index)
    .locator('button[aria-label^="Select slide"]')
    .click();
  await waitForInspectorSlide(page, index + 1, total);
}

async function dragCard(page, fromIndex, toIndex) {
  await page.evaluate(
    ({ from }) => {
      const cards = [...document.querySelectorAll('[data-slide-card]')];
      window.__e2eDragData = new DataTransfer();
      cards[from].dispatchEvent(
        new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: window.__e2eDragData }),
      );
    },
    { from: fromIndex },
  );
  await page.waitForTimeout(80);
  await page.evaluate(
    ({ to }) => {
      const cards = [...document.querySelectorAll('[data-slide-card]')];
      cards[to].dispatchEvent(
        new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: window.__e2eDragData }),
      );
      cards[to].dispatchEvent(
        new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: window.__e2eDragData }),
      );
    },
    { to: toIndex },
  );
  await page.waitForTimeout(120);
  await page.evaluate(
    ({ from, to }) => {
      const cards = [...document.querySelectorAll('[data-slide-card]')];
      cards[to].dispatchEvent(
        new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: window.__e2eDragData }),
      );
      cards[from].dispatchEvent(
        new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: window.__e2eDragData }),
      );
      delete window.__e2eDragData;
    },
    { from: fromIndex, to: toIndex },
  );
  await page.waitForTimeout(150);
}

function readPngInfo(filePath) {
  assert.ok(fs.existsSync(filePath), `Expected PNG at ${filePath}`);
  const buffer = fs.readFileSync(filePath);
  assert.ok(buffer.length > 10_000, `${path.basename(filePath)} is suspiciously small (${buffer.length} bytes)`);
  assert.equal(buffer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${filePath} is not a PNG`);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bitDepth: buffer[24],
    colorType: buffer[25],
    bytes: buffer.length,
  };
}

function assertPngSize(filePath, width, height) {
  const info = readPngInfo(filePath);
  assert.equal(info.width, width, `${path.basename(filePath)} width`);
  assert.equal(info.height, height, `${path.basename(filePath)} height`);
  assert.equal(info.bitDepth, 8, `${path.basename(filePath)} bit depth`);
  return info;
}

function assertPng1080x1350(filePath) {
  return assertPngSize(filePath, 1080, 1350);
}

function assertPng1080x1080(filePath) {
  return assertPngSize(filePath, 1080, 1080);
}

function collectBoxes(buffer, start, end) {
  const boxes = [];
  let offset = start;
  while (offset + 8 <= end) {
    let size = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('latin1');
    let header = 8;
    if (size === 1 && offset + 16 <= end) {
      size = Number(buffer.readBigUInt64BE(offset + 8));
      header = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (size < header || offset + size > end) break;
    boxes.push({ type, start: offset, end: offset + size, header });
    offset += size;
  }
  return boxes;
}

function inspectMp4(filePath) {
  assert.ok(fs.existsSync(filePath), `Expected MP4 at ${filePath}`);
  const buffer = fs.readFileSync(filePath);
  assert.ok(buffer.length > 10_000, `${path.basename(filePath)} is suspiciously small (${buffer.length} bytes)`);
  assert.equal(buffer.subarray(4, 8).toString('latin1'), 'ftyp', `${filePath} is not an MP4`);
  const top = collectBoxes(buffer, 0, buffer.length);
  const brand = buffer.subarray(8, 12).toString('latin1');
  const moov = top.find((box) => box.type === 'moov');
  assert.ok(moov, `${filePath} is missing the moov box`);
  const moovBoxes = collectBoxes(buffer, moov.start + moov.header, moov.end);
  const mvhd = moovBoxes.find((box) => box.type === 'mvhd');
  assert.ok(mvhd, `${filePath} is missing mvhd`);
  const payload = mvhd.start + mvhd.header;
  const version = buffer[payload];
  const timescale = version === 1 ? buffer.readUInt32BE(payload + 20) : buffer.readUInt32BE(payload + 12);
  const duration =
    version === 1 ? Number(buffer.readBigUInt64BE(payload + 24)) : buffer.readUInt32BE(payload + 16);
  const tracks = moovBoxes
    .filter((box) => box.type === 'trak')
    .map((trak) => {
      const boxes = collectBoxes(buffer, trak.start + trak.header, trak.end);
      const tkhd = boxes.find((box) => box.type === 'tkhd');
      const mdia = boxes.find((box) => box.type === 'mdia');
      const mdiaBoxes = mdia ? collectBoxes(buffer, mdia.start + mdia.header, mdia.end) : [];
      const hdlr = mdiaBoxes.find((box) => box.type === 'hdlr');
      const minf = mdiaBoxes.find((box) => box.type === 'minf');
      const minfBoxes = minf ? collectBoxes(buffer, minf.start + minf.header, minf.end) : [];
      const stbl = minfBoxes.find((box) => box.type === 'stbl');
      const stblBoxes = stbl ? collectBoxes(buffer, stbl.start + stbl.header, stbl.end) : [];
      const stsd = stblBoxes.find((box) => box.type === 'stsd');
      const handler = hdlr
        ? buffer.subarray(hdlr.start + hdlr.header + 8, hdlr.start + hdlr.header + 12).toString('latin1')
        : '';
      const codecs = stsd
        ? collectBoxes(buffer, stsd.start + stsd.header + 8, stsd.end).map((box) => box.type)
        : [];
      const width = tkhd ? buffer.readUInt32BE(tkhd.end - 8) / 65536 : 0;
      const height = tkhd ? buffer.readUInt32BE(tkhd.end - 4) / 65536 : 0;
      return { handler, width, height, codecs };
    });
  const video = tracks.find((track) => track.handler === 'vide');
  const audio = tracks.find((track) => track.handler === 'soun');
  assert.ok(video, `${filePath} has no video track`);
  assert.ok(audio, `${filePath} has no audio track`);
  assert.ok(video.codecs.includes('avc1'), `${filePath} is not H.264/AVC video (${video.codecs})`);
  assert.ok(audio.codecs.includes('mp4a'), `${filePath} is not AAC audio (${audio.codecs})`);
  return {
    bytes: buffer.length,
    brand,
    durationSeconds: duration / timescale,
    video,
    audio,
    hasMfra: top.some((box) => box.type === 'mfra'),
  };
}

/** Assert a WebM container was written by the MediaRecorder pipeline. */
function inspectWebm(filePath) {
  assert.ok(fs.existsSync(filePath), `Expected WebM at ${filePath}`);
  const buffer = fs.readFileSync(filePath);
  assert.ok(buffer.length > 5_000, `${path.basename(filePath)} is suspiciously small (${buffer.length} bytes)`);
  assert.equal(
    buffer.subarray(0, 4).toString('hex'),
    '1a45dfa3',
    `${filePath} is not an EBML/WebM container`,
  );
  assert.ok(buffer.includes(Buffer.from('webm')), `${filePath} does not declare the webm DocType`);
  return { bytes: buffer.length, hasVideo: buffer.includes(Buffer.from('V_VP')) };
}

/** Write a short looping WAV tone used to test custom audio uploads. */
function writeToneWav(filePath, seconds = 1.2, frequency = 523.25, sampleRate = 44_100) {
  const samples = Math.floor(seconds * sampleRate);
  const dataSize = samples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let index = 0; index < samples; index += 1) {
    const value = Math.sin((2 * Math.PI * frequency * index) / sampleRate);
    buffer.writeInt16LE(Math.round(value * 0.35 * 32767), 44 + index * 2);
  }
  fs.writeFileSync(filePath, buffer);
}

/** Decode an exported MP4/WebM inside Chromium to verify video frames, motion and audio. */
async function probeVideoPlayback(page, filePath, format = 'mp4', sampleTimes = [0.3, 1.6]) {
  const base64 = fs.readFileSync(filePath).toString('base64');
  const mime = format === 'webm' ? 'video/webm' : 'video/mp4';
  const label = format === 'webm' ? 'WebM' : 'MP4';
  return page.evaluate(
    async ({ data, mimeType, formatLabel, times }) => {
      const binary = atob(data);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      const blob = new Blob([bytes], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = url;
      try {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error(`Exported ${formatLabel} load timed out`)),
            15_000,
          );
          video.onloadeddata = () => {
            clearTimeout(timer);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timer);
            reject(new Error(`Exported ${formatLabel} failed to load in Chromium`));
          };
        });
        let duration = await new Promise((resolve) => {
          if (Number.isFinite(video.duration) && video.duration > 0) {
            resolve(video.duration);
            return;
          }
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            video.removeEventListener('durationchange', onChange);
            resolve(video.duration);
          };
          const onChange = () => {
            if (Number.isFinite(video.duration) && video.duration > 0) finish();
          };
          const timer = setTimeout(finish, 3000);
          video.addEventListener('durationchange', onChange);
          try {
            video.currentTime = 1e101;
          } catch {
            finish();
          }
        });
        if (!Number.isFinite(duration) || duration <= 0) {
          // MediaRecorder WebM often omits the duration header; Chromium exposes
          // the recorded range through the seekable range after the seek above.
          try {
            if (video.seekable.length > 0) {
              duration = video.seekable.end(video.seekable.length - 1);
            }
          } catch {
            // Keep the reported duration.
          }
        }
        const sampleFrame = async (time) => {
          const target = Number.isFinite(duration) && duration > 0 ? Math.min(time, duration - 0.05) : time;
          video.currentTime = Math.max(0, target);
          await new Promise((resolve) => {
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            video.onseeked = finish;
            setTimeout(finish, 2000);
          });
          const canvas = document.createElement('canvas');
          canvas.width = 216;
          canvas.height = 270;
          const context = canvas.getContext('2d');
          context.drawImage(video, 0, 0, 216, 270);
          const pixels = context.getImageData(0, 0, 216, 270).data;
          let colored = 0;
          let bright = 0;
          let sum = 0;
          for (let index = 0; index < pixels.length; index += 4) {
            const r = pixels[index];
            const g = pixels[index + 1];
            const b = pixels[index + 2];
            if (Math.max(r, g, b) - Math.min(r, g, b) > 12) colored += 1;
            if (r > 190 && g > 190 && b > 190) bright += 1;
            sum += r + g + b;
          }
          return { colored, bright, sum };
        };
        const frameA = await sampleFrame(times[0]);
        const frameB = await sampleFrame(times[1] ?? times[0]);
        let audio;
        try {
          const buffer = await blob.arrayBuffer();
          const audioContext = new OfflineAudioContext(1, 44_100, 44_100);
          const decoded = await audioContext.decodeAudioData(buffer.slice(0));
          const channel = decoded.getChannelData(0);
          let peak = 0;
          let energy = 0;
          for (let index = 0; index < channel.length; index += 1) {
            const value = channel[index];
            if (Math.abs(value) > peak) peak = Math.abs(value);
            energy += value * value;
          }
          const tailStart = Math.max(0, channel.length - Math.floor(decoded.sampleRate * 0.25));
          let tailEnergy = 0;
          for (let index = tailStart; index < channel.length; index += 1) {
            const value = channel[index];
            tailEnergy += value * value;
          }
          audio = {
            duration: decoded.duration,
            channels: decoded.numberOfChannels,
            sampleRate: decoded.sampleRate,
            peak,
            rms: Math.sqrt(energy / channel.length),
            tailRms: Math.sqrt(tailEnergy / Math.max(1, channel.length - tailStart)),
          };
        } catch (error) {
          audio = { error: String(error) };
        }
        return {
          duration,
          width: video.videoWidth,
          height: video.videoHeight,
          frameA,
          frameB,
          audio,
        };
      } finally {
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
      }
    },
    { data: base64, mimeType: mime, formatLabel: label, times: sampleTimes },
  );
}

async function probeMp4Playback(page, filePath, sampleTimes = [0.3, 1.6]) {
  return probeVideoPlayback(page, filePath, 'mp4', sampleTimes);
}

/** Generate a short looping WebM with animated colour frames and a 440 Hz tone. */
async function createToneClip(page, filePath) {
  await page.evaluate(() => {
    document.getElementById('e2e-tone-clip')?.remove();
    const button = document.createElement('button');
    button.id = 'e2e-tone-clip';
    button.type = 'button';
    button.textContent = 'generate tone clip';
    button.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;padding:8px;';
    button.addEventListener('click', () => {
      const run = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 480;
        // The canvas must be in the document and painted via rAF so Chromium
        // captures frames immediately for the new MediaStream.
        canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:480px;height:480px;';
        document.body.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        let frame = 0;
        let running = true;
        const paint = () => {
          const hue = (frame * 17) % 360;
          const gradient = ctx.createLinearGradient(0, 0, 480, 480);
          gradient.addColorStop(0, `hsl(${hue} 95% 55%)`);
          gradient.addColorStop(0.5, `hsl(${(hue + 80) % 360} 95% 50%)`);
          gradient.addColorStop(1, `hsl(${(hue + 160) % 360} 95% 55%)`);
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, 480, 480);
          ctx.fillStyle = `hsl(${(hue + 40) % 360} 95% 70%)`;
          ctx.beginPath();
          ctx.arc(
            240 + Math.cos(frame / 10) * 120,
            240 + Math.sin(frame / 10) * 120,
            70,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          frame += 1;
        };
        paint();
        const stream = canvas.captureStream(30);
        const audioCtx = new AudioContext();
        await audioCtx.resume();
        const osc = audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 440;
        const gain = audioCtx.createGain();
        gain.gain.value = 0.5;
        const dest = audioCtx.createMediaStreamDestination();
        osc.connect(gain).connect(dest);
        osc.start();
        for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
        const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType: mime });
        const chunks = [];
        recorder.ondataavailable = (event) => {
          if (event.data?.size) chunks.push(event.data);
        };
        const stopped = new Promise((resolve) => {
          recorder.onstop = () => resolve();
        });
        recorder.start();
        const loop = () => {
          if (!running) return;
          paint();
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
        await new Promise((resolve) => setTimeout(resolve, 1600));
        running = false;
        paint();
        recorder.stop();
        await stopped;
        canvas.remove();
        osc.stop();
        stream.getTracks().forEach((track) => track.stop());
        await audioCtx.close();
        const blob = new Blob(chunks, { type: 'video/webm' });
        const buffer = new Uint8Array(await blob.arrayBuffer());
        let binary = '';
        for (let index = 0; index < buffer.length; index += 0x8000) {
          binary += String.fromCharCode(...buffer.subarray(index, index + 0x8000));
        }
        return btoa(binary);
      };
      window.__e2eToneClip = run();
    });
    document.body.appendChild(button);
  });
  await page.locator('#e2e-tone-clip').click();
  const base64 = await page.evaluate(() => window.__e2eToneClip);
  await page.evaluate(() => document.getElementById('e2e-tone-clip')?.remove());
  fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
  assert.ok(fs.statSync(filePath).size > 5000, 'generated a WebM clip with audio');
}

let app;
let page;

try {
  ensureBuilt();
  console.log('1. Launching the built Electron app with isolated user data…');
  ({ app, page } = await launchApp());

  assert.equal(await page.title(), 'Year in Review 2026 — Albums Collector Studio');
  assert.equal(await slideCount(page), 6, 'demo project starts with six slides');
  await waitForInspectorSlide(page, 1, 6);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'cover');

  const fonts = await page.evaluate(() => ({
    anton: document.fonts.check('16px Anton'),
    inter: document.fonts.check('16px Inter'),
    canvases: document.querySelectorAll('[data-slide-canvas]').length,
  }));
  assert.equal(fonts.anton, true, 'Anton display font is bundled and available offline');
  assert.equal(fonts.inter, true, 'Inter UI font is bundled and available offline');
  assert.ok(fonts.canvases >= 6, 'every slide renders on the export stage');

  const toolbar = page.locator('header').first();
  for (const label of [
    'Save project as JSON',
    'Load project from JSON',
    'Copy project JSON',
    'Batch import JSON metadata',
  ]) {
    assert.equal(await toolbar.getByRole('button', { name: label }).count(), 1, `toolbar has ${label}`);
  }
  assert.equal(await page.getByRole('button', { name: 'Export carousel' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Export MP4' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Export slide' }).count(), 1);
  const toolbarLayout = await toolbar.evaluate((header) => {
    const headerBox = header.getBoundingClientRect();
    const controls = [
      ...header.querySelectorAll('button, input, select'),
    ]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => {
        const box = element.getBoundingClientRect();
        return {
          label:
            element.getAttribute('aria-label') ||
            element.getAttribute('data-canvas-preset') ||
            element.textContent?.trim().slice(0, 24) ||
            element.tagName,
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
        };
      });
    const overlaps = [];
    for (let first = 0; first < controls.length; first += 1) {
      for (let second = first + 1; second < controls.length; second += 1) {
        const a = controls[first];
        const b = controls[second];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) {
          overlaps.push(`${a.label} × ${b.label}`);
        }
      }
    }
    const clipped = controls
      .filter((control) => control.left < headerBox.left - 1 || control.right > headerBox.right + 1)
      .map((control) => control.label);
    return { count: controls.length, overlaps, clipped };
  });
  assert.equal(toolbarLayout.count, 13, 'toolbar renders all controls');
  assert.deepEqual(toolbarLayout.overlaps, [], 'toolbar controls do not overlap at the default window size');
  assert.deepEqual(toolbarLayout.clipped, [], 'toolbar controls stay inside the header');
  await page.screenshot({ path: path.join(screenshotsDir, '01-initial-workspace.png') });

  console.log('2. Editing the Single Album showcase slide and its watermark toggle…');
  await selectSlide(page, 1);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'showcase');
  const inspector = inspectorLocator(page);
  await inspector.getByPlaceholder('American Football', { exact: true }).fill('Blue Hours');
  await inspector.getByPlaceholder('AMERICAN FOOTBALL', { exact: true }).fill('The Paper Tides');
  await waitForPreviewText(page, 'Blue Hours');
  await waitForPreviewText(page, 'THE PAPER TIDES');
  const watermarkSwitch = inspector.getByRole('switch', { name: /Blurred cover watermark/ });
  assert.equal(await watermarkSwitch.getAttribute('aria-checked'), 'true');
  await watermarkSwitch.click();
  assert.equal(await watermarkSwitch.getAttribute('aria-checked'), 'false');
  assert.equal(await inspector.getByLabel('Watermark opacity').count(), 0);
  await watermarkSwitch.click();
  assert.equal(await watermarkSwitch.getAttribute('aria-checked'), 'true');
  assert.equal(await inspector.getByLabel('Watermark opacity').count(), 1);

  console.log('3. Navigating with the slide arrows, pagination dots and keyboard…');
  const preview = page.locator('[data-preview-frame]');
  await preview.getByRole('button', { name: 'Next slide' }).click();
  await waitForInspectorSlide(page, 3, 6);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'showcase');
  await preview.getByRole('button', { name: 'Go to slide 4' }).click();
  await waitForInspectorSlide(page, 4, 6);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'editorial');
  await page.keyboard.press('ArrowRight');
  await waitForInspectorSlide(page, 5, 6);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'featured');
  await page.keyboard.press('ArrowLeft');
  await waitForInspectorSlide(page, 4, 6);
  await preview.getByRole('button', { name: 'Previous slide' }).click();
  await waitForInspectorSlide(page, 3, 6);

  console.log('4. Editing the Featured Hero badges and projection thresholds…');
  await selectSlide(page, 4);
  await inspector.getByLabel('Hype level').selectOption('VERY LOW');
  await inspector.getByLabel('Projection score', { exact: true }).fill('34');
  await waitForPreviewText(page, 'VERY LOW');
  const badgeColors = async () =>
    page.evaluate(() => {
      const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
      if (!canvas) return {};
      const leaf = (text) =>
        [...canvas.querySelectorAll('span, div')].find(
          (element) => element.children.length === 0 && (element.textContent || '').trim() === text,
        );
      const colorOf = (text) => {
        const element = leaf(text);
        return element ? getComputedStyle(element).backgroundColor : null;
      };
      return { hype: colorOf('VERY LOW'), projection: colorOf('34') };
    });
  assert.deepEqual(await badgeColors(), {
    hype: 'rgb(230, 57, 70)',
    projection: 'rgb(230, 57, 70)',
  });
  await inspector.getByLabel('Hype level').selectOption('HIGH');
  await inspector.getByLabel('Projection score', { exact: true }).fill('75');
  await page.waitForFunction(() => {
    const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    return canvas && (canvas.textContent || '').includes('75');
  });
  const green = await page.evaluate(() => {
    const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const leaf = [...canvas.querySelectorAll('span, div')].find(
      (element) => element.children.length === 0 && (element.textContent || '').trim() === '75',
    );
    return leaf ? getComputedStyle(leaf).backgroundColor : null;
  });
  assert.equal(green, 'rgb(52, 211, 153)');

  console.log('5. Editing the Top 5 ranking heading and repeater items…');
  await selectSlide(page, 5);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'top5');
  await inspector.getByPlaceholder('TOP 5 ALBUMS').fill('BEST OF THE YEAR');
  await waitForPreviewText(page, 'BEST OF THE YEAR');
  assert.equal(await inspector.getByText('5 / 5').count(), 1);
  assert.equal(await inspector.getByPlaceholder('Album title').count(), 1);
  await inspector.getByPlaceholder('Album title').fill('Blue Hours (Deluxe)');
  await waitForPreviewText(page, 'Blue Hours (Deluxe)');
  await inspector.getByRole('button', { name: 'Remove album' }).click();
  assert.equal(await inspector.getByText('4 / 5').count(), 1);
  await inspector.getByRole('button', { name: 'Add album' }).click();
  assert.equal(await inspector.getByText('5 / 5').count(), 1);
  await waitForPreviewText(page, 'New album');
  assert.equal(
    await inspector.getByRole('button', { name: /Top 5 is full/ }).isDisabled(),
    true,
    'Top 5 repeater stops at five albums',
  );

  console.log('6. Adding a slide from the template gallery and reordering the deck…');
  await page.getByRole('button', { name: 'Add slide' }).click();
  const picker = page.getByRole('dialog', { name: 'Add a slide' });
  await picker.waitFor({ state: 'visible' });
  assert.equal(await picker.getByRole('radio').count(), 5);
  const pickerStaticMarkup = await picker.evaluate((dialog) => {
    const canvases = [...dialog.querySelectorAll('[data-slide-canvas]')];
    return {
      previews: canvases.length,
      buttons: canvases.reduce((sum, canvas) => sum + canvas.querySelectorAll('button').length, 0),
      outlines: canvases.reduce(
        (sum, canvas) => sum + canvas.querySelectorAll('[data-text-selection-outline]').length,
        0,
      ),
      handles: canvases.reduce(
        (sum, canvas) => sum + canvas.querySelectorAll('[data-text-handle]').length,
        0,
      ),
      guides: canvases.reduce(
        (sum, canvas) => sum + canvas.querySelectorAll('[data-snap-guide]').length,
        0,
      ),
    };
  });
  assert.deepEqual(
    pickerStaticMarkup,
    { previews: 5, buttons: 0, outlines: 0, handles: 0, guides: 0 },
    'template gallery previews are static: no buttons, selection outlines, handles or guides',
  );
  await page.screenshot({ path: path.join(screenshotsDir, '02-template-gallery.png') });
  await picker.getByRole('radio', { name: /Top 5 Ranking template/ }).click();
  await picker.getByRole('button', { name: 'Add Top 5 Ranking slide' }).click();
  await waitForSlideCount(page, 7);
  await waitForInspectorSlide(page, 7, 7);
  await previewCanvas(page).waitFor({ state: 'visible' });

  // Draw order check before drag: card 1 (index 1) is the showcase edited earlier.
  const titlesBeforeDrag = await cardLocator(page).locator('button[aria-label^="Select slide"]').evaluateAll(
    (nodes) => nodes.map((node) => node.textContent || ''),
  );
  assert.ok(titlesBeforeDrag[0].includes('Cover / Title'));
  assert.ok(titlesBeforeDrag[1].includes('Blue Hours'));
  await dragCard(page, 0, 1);
  const titlesAfterDrag = await cardLocator(page).locator('button[aria-label^="Select slide"]').evaluateAll(
    (nodes) => nodes.map((node) => node.textContent || ''),
  );
  assert.ok(titlesAfterDrag[0].includes('Blue Hours'), 'drag reorder moved the showcase to the top');
  assert.ok(titlesAfterDrag[1].includes('Cover / Title'), 'drag reorder pushed the cover down');
  await dragCard(page, 1, 0);
  const titlesRestored = await cardLocator(page).locator('button[aria-label^="Select slide"]').evaluateAll(
    (nodes) => nodes.map((node) => node.textContent || ''),
  );
  assert.ok(titlesRestored[0].includes('Cover / Title'), 'drag reorder restored the cover to the top');

  const addedSlideButton = cardLocator(page).nth(6).locator('button[aria-label^="Select slide"]').first();
  await addedSlideButton.focus();
  await page.keyboard.press('Alt+ArrowUp');
  await waitForInspectorSlide(page, 6, 7);
  const cardsAfterMove = await cardLocator(page).locator('button[aria-label^="Select slide"]').evaluateAll(
    (nodes) => nodes.map((node) => node.textContent || ''),
  );
  assert.ok(cardsAfterMove[5].includes('Top 5 Ranking'), 'Alt+ArrowUp moved the new slide up one slot');

  await cardLocator(page).nth(5).locator('button[aria-label^="Select slide"]').first().focus();
  await page.keyboard.press('Alt+d');
  await waitForSlideCount(page, 8);
  await waitForInspectorSlide(page, 7, 8);
  await cardLocator(page).nth(6).locator('button[aria-label^="Select slide"]').first().focus();
  await page.keyboard.press('Alt+Delete');
  await waitForSlideCount(page, 7);
  await cardLocator(page).nth(5).locator('button[aria-label^="Select slide"]').first().focus();
  await page.keyboard.press('Alt+Delete');
  await waitForSlideCount(page, 6);
  await waitForInspectorSlide(page, 6, 6);

  console.log('7. Changing global project settings (year, brand name, accent)…');
  const sidebar = page.locator('aside[aria-label="Slide deck and project settings"]');
  await sidebar.getByLabel('Year', { exact: true }).fill('2027');
  await sidebar.getByLabel('Brand name').fill('the albums club');
  await sidebar.getByRole('button', { name: 'Use Cyan accent color' }).click();
  const accentTriplet = await page.locator('[data-app="albums-collector-studio"]').evaluate((node) =>
    node.style.getPropertyValue('--accent-rgb').trim(),
  );
  assert.equal(accentTriplet, '34 207 230');
  await waitForPreviewText(page, '2027');
  await waitForPreviewText(page, 'CLUB');
  assert.equal(await previewCanvas(page).innerText().then((text) => text.includes('2026')), false);
  await page.screenshot({ path: path.join(screenshotsDir, '03-edited-workspace.png') });

  console.log('8. Batch importing metadata (validation, showcases, Top 5, replace)…');
  const openBatchImport = async () => {
    await page.getByRole('button', { name: 'Batch import JSON metadata' }).click();
    const dialog = page.getByRole('dialog', { name: 'Batch import album metadata' });
    await dialog.waitFor({ state: 'visible' });
    return dialog;
  };

  let importDialog = await openBatchImport();
  const metadataInput = importDialog.getByLabel('Album metadata JSON');
  await metadataInput.fill('{ not valid json');
  await importDialog.getByRole('alert').waitFor({ state: 'visible' });
  assert.match(await importDialog.getByRole('alert').innerText(), /JSON/i);
  assert.equal(await importDialog.getByRole('button', { name: /Import/ }).first().isDisabled(), true);

  const sevenAlbums = Array.from({ length: 7 }, (_, index) => ({
    artist: `Import Artist ${index + 1}`,
    title: `Import Album ${index + 1}`,
    genre: 'SYNTH POP',
    country: 'UK',
    hype: index === 0 ? 'HIGH' : 'MODERATE',
    projection: 90 - index * 5,
  }));
  await metadataInput.fill(JSON.stringify(sevenAlbums, null, 2));
  await importDialog.getByText('Valid metadata: 7 albums found.').waitFor({ state: 'visible' });
  await importDialog.getByRole('radio', { name: /Top 5 slides/ }).click();
  await importDialog.getByText('Creates 2 new Top 5 slides at the end of the carousel.').waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(screenshotsDir, '04-batch-import.png') });
  await importDialog.getByRole('button', { name: 'Import 7 albums' }).click();
  await waitForSlideCount(page, 8);
  await waitForInspectorSlide(page, 7, 8);
  await waitForToast(page, /Created 2 Top 5 slides from 7 imported albums\./);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'top5');
  await waitForPreviewText(page, 'Import Album 1');
  await waitForPreviewText(page, 'TOP 5 ALBUMS · PART 1');
  assert.equal(await previewCanvas(page).innerText().then((text) => text.includes('TOP 5 ALBUMS · PART 2')), false);

  importDialog = await openBatchImport();
  const replaceAlbums = Array.from({ length: 5 }, (_, index) => ({
    artist: `Replace Artist ${index + 1}`,
    title: `Replace Album ${index + 1}`,
    hype: 'LOW',
    projection: 45 + index,
  }));
  await importDialog.getByLabel('Album metadata JSON').fill(JSON.stringify(replaceAlbums));
  await importDialog.getByText('Valid metadata: 5 albums found.').waitFor({ state: 'visible' });
  await importDialog.getByRole('radio', { name: /Replace Top 5/ }).click();
  await importDialog
    .getByText('Replaces the albums in your Top 5 slide with 5 of 5 imported albums.')
    .waitFor({ state: 'visible' });
  await importDialog.getByRole('button', { name: 'Import 5 albums' }).click();
  await waitForToast(page, /Replaced the Top 5 ranking with 5 imported albums\./);
  assert.equal(await slideCount(page), 8, 'replace-top5 does not add a slide');
  await waitForPreviewText(page, 'Replace Album 1');
  assert.equal(await inspector.getByPlaceholder('Album title').count(), 1);
  assert.equal(await inspector.getByPlaceholder('Album title').inputValue(), 'Replace Album 1');

  importDialog = await openBatchImport();
  await importDialog
    .getByLabel('Album metadata JSON')
    .fill(JSON.stringify([{ artist: 'Solo Import', title: 'Single Import Album', coverImage: undefined }]));
  await importDialog.getByText('Valid metadata: 1 album found.').waitFor({ state: 'visible' });
  await importDialog.getByRole('radio', { name: /Single album slides/ }).click();
  await importDialog.getByRole('button', { name: 'Import 1 album' }).click();
  await waitForSlideCount(page, 9);
  await waitForInspectorSlide(page, 9, 9);
  await waitForToast(page, /Imported 1 album as Single Album slides\./);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'showcase');
  await waitForPreviewText(page, 'Single Import Album');
  // Remove the imported showcase with the keyboard to return to 8 slides.
  await cardLocator(page).nth(8).locator('button[aria-label^="Select slide"]').first().focus();
  await page.keyboard.press('Alt+Delete');
  await waitForSlideCount(page, 8);

  console.log('9. Exporting PNGs through the real Electron IPC pipeline…');
  await stubFileDialogs(app);

  await clearToasts(page);
  await selectSlide(page, 1);
  await waitForPreviewText(page, 'Blue Hours');
  const exportNavigation = await page.evaluate(() => {
    const hasArrow = (root) =>
      Boolean(root?.querySelector('path[d^="M22.5 7.5"], path[d^="M13.5 7.5"]'));
    const hasDots = (root) =>
      Boolean(
        root &&
          [...root.querySelectorAll('span')].some(
            (span) => span.style.width === '14px' && span.style.borderRadius === '50%',
          ),
      );
    const staticCounts = (roots) =>
      roots.reduce(
        (counts, root) => ({
          buttons: counts.buttons + root.querySelectorAll('button').length,
          outlines: counts.outlines + root.querySelectorAll('[data-text-selection-outline]').length,
          handles: counts.handles + root.querySelectorAll('[data-text-handle]').length,
          guides: counts.guides + root.querySelectorAll('[data-snap-guide]').length,
          editing: counts.editing + root.querySelectorAll('[data-text-editing="true"]').length,
        }),
        { buttons: 0, outlines: 0, handles: 0, guides: 0, editing: 0 },
      );
    return {
      exportArrows: [...document.querySelectorAll('[data-export-slide]')].some(hasArrow),
      exportDots: [...document.querySelectorAll('[data-export-slide]')].some(hasDots),
      previewArrows: hasArrow(document.querySelector('[data-preview-frame]')),
      exportStatic: staticCounts([...document.querySelectorAll('[data-export-slide]')]),
      exportSlides: document.querySelectorAll('[data-export-slide]').length,
      thumbnailStatic: staticCounts([
        ...document.querySelectorAll('[data-slide-card] [data-slide-canvas]'),
      ]),
      thumbnails: document.querySelectorAll('[data-slide-card] [data-slide-canvas]').length,
    };
  });
  assert.equal(exportNavigation.exportArrows, false, 'export stage omits navigation arrows');
  assert.equal(exportNavigation.exportDots, false, 'export stage omits pagination dots');
  assert.equal(exportNavigation.previewArrows, true, 'workspace preview keeps navigation arrows');
  assert.equal(exportNavigation.exportSlides, 8, 'every slide is mounted on the export stage');
  assert.deepEqual(
    exportNavigation.exportStatic,
    { buttons: 0, outlines: 0, handles: 0, guides: 0, editing: 0 },
    'PNG/video export stage renders no buttons, selection outlines, handles or snap guides',
  );
  assert.equal(exportNavigation.thumbnails, 8, 'every slide is rendered as a sidebar thumbnail');
  assert.deepEqual(
    exportNavigation.thumbnailStatic,
    { buttons: 0, outlines: 0, handles: 0, guides: 0, editing: 0 },
    'sidebar thumbnails render static markup without controls or selection guides',
  );
  await page.getByRole('button', { name: 'Export slide' }).click();
  await waitForToast(page, /Exported slide-02\.png \(1080 × 1350\)/);
  const single = assertPng1080x1350(path.join(outDir, 'slide-02.png'));
  console.log(`   single export: slide-02.png ${single.width}×${single.height}, ${single.bytes} bytes`);

  // Static slide → silent 5-second 1080×1350 H.264/AAC MP4.
  await clearToasts(page);
  await selectSlide(page, 0);
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await waitForToast(page, /Exported slide-01\.mp4 \(1080 × 1350, 5s MP4\)/, 60_000);
  const staticMp4 = inspectMp4(path.join(outDir, 'slide-01.mp4'));
  assert.equal(staticMp4.video.width, 1080, 'static MP4 width');
  assert.equal(staticMp4.video.height, 1350, 'static MP4 height');
  assert.ok(Math.abs(staticMp4.durationSeconds - 5) <= 0.5, `static MP4 duration ${staticMp4.durationSeconds}s`);
  assert.ok(staticMp4.hasMfra, 'static MP4 is finalized with an mfra index');
  const staticPlayback = await probeMp4Playback(page, path.join(outDir, 'slide-01.mp4'));
  assert.equal(staticPlayback.width, 1080);
  assert.equal(staticPlayback.height, 1350);
  assert.ok(Math.abs(staticPlayback.duration - 5) <= 0.6, 'static MP4 plays as ~5s');
  assert.ok(staticPlayback.frameA.bright > 1000, 'static MP4 contains the rendered slide text');
  assert.ok(staticPlayback.audio.rms < 0.01, `static MP4 audio stays silent (rms ${staticPlayback.audio.rms})`);
  console.log(
    `   static MP4: slide-01.mp4 ${staticMp4.bytes} bytes, ${staticMp4.durationSeconds.toFixed(2)}s, audio rms ${staticPlayback.audio.rms.toFixed(4)}`,
  );

  await clearToasts(page);
  await selectSlide(page, 1);
  const carouselStarted = Date.now();
  await page.getByRole('button', { name: 'Export carousel' }).click();
  await waitForToast(page, /Exported 8 PNGs \(slide-01\.png → slide-08\.png\)/, 180_000);
  console.log(`   carousel export: 8 PNGs in ${((Date.now() - carouselStarted) / 1000).toFixed(1)}s`);
  for (let index = 0; index < 8; index += 1) {
    assertPng1080x1350(path.join(carouselDir, `slide-${String(index + 1).padStart(2, '0')}.png`));
  }
  assert.equal(fs.existsSync(path.join(carouselDir, 'slide-09.png')), false);
  for (const name of fs.readdirSync(carouselDir)) {
    if (name.endsWith('.png')) {
      // Keep QA copies of the exported slides for visual review.
      fs.copyFileSync(path.join(carouselDir, name), path.join(screenshotsDir, name));
    }
  }

  console.log('10. Saving, loading, copying project JSON and the Ctrl+S shortcut…');
  await clearToasts(page);
  await page.getByRole('button', { name: 'Save project as JSON' }).click();
  await waitForToast(page, /Saved project to/);
  assert.ok(fs.existsSync(projectFile), 'project JSON was written by the main process');
  const savedProject = JSON.parse(fs.readFileSync(projectFile, 'utf8'));
  assert.equal(savedProject.slides.length, 8);
  assert.deepEqual(savedProject.settings, {
    year: '2027',
    brandName: 'THE ALBUMS CLUB',
    accentColor: '#22CFE6',
    headlineFont: 'Anton',
    bodyFont: 'Inter',
  });
  const savedShowcase = savedProject.slides.find((slide) => slide.id === 'showcase-american-football');
  assert.equal(savedShowcase.title, 'Blue Hours');
  assert.equal(savedShowcase.artist, 'THE PAPER TIDES');

  await clearToasts(page);
  await selectSlide(page, 0);
  await inspector.locator('textarea').first().fill('LOAD CHECK\nHEADLINE');
  await waitForPreviewText(page, 'LOAD CHECK');
  await page.getByRole('button', { name: 'Load project from JSON' }).click();
  await waitForToast(page, /Loaded/);
  await waitForSlideCount(page, 8);
  await waitForInspectorSlide(page, 1, 8);
  await waitForPreviewText(page, 'THE BEST');
  assert.equal(await previewCanvas(page).innerText().then((text) => text.includes('LOAD CHECK')), false);

  await clearToasts(page);
  await page.getByRole('button', { name: 'Copy project JSON' }).click();
  await waitForToast(page, /Project JSON copied to the clipboard\./);
  const clipboardText = await app.evaluate(({ clipboard }) => clipboard.readText());
  const clipboardProject = JSON.parse(clipboardText);
  assert.equal(clipboardProject.slides.length, 8);
  assert.equal(clipboardProject.settings.year, '2027');

  await clearToasts(page);
  await page.keyboard.press('Control+s');
  await waitForToast(page, /Saved project to/);

  console.log('11. Checking autosave persistence across an app restart…');
  await clearToasts(page);
  await page.waitForTimeout(900);
  const storageState = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const request = indexedDB.open('albums-collector-studio');
        request.onerror = () => resolve(false);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('workspace', 'readonly');
          const get = tx.objectStore('workspace').get('current-project');
          get.onsuccess = () => resolve(Boolean(get.result));
          get.onerror = () => resolve(false);
        };
      }),
  );
  assert.equal(storageState, true, 'project is persisted to IndexedDB');
  await app.close();
  await new Promise((resolve) => setTimeout(resolve, 700));

  ({ app, page } = await launchApp());
  await stubFileDialogs(app);
  await waitForToast(page, /Restored your autosaved workspace/);
  await waitForSlideCount(page, 8);
  await waitForInspectorSlide(page, 1, 8);
  const restoredSidebar = page.locator('aside[aria-label="Slide deck and project settings"]');
  assert.equal(await restoredSidebar.getByLabel('Year', { exact: true }).inputValue(), '2027');
  assert.equal(await restoredSidebar.getByLabel('Brand name').inputValue(), 'THE ALBUMS CLUB');
  await waitForPreviewText(page, 'THE BEST');
  await clearToasts(page);
  await selectSlide(page, 1);
  await waitForPreviewText(page, 'Blue Hours');
  await page.screenshot({ path: path.join(screenshotsDir, '05-restored-workspace.png') });

  console.log('12. Selecting, dragging, snapping and restyling text layers, then resetting…');
  const previewBox = async () => {
    const box = await previewCanvas(page).boundingBox();
    assert.ok(box, 'preview canvas is visible for text editing');
    return box;
  };
  const canvasPoint = (box, x, y) => ({
    x: box.x + (x / 1080) * box.width,
    y: box.y + (y / 1350) * box.height,
  });
  const clickTextLayer = async (layerId) => {
    const layer = previewCanvas(page).locator(`[data-text-layer="${layerId}"]`);
    const box = await layer.boundingBox();
    assert.ok(box, `${layerId} layer is visible`);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  await clickTextLayer('title');
  const titlePanel = inspectorLocator(page).locator('[data-selected-text-panel="title"]');
  await titlePanel.waitFor({ state: 'visible' });
  assert.equal(
    await previewCanvas(page).locator('[data-text-layer="title"]').getAttribute('data-selected'),
    'true',
  );
  assert.equal(await previewCanvas(page).locator('[data-text-selection-outline]').count(), 1);
  assert.equal(await previewCanvas(page).locator('[data-text-handle]').count(), 4);
  assert.ok(await page.getByText('Text selected', { exact: true }).isVisible());
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'X position' }).inputValue(), '90');
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'Y position' }).inputValue(), '1020');
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'Font size' }).inputValue(), '54');
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'Line height' }).inputValue(), '1.12');
  assert.equal(
    await titlePanel.getByRole('button', { name: 'Align center' }).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(await titlePanel.getByLabel('Selected text content').inputValue(), 'Blue Hours');

  // Drag near the canvas centre / artist box: snaps horizontally back to x=90 and
  // shows a snap guide while the pointer is down, then clears guides on release.
  const beforeDragBox = await previewBox();
  const start = canvasPoint(beforeDragBox, 300, 1050);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - (8 / 1080) * beforeDragBox.width, start.y + (40 / 1350) * beforeDragBox.height, {
    steps: 8,
  });
  await page.waitForTimeout(150);
  const duringDrag = await page.evaluate(() => {
    const layer = document.querySelector('[data-preview-frame] [data-text-layer="title"]');
    const guideX = document.querySelector('[data-preview-frame] [data-snap-guide="x"]');
    return {
      left: layer?.style.left ?? '',
      top: layer?.style.top ?? '',
      guideX: Boolean(guideX),
      guides: document.querySelectorAll('[data-preview-frame] [data-snap-guide]').length,
    };
  });
  assert.equal(duringDrag.guideX, true, 'vertical snap guide appears while dragging near alignment targets');
  assert.equal(duringDrag.guides >= 1, true);
  assert.equal(duringDrag.left, '90px', 'horizontal drag snapped the title back to its snapped x');
  assert.notEqual(duringDrag.top, '1020px', 'vertical drag moved the title layer');
  await page.mouse.up();
  await page.waitForFunction(
    () => document.querySelectorAll('[data-preview-frame] [data-snap-guide]').length === 0,
    null,
    { timeout: 5000 },
  );
  await page.waitForFunction(
    () => {
      const input = document.querySelector(
        '[data-selected-text-panel="title"] input[aria-label="Y position"]',
      );
      return Boolean(input && input.value !== '1020');
    },
    null,
    { timeout: 5000 },
  );
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'X position' }).inputValue(), '90');

  await titlePanel.getByRole('spinbutton', { name: 'Font size' }).fill('72');
  await titlePanel.getByRole('spinbutton', { name: 'Font size' }).press('Enter');
  await page.waitForFunction(() => {
    const preview = document.querySelector('[data-preview-frame] [data-text-layer="title"] > div');
    const exported = document.querySelector('[data-export-slide="1"] [data-text-layer="title"] > div');
    return preview?.style.fontSize === '72px' && exported?.style.fontSize === '72px';
  });
  await titlePanel.getByRole('spinbutton', { name: 'Line height' }).fill('1.3');
  await titlePanel.getByRole('spinbutton', { name: 'Line height' }).press('Enter');
  await page.waitForFunction(
    () =>
      document.querySelector('[data-preview-frame] [data-text-layer="title"] > div')?.style
        .lineHeight === '1.3',
    null,
    { timeout: 5000 },
  );
  await titlePanel.getByRole('button', { name: 'Align right' }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-preview-frame] [data-text-layer="title"]')?.style
        .textAlign === 'right',
    null,
    { timeout: 5000 },
  );
  await titlePanel.getByLabel('Selected text content').fill('CLOVER HIGHWAY');
  await page.waitForFunction(() => {
    const preview = document.querySelector('[data-preview-frame] [data-text-layer="title"]');
    return Boolean(preview && (preview.textContent || '').includes('CLOVER HIGHWAY'));
  });
  assert.equal(
    await inspectorLocator(page).getByPlaceholder('American Football', { exact: true }).inputValue(),
    'CLOVER HIGHWAY',
  );
  assert.equal(await titlePanel.getByText('Custom', { exact: true }).count(), 1);

  const parity = await page.evaluate(() => {
    const read = (root) => {
      const layer = root?.querySelector('[data-text-layer="title"]');
      const inner = layer?.firstElementChild;
      return layer && inner
        ? {
            left: layer.style.left,
            top: layer.style.top,
            width: layer.style.width,
            textAlign: layer.style.textAlign,
            fontSize: inner.style.fontSize,
            lineHeight: inner.style.lineHeight,
            text: inner.textContent,
          }
        : null;
    };
    return {
      preview: read(document.querySelector('[data-preview-frame]')),
      exported: read(document.querySelector('[data-export-slide="1"]')),
    };
  });
  assert.deepEqual(parity.exported, parity.preview, 'export stage renders identical text overrides');
  assert.equal(parity.preview.fontSize, '72px');
  assert.equal(parity.preview.lineHeight, '1.3');
  assert.equal(parity.preview.textAlign, 'right');
  assert.equal(parity.preview.text, 'CLOVER HIGHWAY');

  await clearToasts(page);
  await page.getByRole('button', { name: 'Copy project JSON' }).click();
  await waitForToast(page, /Project JSON copied to the clipboard\./);
  const overrideProject = JSON.parse(await app.evaluate(({ clipboard }) => clipboard.readText()));
  const editedShowcase = overrideProject.slides.find((slide) => slide.id === 'showcase-american-football');
  assert.equal(editedShowcase.title, 'CLOVER HIGHWAY');
  assert.ok(editedShowcase.textOverrides?.title, 'slide JSON stores the selected layer override');
  assert.equal(editedShowcase.textOverrides.title.fontSize, 72);
  assert.equal(editedShowcase.textOverrides.title.align, 'right');
  assert.equal(editedShowcase.textOverrides.title.lineHeight, 1.3);
  assert.ok(editedShowcase.textOverrides.title.y > 1020, 'stored y override moved down');
  assert.equal('x' in editedShowcase.textOverrides.title, false, 'snapped x stays at the template default');

  await clearToasts(page);
  await titlePanel.getByRole('button', { name: 'Reset Position & Size' }).click();
  await page.waitForFunction(() => {
    const layer = document.querySelector('[data-preview-frame] [data-text-layer="title"]');
    const inner = layer?.firstElementChild;
    return (
      layer?.style.left === '90px' &&
      layer?.style.top === '1020px' &&
      layer?.style.textAlign === 'center' &&
      inner?.style.fontSize === '54px' &&
      inner?.style.lineHeight === '1.12'
    );
  });
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'X position' }).inputValue(), '90');
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'Y position' }).inputValue(), '1020');
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'Font size' }).inputValue(), '54');
  assert.equal(await titlePanel.getByRole('spinbutton', { name: 'Line height' }).inputValue(), '1.12');
  assert.equal(
    await titlePanel.getByRole('button', { name: 'Align center' }).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(await titlePanel.getByLabel('Selected text content').inputValue(), 'CLOVER HIGHWAY');
  assert.equal(await titlePanel.getByText('Custom', { exact: true }).count(), 0);

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[data-selected-text-panel]'));
  assert.equal(
    await previewCanvas(page).locator('[data-text-layer="title"]').getAttribute('data-selected'),
    null,
  );
  assert.equal(await previewCanvas(page).locator('[data-text-selection-outline]').count(), 0);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'showcase');

  // Clicking a text layer selects it; clicking the canvas background deselects.
  await clickTextLayer('title');
  await inspectorLocator(page).locator('[data-selected-text-panel="title"]').waitFor({ state: 'visible' });
  const backgroundBox = await previewBox();
  const background = canvasPoint(backgroundBox, 20, 1200);
  await page.mouse.click(background.x, background.y);
  await page.waitForFunction(() => !document.querySelector('[data-selected-text-panel]'));
  assert.equal(
    await previewCanvas(page).locator('[data-text-layer="title"]').getAttribute('data-selected'),
    null,
  );

  // Chrome text layers are selectable too and expose their editable copy.
  await clickTextLayer('chrome.year');
  const yearPanel = inspectorLocator(page).locator('[data-selected-text-panel="chrome.year"]');
  await yearPanel.waitFor({ state: 'visible' });
  assert.equal(await yearPanel.getByLabel('Selected text content').inputValue(), '2027');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[data-selected-text-panel]'));

  console.log('13. Switching between Square 1080×1080 and Vertical 1080×1350 canvas presets…');
  assert.equal(await previewCanvas(page).getAttribute('data-slide-format'), 'vertical');
  const verticalLayout = await page.evaluate(() => {
    const root = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const layer = root?.querySelector('[data-text-layer="title"]');
    const inner = layer?.firstElementChild;
    return {
      format: root?.getAttribute('data-slide-format'),
      height: root?.getAttribute('data-slide-height'),
      canvasWidth: root?.style.width,
      canvasHeight: root?.style.height,
      left: layer?.style.left,
      top: layer?.style.top,
      fontSize: inner?.style.fontSize,
    };
  });
  assert.equal(verticalLayout.format, 'vertical');
  assert.equal(verticalLayout.height, '1350');
  assert.equal(verticalLayout.canvasWidth, '1080px');
  assert.equal(verticalLayout.canvasHeight, '1350px');
  assert.equal(verticalLayout.left, '90px');
  assert.equal(verticalLayout.top, '1020px');
  assert.equal(verticalLayout.fontSize, '54px');
  const verticalFrameBox = await page.locator('[data-preview-frame]').boundingBox();
  assert.ok(verticalFrameBox, 'preview frame is visible');
  assert.ok(
    Math.abs(verticalFrameBox.width / verticalFrameBox.height - 0.8) < 0.02,
    `vertical preview frame is 4:5 (${verticalFrameBox.width}×${verticalFrameBox.height})`,
  );

  await clearToasts(page);
  await page.getByRole('button', { name: 'Square canvas 1080 × 1080' }).click();
  await waitForToast(
    page,
    /Canvas set to Square 1080 × 1080\. Text and overlays keep their proportional positions\./,
  );
  assert.equal(
    await page.getByRole('button', { name: 'Square canvas 1080 × 1080' }).getAttribute('aria-pressed'),
    'true',
    'square preset button reflects the active canvas format',
  );
  await page.waitForFunction(() => {
    const preview = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const exported = document.querySelector('[data-export-slide="1"] [data-slide-canvas]');
    return (
      preview?.getAttribute('data-slide-format') === 'square' &&
      preview.getAttribute('data-slide-height') === '1080' &&
      exported?.getAttribute('data-slide-format') === 'square' &&
      exported.getAttribute('data-slide-height') === '1080'
    );
  });
  const squareLayout = await page.evaluate(() => {
    const root = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const layer = root?.querySelector('[data-text-layer="title"]');
    const inner = layer?.firstElementChild;
    const exported = document.querySelector('[data-export-slide="1"] [data-slide-canvas]');
    const exportedLayer = exported?.querySelector('[data-text-layer="title"]');
    const exportedInner = exportedLayer?.firstElementChild;
    return {
      canvasWidth: root?.style.width,
      canvasHeight: root?.style.height,
      left: layer?.style.left,
      top: layer?.style.top,
      fontSize: inner?.style.fontSize,
      exportWidth: exported?.style.width,
      exportHeight: exported?.style.height,
      exportedLeft: exportedLayer?.style.left,
      exportedTop: exportedLayer?.style.top,
      exportedFontSize: exportedInner?.style.fontSize,
    };
  });
  assert.equal(squareLayout.canvasWidth, '1080px');
  assert.equal(squareLayout.canvasHeight, '1080px');
  assert.equal(squareLayout.exportWidth, '1080px');
  assert.equal(squareLayout.exportHeight, '1080px');
  assert.equal(squareLayout.left, verticalLayout.left, 'square keeps horizontal text position');
  assert.equal(squareLayout.top, '816px', 'square scales vertical text position proportionally by 0.8');
  assert.equal(squareLayout.fontSize, '43.2px', 'square scales font size proportionally by 0.8');
  assert.deepEqual(
    [squareLayout.exportedLeft, squareLayout.exportedTop, squareLayout.exportedFontSize],
    [squareLayout.left, squareLayout.top, squareLayout.fontSize],
    'export stage renders the square text geometry identically to the preview',
  );
  const squareFrameBox = await page.locator('[data-preview-frame]').boundingBox();
  assert.ok(squareFrameBox, 'square preview frame is visible');
  assert.ok(
    Math.abs(squareFrameBox.width / squareFrameBox.height - 1) < 0.02,
    `square preview frame is 1:1 (${squareFrameBox.width}×${squareFrameBox.height})`,
  );
  await page.screenshot({ path: path.join(screenshotsDir, '08-square-preset.png') });

  // Square preset → 1080×1080 PNG, project JSON and static MP4.
  await clearToasts(page);
  await page.getByRole('button', { name: 'Export slide' }).click();
  await waitForToast(page, /Exported slide-02\.png \(1080 × 1080\)/, 30_000);
  const squarePng = assertPng1080x1080(path.join(outDir, 'slide-02.png'));
  console.log(`   square PNG: slide-02.png ${squarePng.width}×${squarePng.height}, ${squarePng.bytes} bytes`);

  await clearToasts(page);
  await page.getByRole('button', { name: 'Copy project JSON' }).click();
  await waitForToast(page, /Project JSON copied to the clipboard\./);
  const squareProject = JSON.parse(await app.evaluate(({ clipboard }) => clipboard.readText()));
  assert.equal(squareProject.settings.canvasFormat, 'square', 'square preset is serialised in project JSON');

  await clearToasts(page);
  await selectSlide(page, 0);
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await waitForToast(page, /Exported slide-01\.mp4 \(1080 × 1080, 5s MP4\)/, 60_000);
  const squareMp4 = inspectMp4(path.join(outDir, 'slide-01.mp4'));
  assert.equal(squareMp4.video.width, 1080, 'square MP4 width');
  assert.equal(squareMp4.video.height, 1080, 'square MP4 height');
  assert.ok(Math.abs(squareMp4.durationSeconds - 5) <= 0.5, `square MP4 duration ${squareMp4.durationSeconds}s`);
  const squarePlayback = await probeMp4Playback(page, path.join(outDir, 'slide-01.mp4'));
  assert.equal(squarePlayback.width, 1080);
  assert.equal(squarePlayback.height, 1080);
  assert.ok(Math.abs(squarePlayback.duration - 5) <= 0.7, `square MP4 plays as ~5s (${squarePlayback.duration}s)`);
  console.log(
    `   square static MP4: slide-01.mp4 ${squareMp4.bytes} bytes, ${squareMp4.durationSeconds.toFixed(2)}s`,
  );

  await clearToasts(page);
  await page.getByRole('button', { name: 'Vertical canvas 1080 × 1350' }).click();
  await waitForToast(
    page,
    /Canvas set to Vertical 1080 × 1350\. Text and overlays keep their proportional positions\./,
  );
  await page.waitForFunction(
    () =>
      document.querySelector('[data-preview-frame] [data-slide-canvas]')?.getAttribute(
        'data-slide-format',
      ) === 'vertical',
    null,
    { timeout: 5000 },
  );
  await selectSlide(page, 1);
  const restoredVertical = await page.evaluate(() => {
    const root = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const layer = root?.querySelector('[data-text-layer="title"]');
    const inner = layer?.firstElementChild;
    return {
      format: root?.getAttribute('data-slide-format'),
      height: root?.getAttribute('data-slide-height'),
      canvasWidth: root?.style.width,
      canvasHeight: root?.style.height,
      left: layer?.style.left,
      top: layer?.style.top,
      fontSize: inner?.style.fontSize,
    };
  });
  assert.deepEqual(
    restoredVertical,
    verticalLayout,
    'switching back to vertical restores the proportional text geometry',
  );
  await clearToasts(page);
  await page.getByRole('button', { name: 'Copy project JSON' }).click();
  await waitForToast(page, /Project JSON copied to the clipboard\./);
  const backToVertical = JSON.parse(await app.evaluate(({ clipboard }) => clipboard.readText()));
  assert.equal(
    'canvasFormat' in backToVertical.settings,
    false,
    'switching back to vertical removes the optional canvasFormat key',
  );

  console.log('14. Starting a blank project and restoring the demo from New project…');
  await clearToasts(page);
  await page.getByRole('button', { name: 'New project' }).click();
  const newDialog = page.getByRole('dialog', { name: 'Start a new project' });
  await newDialog.waitFor({ state: 'visible' });
  await newDialog.getByRole('button', { name: 'Start blank project' }).click();
  await waitForSlideCount(page, 1);
  await waitForInspectorSlide(page, 1, 1);
  await waitForToast(page, /Started a new blank project\./);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'cover');
  await waitForPreviewText(page, 'YOUR HEADLINE');
  assert.equal(await page.title(), 'Untitled project — Albums Collector Studio');
  assert.equal(await restoredSidebar.getByLabel('Year', { exact: true }).inputValue(), '2027');
  assert.equal(await restoredSidebar.getByLabel('Brand name').inputValue(), 'THE ALBUMS CLUB');

  await clearToasts(page);
  await page.getByRole('button', { name: 'New project' }).click();
  const newDialogAgain = page.getByRole('dialog', { name: 'Start a new project' });
  await newDialogAgain.waitFor({ state: 'visible' });
  await newDialogAgain.getByRole('button', { name: 'Load demo project' }).click();
  await waitForSlideCount(page, 6);
  await waitForInspectorSlide(page, 1, 6);
  await waitForToast(page, /Loaded the six-slide demo project\./);
  assert.equal(await previewCanvas(page).getAttribute('data-slide-canvas'), 'cover');
  assert.equal(await page.title(), 'Year in Review 2026 — Albums Collector Studio');
  assert.equal(await restoredSidebar.getByLabel('Year', { exact: true }).inputValue(), '2026');
  assert.equal(await restoredSidebar.getByLabel('Brand name').inputValue(), 'THE ALBUMS COLLECTOR');

  console.log('15. Renaming the project, hiding the year and using a video backdrop…');
  await clearToasts(page);
  await page.getByLabel('Project name').fill('asd');
  await restoredSidebar.getByLabel('Year', { exact: true }).fill('');
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
      const text = canvas?.textContent ?? '';
      return text.includes('ASD') && !text.includes('YEAR IN REVIEW') && !text.includes('2026');
    },
    null,
    { timeout: 10_000 },
  );
  assert.equal(await page.title(), 'asd — Albums Collector Studio');
  await page.screenshot({ path: path.join(screenshotsDir, '06-project-name-blank-year.png') });

  console.log('   Choosing bundled headline/body fonts and checking live preview + export.');
  const headlinePicker = restoredSidebar.locator('[data-font-picker="headline"]');
  const bodyPicker = restoredSidebar.locator('[data-font-picker="body"]');
  assert.equal(await headlinePicker.getByRole('radio').count(), 6, 'six headline font choices');
  assert.equal(await bodyPicker.getByRole('radio').count(), 4, 'four body font choices');
  await headlinePicker.getByRole('radio', { name: 'Headline font Playfair Display' }).click();
  await bodyPicker.getByRole('radio', { name: 'Body font DM Sans' }).click();
  assert.equal(
    await headlinePicker
      .getByRole('radio', { name: 'Headline font Playfair Display' })
      .getAttribute('aria-checked'),
    'true',
  );
  assert.equal(
    await bodyPicker.getByRole('radio', { name: 'Body font DM Sans' }).getAttribute('aria-checked'),
    'true',
  );
  const fontStyles = await page.evaluate(async () => {
    await document.fonts.load('800 100px "Playfair Display"');
    await document.fonts.load('400 16px "DM Sans"');
    await document.fonts.ready;
    const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const leaf = (root, text) =>
      [...root.querySelectorAll('div, span')].find(
        (element) => element.children.length === 0 && (element.textContent || '').trim() === text,
      );
    const kicker = leaf(canvas, 'ASD');
    const brand = leaf(canvas, 'COLLECTOR');
    const exportKicker = leaf(document.querySelector('[data-export-slide]'), 'ASD');
    return {
      previewKicker: kicker ? getComputedStyle(kicker).fontFamily : '',
      previewBrand: brand ? getComputedStyle(brand).fontFamily : '',
      exportKicker: exportKicker ? getComputedStyle(exportKicker).fontFamily : '',
      playfairLoaded: document.fonts.check('800 100px "Playfair Display"'),
      dmSansLoaded: document.fonts.check('400 16px "DM Sans"'),
    };
  });
  assert.ok(fontStyles.previewKicker.includes('Playfair Display'), 'preview uses Playfair Display');
  assert.ok(fontStyles.previewBrand.includes('DM Sans'), 'preview uses DM Sans');
  assert.ok(fontStyles.exportKicker.includes('Playfair Display'), 'export stage uses selected font');
  assert.equal(fontStyles.playfairLoaded, true, 'Playfair Display loads offline');
  assert.equal(fontStyles.dmSansLoaded, true, 'DM Sans loads offline');

  // Export with the selected font, then switch the headline font and compare PNG
  // bytes to prove html-to-image embeds the chosen family, not only Anton.
  await clearToasts(page);
  await page.getByRole('button', { name: 'Export slide' }).click();
  await waitForToast(page, /Exported slide-01\.png \(1080 × 1350\)/, 30_000);
  const playfairPng = fs.readFileSync(path.join(outDir, 'slide-01.png'));
  assertPng1080x1350(path.join(outDir, 'slide-01.png'));

  await clearToasts(page);
  await headlinePicker.getByRole('radio', { name: 'Headline font Bebas Neue' }).click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
    const leaf = [...(canvas?.querySelectorAll('div, span') ?? [])].find(
      (element) => element.children.length === 0 && (element.textContent || '').trim() === 'ASD',
    );
    return Boolean(leaf && getComputedStyle(leaf).fontFamily.includes('Bebas Neue'));
  });
  await page.getByRole('button', { name: 'Export slide' }).click();
  await waitForToast(page, /Exported slide-01\.png \(1080 × 1350\)/, 30_000);
  const bebasPng = fs.readFileSync(path.join(outDir, 'slide-01.png'));
  assertPng1080x1350(path.join(outDir, 'slide-01.png'));
  assert.equal(playfairPng.equals(bebasPng), false, 'PNG export changes with selected headline font');

  // Blank year, project name and chosen fonts should survive an autosave reload.
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForSelector('[data-preview-frame] [data-slide-canvas]', { timeout: 40_000 });
  await waitForPreviewText(page, 'ASD');
  const reloadedSidebar = page.locator('aside[aria-label="Slide deck and project settings"]');
  assert.equal(await page.getByLabel('Project name').inputValue(), 'asd');
  assert.equal(await reloadedSidebar.getByLabel('Year', { exact: true }).inputValue(), '');
  assert.equal(
    await reloadedSidebar
      .locator('[data-font-picker="headline"] [data-font-family="Bebas Neue"]')
      .getAttribute('aria-checked'),
    'true',
    'chosen headline font persists across reload',
  );
  assert.equal(
    await reloadedSidebar
      .locator('[data-font-picker="body"] [data-font-family="DM Sans"]')
      .getAttribute('aria-checked'),
    'true',
    'chosen body font persists across reload',
  );
  assert.equal(
    await previewCanvas(page).innerText().then((text) => text.includes('2026') || text.includes('YEAR IN REVIEW')),
    false,
  );

  const videoInspector = inspectorLocator(page);
  await videoInspector
    .locator('input[type=file]')
    .first()
    .setInputFiles(path.join(root, 'tests', 'fixtures', 'tiny-clip.webm'));
  await videoInspector.getByText('Video ready').waitFor({ state: 'visible', timeout: 10_000 });
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('[data-preview-frame] [data-slide-canvas]');
      const video = canvas?.querySelector('video[data-slide-video="watermark"]');
      return Boolean(video && video.readyState >= 2 && video.videoWidth > 0);
    },
    null,
    { timeout: 20_000 },
  );

  const videoSoundState = () =>
    page.evaluate(() => {
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      const exportVideo = document.querySelector(
        '[data-export-slide] video[data-slide-video="watermark"]',
      );
      return {
        previewMuted: preview ? preview.muted : null,
        previewVolume: preview ? preview.volume : null,
        previewPaused: preview ? preview.paused : null,
        exportMuted: exportVideo ? exportVideo.muted : null,
      };
    });

  const silentVideo = await videoSoundState();
  assert.equal(silentVideo.previewMuted, true, 'video backdrops start muted');
  assert.equal(silentVideo.previewPaused, false, 'video backdrops loop in preview');
  assert.equal(silentVideo.exportMuted, true, 'export stage stays muted');

  const soundSwitch = videoInspector.getByRole('switch', { name: /Play video with sound/ });
  assert.equal(await soundSwitch.getAttribute('aria-checked'), 'false');
  await soundSwitch.click();
  assert.equal(await soundSwitch.getAttribute('aria-checked'), 'true');
  await page.waitForFunction(
    () => {
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      return Boolean(preview && preview.muted === false && preview.paused === false);
    },
    null,
    { timeout: 10_000 },
  );
  assert.equal(await videoInspector.getByLabel('Video volume').count(), 1, 'volume slider appears when sound is on');
  const soundVideo = await videoSoundState();
  assert.equal(soundVideo.previewMuted, false, 'sound toggle unmutes preview video');
  assert.equal(soundVideo.previewVolume, 1);
  assert.equal(soundVideo.exportMuted, true, 'export stage and thumbnails remain silent');
  await page.screenshot({ path: path.join(screenshotsDir, '07-video-sound-font.png') });

  // Reload to prove the uploaded video and its per-slide sound toggle survive autosave.
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForSelector('[data-preview-frame] [data-slide-canvas]', { timeout: 40_000 });
  await page.waitForFunction(
    () => {
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      return Boolean(preview && preview.readyState >= 2 && preview.videoWidth > 0 && preview.muted === false);
    },
    null,
    { timeout: 20_000 },
  );
  const reloadedVideoInspector = inspectorLocator(page);
  assert.equal(
    await reloadedVideoInspector
      .getByRole('switch', { name: /Play video with sound/ })
      .getAttribute('aria-checked'),
    'true',
    'per-slide sound toggle persists across reload',
  );
  const restoredSound = await videoSoundState();
  assert.equal(restoredSound.previewMuted, false, 'restored video preview stays unmuted');
  assert.equal(restoredSound.exportMuted, true, 'export stage stays muted after reload');

  await clearToasts(page);
  await page.getByRole('button', { name: 'Export slide' }).click();
  await waitForToast(page, /Exported slide-01\.png \(1080 × 1350\)/);
  const videoExport = assertPng1080x1350(path.join(outDir, 'slide-01.png'));
  console.log(`   video export: slide-01.png ${videoExport.width}×${videoExport.height}, ${videoExport.bytes} bytes`);
  const videoPixels = await page.evaluate(async (dataUrl) => {
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 108;
    canvas.height = 108;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, 108, 108);
    const pixels = context.getImageData(0, 0, 108, 108).data;
    let colored = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const r = pixels[index];
      const g = pixels[index + 1];
      const b = pixels[index + 2];
      // The Cover backdrop is dimmed (26% opacity, blur and gradient), so the
      // video's pink/cyan frame tint is visible but not fully saturated.
      if (Math.max(r, g, b) - Math.min(r, g, b) > 12) colored += 1;
    }
    return colored;
  }, `data:image/png;base64,${fs.readFileSync(path.join(outDir, 'slide-01.png')).toString('base64')}`);
  assert.ok(videoPixels > 1500, `exported PNG contains the decoded video frame (${videoPixels} tinted samples)`);

  // Replace the silent fixture with a generated WebM that carries a 440 Hz tone,
  // then record a 5-second MP4 with sound enabled and verify moving video,
  // composited text, and audible AAC audio in the file.
  const toneClip = path.join(tempRoot, 'tone-clip.webm');
  await createToneClip(page, toneClip);
  await clearToasts(page);
  await videoInspector.locator('input[type=file]').first().setInputFiles(toneClip);
  await videoInspector.getByText('Video ready').waitFor({ state: 'visible', timeout: 10_000 });
  await page.waitForFunction(
    () => {
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      return Boolean(
        preview &&
          preview.readyState >= 2 &&
          preview.videoWidth > 0 &&
          preview.muted === false &&
          preview.paused === false,
      );
    },
    null,
    { timeout: 20_000 },
  );
  const mp4Started = Date.now();
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await waitForToast(page, /Exported slide-01\.mp4 \(1080 × 1350, 5s MP4\)/, 60_000);
  const videoMp4 = inspectMp4(path.join(outDir, 'slide-01.mp4'));
  assert.equal(videoMp4.video.width, 1080, 'video MP4 width');
  assert.equal(videoMp4.video.height, 1350, 'video MP4 height');
  assert.ok(Math.abs(videoMp4.durationSeconds - 5) <= 0.5, `video MP4 duration ${videoMp4.durationSeconds}s`);
  assert.ok(videoMp4.hasMfra, 'video MP4 is finalized with an mfra index');
  const videoPlayback = await probeMp4Playback(page, path.join(outDir, 'slide-01.mp4'));
  assert.equal(videoPlayback.width, 1080);
  assert.equal(videoPlayback.height, 1350);
  assert.ok(Math.abs(videoPlayback.duration - 5) <= 0.6, 'video MP4 plays as ~5s');
  assert.ok(videoPlayback.frameA.colored > 5000, 'MP4 contains the video backdrop pixels');
  assert.ok(videoPlayback.frameB.colored > 5000, 'MP4 contains later video backdrop frames');
  assert.ok(videoPlayback.frameA.bright > 1000, 'MP4 contains the composited slide text');
  assert.notEqual(videoPlayback.frameA.sum, videoPlayback.frameB.sum, 'MP4 backdrop animates');
  assert.ok(videoPlayback.audio.rms > 0.05, `MP4 captures audible video sound (rms ${videoPlayback.audio.rms})`);
  assert.ok(videoPlayback.audio.peak > 0.1, `MP4 audio peak ${videoPlayback.audio.peak}`);
  assert.ok(videoPlayback.audio.duration > 4.5, 'MP4 audio spans the clip');
  console.log(
    `   video MP4: slide-01.mp4 ${videoMp4.bytes} bytes in ${((Date.now() - mp4Started) / 1000).toFixed(1)}s, ${videoMp4.durationSeconds.toFixed(2)}s, audio rms ${videoPlayback.audio.rms.toFixed(3)}`,
  );

  // ---------------------------------------------------------------------------
  // Video trimmer & edits: timeline handles, numeric Start/End, Selected
  // Duration, speed, framing/zoom/pan, fades, playback modes, FPS and custom
  // audio, then export the trimmed clip as MP4 and WebM and the whole carousel
  // as MP4/WebM with a custom total duration.
  // ---------------------------------------------------------------------------
  console.log('   Trimming and editing the video clip (speed, framing, fades, loop mode, FPS, custom audio)…');
  const editPanel = videoInspector.locator('[data-video-edit-panel]');
  await editPanel.waitFor({ state: 'visible' });
  await editPanel.locator('[data-video-trim-track]').waitFor({ state: 'visible', timeout: 15_000 });
  const startInput = editPanel.getByRole('spinbutton', { name: 'Start', exact: true });
  const endInput = editPanel.getByRole('spinbutton', { name: 'End', exact: true });
  const clipDuration = Number(await endInput.inputValue());
  assert.ok(clipDuration > 1.2 && clipDuration < 2.2, `probed tone clip duration ~1.6s (got ${clipDuration})`);
  assert.equal(await startInput.inputValue(), '0');
  assert.equal(
    await editPanel.locator('[data-default-export-hint]').count(),
    1,
    'untrimmed clips show the default 5s export hint',
  );
  assert.match((await editPanel.locator('[data-export-duration]').innerText()).trim(), /^5s export at 1x$/);

  // Drag the trim in-handle on the timeline to ~0.3s and check the numeric Start updates.
  const startHandle = editPanel.locator('[data-trim-handle="start"]');
  await startHandle.scrollIntoViewIfNeeded();
  const trimTrackBox = await editPanel.locator('[data-video-trim-track]').boundingBox();
  const startHandleBox = await startHandle.boundingBox();
  assert.ok(trimTrackBox && startHandleBox, 'trim timeline and start handle are visible');
  await page.mouse.move(startHandleBox.x + startHandleBox.width / 2, startHandleBox.y + startHandleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    trimTrackBox.x + trimTrackBox.width * (0.3 / clipDuration),
    startHandleBox.y + startHandleBox.height / 2,
    { steps: 6 },
  );
  await page.mouse.up();
  await page.waitForFunction(
    () => {
      const input = document.querySelector('[data-video-edit-panel] input[aria-label="Start"]');
      return Boolean(input && Math.abs(Number(input.value) - 0.3) < 0.04);
    },
    null,
    { timeout: 5000 },
  );
  assert.equal(
    await editPanel.locator('[data-trim-handle="start"]').getAttribute('aria-valuetext'),
    '00:00.3',
    'dragging the timeline handle updates its timecode',
  );

  // Numeric Start/End inputs: select 0.2s → 1.0s (0.8s selected).
  await startInput.fill('0.2');
  await startInput.press('Tab');
  await endInput.fill('1');
  await endInput.press('Tab');
  await page.waitForFunction(
    () => {
      const panel = document.querySelector('[data-video-edit-panel]');
      const start = panel?.querySelector('input[aria-label="Start"]');
      const end = panel?.querySelector('input[aria-label="End"]');
      const selected = panel?.querySelector('[data-selected-duration-value]');
      const exported = panel?.querySelector('[data-export-duration]');
      return (
        start?.value === '0.2' &&
        end?.value === '1' &&
        selected?.textContent?.trim() === '00:00.8' &&
        exported?.textContent?.includes('0.8s export at 1x')
      );
    },
    null,
    { timeout: 5000 },
  );
  assert.equal(
    await editPanel.locator('[data-default-export-hint]').count(),
    0,
    'explicit trim replaces the default 5s export hint',
  );
  assert.ok(
    (await editPanel.locator('[data-video-trimmer]').innerText()).includes('00:00.2 – 00:01'),
    'trim summary shows the selected in/out range',
  );

  // Speed 0.5x turns the 0.8s selection into a 1.6s output clip.
  await editPanel.getByRole('button', { name: 'Speed 0.5x' }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector('[data-video-edit-panel] [data-export-duration]')
        ?.textContent?.includes('1.6s export at 0.5x'),
    null,
    { timeout: 5000 },
  );
  assert.equal(
    await editPanel.getByRole('button', { name: 'Speed 0.5x' }).getAttribute('aria-pressed'),
    'true',
  );

  // Framing fit, crop zoom, pan and fades.
  await editPanel.getByRole('button', { name: 'Framing Fit' }).click();
  assert.equal(
    await editPanel.getByRole('button', { name: 'Framing Fit' }).getAttribute('aria-pressed'),
    'true',
  );
  await editPanel.getByRole('slider', { name: 'Crop zoom' }).evaluate((element, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(element, String(value));
    element.dispatchEvent(new Event('input', { bubbles: true }));
  }, 1.2);
  const panXInput = editPanel.getByRole('spinbutton', { name: 'Pan X', exact: true });
  const panYInput = editPanel.getByRole('spinbutton', { name: 'Pan Y', exact: true });
  await panXInput.fill('12');
  await panXInput.press('Tab');
  await panYInput.fill('-8');
  await panYInput.press('Tab');
  const fadeInInput = editPanel.getByRole('spinbutton', { name: 'Fade in', exact: true });
  const fadeOutInput = editPanel.getByRole('spinbutton', { name: 'Fade out', exact: true });
  await fadeInInput.fill('0.2');
  await fadeInInput.press('Tab');
  await fadeOutInput.fill('0.2');
  await fadeOutInput.press('Tab');
  await page.waitForFunction(
    () => {
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      const exported = document.querySelector(
        '[data-export-slide="0"] video[data-slide-video="watermark"]',
      );
      return Boolean(
        preview &&
          exported &&
          preview.style.objectFit === 'contain' &&
          exported.style.objectFit === 'contain' &&
          preview.style.transform.includes('translate(12%, -8%)') &&
          preview.style.transform.includes('scale(1.2)') &&
          exported.style.transform.includes('scale(1.2)'),
      );
    },
    null,
    { timeout: 5000 },
  );

  // Loop / boomerang / freeze-frame playback modes and FPS.
  for (const label of ['Playback Boomerang', 'Playback Freeze frame', 'Playback Loop', 'FPS 24']) {
    await editPanel.getByRole('button', { name: label }).click();
    assert.equal(
      await editPanel.getByRole('button', { name: label }).getAttribute('aria-pressed'),
      'true',
      `${label} button is pressed after selection`,
    );
  }

  // Upload a short custom WAV track that replaces the original clip audio.
  const customAudioFile = path.join(tempRoot, 'custom-tone.wav');
  writeToneWav(customAudioFile, 0.6, 523.25);
  await editPanel
    .locator('input[type=file][aria-label="Upload custom audio track"]')
    .setInputFiles(customAudioFile);
  await editPanel.getByText('custom-tone.wav', { exact: true }).waitFor({ state: 'visible', timeout: 5000 });
  assert.equal(await editPanel.getByRole('button', { name: 'Remove custom audio' }).count(), 1);
  assert.equal(await editPanel.getByRole('button', { name: 'Replace custom audio' }).count(), 1);

  // Edited preview plays deterministically (paused native element, advancing sampler).
  const deterministicStart = await page.evaluate(() => {
    const preview = document.querySelector(
      '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
    );
    return { currentTime: preview?.currentTime ?? -1, paused: preview?.paused, muted: preview?.muted };
  });
  await page.waitForTimeout(450);
  const deterministicEnd = await page.evaluate(() => {
    const preview = document.querySelector(
      '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
    );
    return { currentTime: preview?.currentTime ?? -1, paused: preview?.paused, muted: preview?.muted };
  });
  assert.equal(deterministicEnd.paused, true, 'edited preview pauses native playback for deterministic rendering');
  assert.equal(deterministicEnd.muted, true, 'edited preview mutes the video element while the audio element plays');
  assert.ok(
    deterministicEnd.currentTime > deterministicStart.currentTime + 0.05,
    `edited preview advances along the trimmed 0.5x timeline (${deterministicStart.currentTime} → ${deterministicEnd.currentTime})`,
  );
  await editPanel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(screenshotsDir, '09-video-edits.png') });

  // Export trimmed/edited clip → MP4 (duration = (1.0 - 0.2) / 0.5 = 1.6s, 24 fps).
  await clearToasts(page);
  const editedMp4Started = Date.now();
  await page.getByRole('button', { name: 'Export MP4' }).click();
  await waitForToast(page, /Exported slide-01\.mp4 \(1080 × 1350, 1\.6s MP4\)/, 60_000);
  const editedMp4 = inspectMp4(path.join(outDir, 'slide-01.mp4'));
  assert.equal(editedMp4.video.width, 1080, 'edited MP4 width');
  assert.equal(editedMp4.video.height, 1350, 'edited MP4 height');
  assert.ok(
    Math.abs(editedMp4.durationSeconds - 1.6) <= 0.45,
    `edited MP4 duration ${editedMp4.durationSeconds}s should be ~1.6s`,
  );
  assert.ok(editedMp4.hasMfra, 'edited MP4 is finalized with an mfra index');
  const editedPlayback = await probeMp4Playback(page, path.join(outDir, 'slide-01.mp4'), [0.65, 1.05]);
  assert.equal(editedPlayback.width, 1080);
  assert.equal(editedPlayback.height, 1350);
  assert.ok(
    Math.abs(editedPlayback.duration - 1.6) <= 0.55,
    `edited MP4 plays as ~1.6s (${editedPlayback.duration}s)`,
  );
  assert.ok(
    editedPlayback.frameA.colored > 3000,
    `edited MP4 contains the fitted video backdrop pixels (${editedPlayback.frameA.colored})`,
  );
  assert.ok(editedPlayback.frameA.bright > 1000, 'edited MP4 contains the composited slide text');
  assert.notEqual(editedPlayback.frameA.sum, editedPlayback.frameB.sum, 'edited MP4 backdrop animates');
  assert.ok(editedPlayback.audio.rms > 0.04, `edited MP4 captures the custom audio (rms ${editedPlayback.audio.rms})`);
  assert.ok(
    editedPlayback.audio.tailRms > 0.04,
    `looped custom audio keeps playing through the end of the clip (tail rms ${editedPlayback.audio.tailRms})`,
  );
  assert.ok(
    editedPlayback.audio.duration > 1.2 && editedPlayback.audio.duration < 2.1,
    `edited MP4 audio spans the trimmed duration (${editedPlayback.audio.duration}s)`,
  );
  console.log(
    `   edited MP4: slide-01.mp4 ${editedMp4.bytes} bytes in ${((Date.now() - editedMp4Started) / 1000).toFixed(1)}s, ${editedMp4.durationSeconds.toFixed(2)}s, tail rms ${editedPlayback.audio.tailRms.toFixed(3)}`,
  );

  // Export the same edited clip as WebM.
  const videoFormatSelect = page.getByLabel('Video format');
  await videoFormatSelect.selectOption('webm');
  assert.equal(await page.getByRole('button', { name: 'Export WebM' }).count(), 1);
  await clearToasts(page);
  const editedWebmStarted = Date.now();
  await page.getByRole('button', { name: 'Export WebM' }).click();
  await waitForToast(page, /Exported slide-01\.webm \(1080 × 1350, 1\.6s WebM\)/, 60_000);
  const editedWebm = inspectWebm(path.join(outDir, 'slide-01.webm'));
  assert.ok(editedWebm.bytes > 10_000, 'edited WebM contains encoded video data');
  const editedWebmPlayback = await probeVideoPlayback(
    page,
    path.join(outDir, 'slide-01.webm'),
    'webm',
    [0.65, 1.05],
  );
  assert.equal(editedWebmPlayback.width, 1080, 'edited WebM width');
  assert.equal(editedWebmPlayback.height, 1350, 'edited WebM height');
  assert.ok(
    Math.abs(editedWebmPlayback.duration - 1.6) <= 0.8,
    `edited WebM plays as ~1.6s (${editedWebmPlayback.duration}s)`,
  );
  assert.ok(editedWebmPlayback.frameA.bright > 1000, 'edited WebM contains the composited slide text');
  assert.ok(editedWebmPlayback.frameA.colored > 2000, 'edited WebM contains the fitted video backdrop');
  if (!editedWebmPlayback.audio?.error) {
    assert.ok(
      editedWebmPlayback.audio.tailRms > 0.03,
      `edited WebM captures the looped custom audio (tail rms ${editedWebmPlayback.audio.tailRms})`,
    );
  }
  console.log(
    `   edited WebM: slide-01.webm ${editedWebm.bytes} bytes in ${((Date.now() - editedWebmStarted) / 1000).toFixed(1)}s, ${editedWebmPlayback.duration.toFixed(2)}s`,
  );
  await videoFormatSelect.selectOption('mp4');

  // Full multi-slide carousel video with a custom 2s total duration in MP4 and WebM.
  console.log('   Exporting the full carousel as MP4 and WebM with a custom total duration…');
  await clearToasts(page);
  await page.getByRole('button', { name: 'Carousel video' }).click();
  const carouselPanel = page.locator('[data-carousel-video-panel]');
  await carouselPanel.waitFor({ state: 'visible' });
  const carouselDurationInput = carouselPanel.getByLabel('Carousel video duration');
  assert.equal(await carouselDurationInput.inputValue(), '30', 'carousel video defaults to 5s per slide');
  await carouselDurationInput.fill('2');
  await carouselPanel.getByLabel('Carousel video format').selectOption('mp4');
  const carouselMp4Started = Date.now();
  await carouselPanel.getByRole('button', { name: 'Export carousel MP4' }).click();
  await waitForToast(page, /Exported carousel\.mp4 \(1080 × 1350, 2s MP4, 6 slides\)/, 90_000);
  assert.equal(await carouselPanel.count(), 0, 'carousel video popover closes once the export starts');
  const carouselMp4 = inspectMp4(path.join(outDir, 'carousel.mp4'));
  assert.equal(carouselMp4.video.width, 1080, 'carousel MP4 width');
  assert.equal(carouselMp4.video.height, 1350, 'carousel MP4 height');
  assert.ok(
    Math.abs(carouselMp4.durationSeconds - 2) <= 0.5,
    `carousel MP4 duration ${carouselMp4.durationSeconds}s should be ~2s`,
  );
  assert.ok(carouselMp4.hasMfra, 'carousel MP4 is finalized with an mfra index');
  const carouselMp4Playback = await probeMp4Playback(page, path.join(outDir, 'carousel.mp4'), [0.15, 1.0]);
  assert.equal(carouselMp4Playback.width, 1080);
  assert.equal(carouselMp4Playback.height, 1350);
  assert.ok(
    Math.abs(carouselMp4Playback.duration - 2) <= 0.65,
    `carousel MP4 plays as ~2s (${carouselMp4Playback.duration}s)`,
  );
  assert.ok(carouselMp4Playback.frameA.bright > 500, 'carousel MP4 contains rendered slide frames');
  assert.notEqual(
    carouselMp4Playback.frameA.sum,
    carouselMp4Playback.frameB.sum,
    'carousel MP4 advances across the slides in the custom duration',
  );
  assert.ok(
    carouselMp4Playback.audio.rms > 0.02,
    `carousel MP4 contains the first slide's custom audio (rms ${carouselMp4Playback.audio.rms})`,
  );
  console.log(
    `   carousel MP4: carousel.mp4 ${carouselMp4.bytes} bytes in ${((Date.now() - carouselMp4Started) / 1000).toFixed(1)}s, ${carouselMp4.durationSeconds.toFixed(2)}s`,
  );

  await page.getByRole('button', { name: 'Carousel video' }).click();
  const carouselPanelWebm = page.locator('[data-carousel-video-panel]');
  await carouselPanelWebm.waitFor({ state: 'visible' });
  assert.equal(
    await carouselPanelWebm.getByLabel('Carousel video duration').inputValue(),
    '2',
    'custom carousel duration persists in the popover',
  );
  await carouselPanelWebm.getByLabel('Carousel video format').selectOption('webm');
  await clearToasts(page);
  const carouselWebmStarted = Date.now();
  await carouselPanelWebm.getByRole('button', { name: 'Export carousel WebM' }).click();
  await waitForToast(page, /Exported carousel\.webm \(1080 × 1350, 2s WebM, 6 slides\)/, 90_000);
  const carouselWebm = inspectWebm(path.join(outDir, 'carousel.webm'));
  assert.ok(carouselWebm.bytes > 10_000, 'carousel WebM contains encoded video data');
  const carouselWebmPlayback = await probeVideoPlayback(
    page,
    path.join(outDir, 'carousel.webm'),
    'webm',
    [0.15, 1.0],
  );
  assert.equal(carouselWebmPlayback.width, 1080, 'carousel WebM width');
  assert.equal(carouselWebmPlayback.height, 1350, 'carousel WebM height');
  assert.ok(
    Math.abs(carouselWebmPlayback.duration - 2) <= 0.85,
    `carousel WebM plays as ~2s (${carouselWebmPlayback.duration}s)`,
  );
  assert.ok(carouselWebmPlayback.frameA.bright > 500, 'carousel WebM contains rendered slide frames');
  assert.notEqual(
    carouselWebmPlayback.frameA.sum,
    carouselWebmPlayback.frameB.sum,
    'carousel WebM advances across the slides in the custom duration',
  );
  console.log(
    `   carousel WebM: carousel.webm ${carouselWebm.bytes} bytes in ${((Date.now() - carouselWebmStarted) / 1000).toFixed(1)}s, ${carouselWebmPlayback.duration.toFixed(2)}s`,
  );

  // Project JSON round-trip: Copy JSON, Save as JSON, Load JSON, autosave reload.
  console.log('   Checking videoEdit JSON round-trip, save/load, autosave reload and reset…');
  await clearToasts(page);
  await page.getByRole('button', { name: 'Copy project JSON' }).click();
  await waitForToast(page, /Project JSON copied to the clipboard\./);
  const editedProject = JSON.parse(await app.evaluate(({ clipboard }) => clipboard.readText()));
  assert.equal(editedProject.slides.length, 6, 'project still has the six demo slides');
  const coverEdit = editedProject.slides[0].videoEdit;
  assert.ok(coverEdit, 'cover slide stores its video edits under videoEdit');
  assert.deepEqual(
    {
      trimStart: coverEdit.trimStart,
      trimEnd: coverEdit.trimEnd,
      speed: coverEdit.speed,
      fit: coverEdit.fit,
      zoom: coverEdit.zoom,
      panX: coverEdit.panX,
      panY: coverEdit.panY,
      fadeIn: coverEdit.fadeIn,
      fadeOut: coverEdit.fadeOut,
      loopMode: coverEdit.loopMode,
      fps: coverEdit.fps,
      audioName: coverEdit.audioName,
    },
    {
      trimStart: 0.2,
      trimEnd: 1,
      speed: 0.5,
      fit: 'fit',
      zoom: 1.2,
      panX: 12,
      panY: -8,
      fadeIn: 0.2,
      fadeOut: 0.2,
      loopMode: 'loop',
      fps: 24,
      audioName: 'custom-tone.wav',
    },
    'all video edit controls are persisted sparsely in slide JSON',
  );
  assert.ok(
    typeof coverEdit.audioDataUrl === 'string' && coverEdit.audioDataUrl.startsWith('data:audio/'),
    'custom audio data URL is stored in videoEdit',
  );
  assert.equal(editedProject.slides[0].videoSound, true);
  assert.equal('canvasFormat' in editedProject.settings, false, 'vertical remains the implicit canvas format');

  await clearToasts(page);
  await page.getByRole('button', { name: 'Save project as JSON' }).click();
  await waitForToast(page, /Saved project to/);
  const editedProjectPath = path.join(outDir, 'asd.json');
  const savedEditedProject = JSON.parse(fs.readFileSync(editedProjectPath, 'utf8'));
  assert.equal(savedEditedProject.slides[0].videoEdit.trimEnd, 1, 'saved project JSON contains the trim range');
  assert.equal(savedEditedProject.slides[0].videoEdit.fps, 24, 'saved project JSON contains the FPS edit');
  assert.ok(
    savedEditedProject.slides[0].videoEdit.audioDataUrl?.startsWith('data:audio/'),
    'saved project JSON embeds the custom audio track',
  );
  fs.copyFileSync(editedProjectPath, projectFile);
  await clearToasts(page);
  await page.getByRole('button', { name: 'Load project from JSON' }).click();
  await waitForToast(page, /Loaded/);
  await waitForInspectorSlide(page, 1, 6);
  const loadedEditPanel = videoInspector.locator('[data-video-edit-panel]');
  await loadedEditPanel.locator('[data-video-trim-track]').waitFor({ state: 'visible', timeout: 15_000 });
  assert.equal(await loadedEditPanel.getByRole('spinbutton', { name: 'Start', exact: true }).inputValue(), '0.2');
  assert.equal(await loadedEditPanel.getByRole('spinbutton', { name: 'End', exact: true }).inputValue(), '1');
  assert.equal(
    await loadedEditPanel.getByRole('button', { name: 'Speed 0.5x' }).getAttribute('aria-pressed'),
    'true',
    'loaded project restores speed',
  );
  assert.equal(
    await loadedEditPanel.getByRole('button', { name: 'Framing Fit' }).getAttribute('aria-pressed'),
    'true',
    'loaded project restores framing',
  );
  assert.equal(
    await loadedEditPanel.getByRole('button', { name: 'FPS 24' }).getAttribute('aria-pressed'),
    'true',
    'loaded project restores FPS',
  );
  assert.equal(await loadedEditPanel.getByText('custom-tone.wav', { exact: true }).count(), 1);
  assert.equal(await loadedEditPanel.getByRole('spinbutton', { name: 'Pan X', exact: true }).inputValue(), '12');
  assert.equal(await loadedEditPanel.getByRole('spinbutton', { name: 'Fade out', exact: true }).inputValue(), '0.2');

  // Edited video and audio edits also survive an autosave reload.
  await page.waitForTimeout(900);
  await page.reload();
  await page.waitForSelector('[data-preview-frame] [data-slide-canvas]', { timeout: 40_000 });
  await waitForToast(page, /Restored your autosaved workspace/);
  await page.waitForFunction(
    () => {
      const panel = document.querySelector('[data-video-edit-panel]');
      const start = panel?.querySelector('input[aria-label="Start"]');
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      return Boolean(
        start &&
          start.value === '0.2' &&
          preview &&
          preview.paused === true &&
          preview.muted === true,
      );
    },
    null,
    { timeout: 20_000 },
  );
  const reloadedEditPanel = inspectorLocator(page).locator('[data-video-edit-panel]');
  assert.equal(
    await reloadedEditPanel.getByRole('button', { name: 'Speed 0.5x' }).getAttribute('aria-pressed'),
    'true',
    'speed edit persists across autosave reload',
  );
  assert.equal(
    await reloadedEditPanel.getByRole('button', { name: 'FPS 24' }).getAttribute('aria-pressed'),
    'true',
    'FPS edit persists across autosave reload',
  );
  assert.equal(
    await reloadedEditPanel.getByText('custom-tone.wav', { exact: true }).count(),
    1,
    'custom audio persists across autosave reload',
  );

  // Reset clears every video edit (trim, speed, framing, fades, loop, FPS, audio).
  await clearToasts(page);
  await reloadedEditPanel.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.waitForFunction(
    () => {
      const panel = document.querySelector('[data-video-edit-panel]');
      const start = panel?.querySelector('input[aria-label="Start"]');
      const hasAudioChip = [...(panel?.querySelectorAll('span') ?? [])].some(
        (node) => node.textContent === 'custom-tone.wav',
      );
      return Boolean(start && start.value === '0' && !hasAudioChip);
    },
    null,
    { timeout: 5000 },
  );
  assert.equal(
    await reloadedEditPanel.locator('[data-default-export-hint]').count(),
    1,
    'reset returns to the untrimmed 5s default export',
  );
  assert.equal(
    await reloadedEditPanel.getByRole('button', { name: 'Speed 1x' }).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(
    await reloadedEditPanel.getByRole('button', { name: 'Framing Fill / crop' }).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(
    await reloadedEditPanel.getByRole('button', { name: 'FPS 30' }).getAttribute('aria-pressed'),
    'true',
  );
  await page.waitForFunction(
    () => {
      const preview = document.querySelector(
        '[data-preview-frame] [data-slide-canvas] video[data-slide-video="watermark"]',
      );
      return Boolean(preview && preview.muted === false && preview.paused === false && preview.loop === true);
    },
    null,
    { timeout: 15_000 },
  );
  await clearToasts(page);
  await page.getByRole('button', { name: 'Copy project JSON' }).click();
  await waitForToast(page, /Project JSON copied to the clipboard\./);
  const resetProject = JSON.parse(await app.evaluate(({ clipboard }) => clipboard.readText()));
  assert.equal(
    'videoEdit' in resetProject.slides[0],
    false,
    'Reset clears the sparse videoEdit object from slide JSON',
  );

  assert.deepEqual(pageErrors, [], 'renderer produced no console errors or uncaught exceptions');
  console.log('\nE2E smoke test passed.');
  console.log(`Screenshots and exported slides: ${screenshotsDir}`);
} catch (error) {
  try {
    if (page && !page.isClosed()) {
      await page.screenshot({ path: path.join(screenshotsDir, 'failure.png') }).catch(() => undefined);
    }
  } finally {
    console.error('\nE2E smoke test failed:', error);
    if (pageErrors.length > 0) console.error('Renderer errors:', pageErrors);
    process.exitCode = 1;
  }
} finally {
  try {
    if (app) await app.close().catch(() => undefined);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}
