import { afterEach, describe, expect, it } from 'vitest';
import { mockMatchMedia } from './mockMatchMedia';

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

describe('mockMatchMedia (test helper)', () => {
  it('evaluates min-width against the simulated width, as MUI writes it', () => {
    restore = mockMatchMedia(375);
    expect(window.matchMedia('(min-width:900px)').matches).toBe(false);
    expect(window.matchMedia('(min-width:0px)').matches).toBe(true);
    restore();

    restore = mockMatchMedia(1280);
    expect(window.matchMedia('(min-width:900px)').matches).toBe(true);
    expect(window.matchMedia('@media (min-width: 900px)').matches).toBe(true);
  });

  it('treats the breakpoint as inclusive (900 px matches min-width 900px)', () => {
    restore = mockMatchMedia(900);
    expect(window.matchMedia('(min-width:900px)').matches).toBe(true);
    expect(window.matchMedia('(max-width:899.95px)').matches).toBe(false);
  });

  it('restores jsdom without matchMedia', () => {
    const before = 'matchMedia' in window;
    restore = mockMatchMedia(375);
    expect(typeof window.matchMedia).toBe('function');
    restore();
    restore = undefined;
    expect('matchMedia' in window).toBe(before);
  });
});
