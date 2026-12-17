import { describe, expect, it } from 'vitest';
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  HYPE_BADGES,
  hexToRgbTriplet,
  normalizeHexColor,
  projectionBadge,
  TEMPLATE_INFO,
  withAlpha,
} from '../src/lib/style';
import { SLIDE_TYPES } from '../src/types/project';

describe('hype badge palette', () => {
  it('matches the specified colours for every hype level', () => {
    expect(HYPE_BADGES['VERY LOW']).toEqual({ background: '#E63946', color: '#FFFFFF' });
    expect(HYPE_BADGES.LOW).toEqual({ background: '#F4A261', color: '#211208' });
    expect(HYPE_BADGES.MODERATE).toEqual({ background: '#E76F51', color: '#1C0E08' });
    expect(HYPE_BADGES.HIGH).toEqual({ background: '#34D399', color: '#052E22' });
  });
});

describe('projection badge thresholds', () => {
  it('is red below 40', () => {
    expect(projectionBadge(1).background).toBe('#E63946');
    expect(projectionBadge(39).background).toBe('#E63946');
    expect(projectionBadge(39).color).toBe('#FFFFFF');
  });

  it('is orange from 40 to 69', () => {
    expect(projectionBadge(40).background).toBe('#F4A261');
    expect(projectionBadge(69).background).toBe('#F4A261');
  });

  it('is green from 70 to 100', () => {
    expect(projectionBadge(70).background).toBe('#34D399');
    expect(projectionBadge(100).background).toBe('#34D399');
  });
});

describe('colour helpers', () => {
  it('normalises hex, short hex and rgb() strings', () => {
    expect(normalizeHexColor('#6c5ce7')).toBe('#6C5CE7');
    expect(normalizeHexColor('6c5ce7')).toBe('#6C5CE7');
    expect(normalizeHexColor('#abc')).toBe('#AABBCC');
    expect(normalizeHexColor('rgb(108, 92, 231)')).toBe('#6C5CE7');
    expect(normalizeHexColor('not-a-colour')).toBe(DEFAULT_ACCENT);
    expect(normalizeHexColor(undefined, '#123456')).toBe('#123456');
  });

  it('converts hex colours to rgb triplets and rgba()', () => {
    expect(hexToRgbTriplet('#6C5CE7')).toBe('108 92 231');
    expect(hexToRgbTriplet('#ffffff')).toBe('255 255 255');
    expect(withAlpha('#6C5CE7', 0.25)).toBe('rgba(108, 92, 231, 0.25)');
  });
});

describe('design tokens', () => {
  it('ships the electric violet default accent', () => {
    expect(DEFAULT_ACCENT).toBe('#6C5CE7');
    expect(ACCENT_PRESETS[0]).toEqual({ name: 'Electric Violet', value: '#6C5CE7' });
    expect(ACCENT_PRESETS.every((preset) => /^#[0-9A-F]{6}$/.test(preset.value))).toBe(true);
  });

  it('describes all five templates', () => {
    for (const type of SLIDE_TYPES) {
      const info = TEMPLATE_INFO[type];
      expect(info.label.length).toBeGreaterThan(0);
      expect(info.description.length).toBeGreaterThan(0);
      expect(info.number).toMatch(/^0[1-5]$/);
    }
  });
});
