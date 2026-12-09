import { afterEach, describe, expect, it } from 'vitest';
import { hasUnsavedChanges, registerUnsavedChanges } from './unsavedChanges';

// 14.1: the module-level mark the detail page sets while it holds unsaved costs, so "Sign out" in
// the header knows whether to ask first.

const cleanups: Array<() => void> = [];

function register(): () => void {
  const clear = registerUnsavedChanges();
  cleanups.push(clear);
  return clear;
}

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
});

describe('unsavedChanges (14.1)', () => {
  it('without marks there are no unsaved changes', () => {
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('a mark means unsaved changes until its cleanup runs', () => {
    const clear = register();
    expect(hasUnsavedChanges()).toBe(true);

    clear();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('calling the cleanup twice does not leave the count negative', () => {
    const clear = register();
    clear();
    clear();
    expect(hasUnsavedChanges()).toBe(false);

    // A new mark still counts: the extra cleanup did not "pre-pay" it.
    register();
    expect(hasUnsavedChanges()).toBe(true);
  });

  it("calling one cleanup twice does not clear another page's mark", () => {
    const first = register();
    register();

    first();
    first();

    expect(hasUnsavedChanges()).toBe(true);
  });

  it('with two marks, there are unsaved changes until both are cleared', () => {
    const first = register();
    const second = register();

    first();
    expect(hasUnsavedChanges()).toBe(true);
    second();
    expect(hasUnsavedChanges()).toBe(false);
  });
});
