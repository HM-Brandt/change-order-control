// jsdom has no window.matchMedia, so MUI's useMediaQuery always answers `false` there (the card
// variant). This helper simulates a viewport of `width` px: every `(min-width: N)` / `(max-width: N)`
// in the query is evaluated against it (D12, D14: responsive tests simulate matchMedia).

const MIN_WIDTH = /\(\s*min-width\s*:\s*([\d.]+)px\s*\)/g;
const MAX_WIDTH = /\(\s*max-width\s*:\s*([\d.]+)px\s*\)/g;

function matchesWidth(query: string, width: number): boolean {
  const mins = [...query.matchAll(MIN_WIDTH)].map((match) => Number(match[1]));
  const maxs = [...query.matchAll(MAX_WIDTH)].map((match) => Number(match[1]));
  return mins.every((min) => width >= min) && maxs.every((max) => width <= max);
}

function createMediaQueryList(query: string, width: number): MediaQueryList {
  return {
    media: query,
    matches: matchesWidth(query, width),
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  };
}

/**
 * Installs a `window.matchMedia` for a viewport `width` px wide and returns a function that
 * restores the previous value (jsdom: none). Call it before rendering.
 */
export function mockMatchMedia(width: number): () => void {
  const previous = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => createMediaQueryList(query, width),
  });
  return () => {
    if (previous) {
      Object.defineProperty(window, 'matchMedia', previous);
    } else {
      delete (window as { matchMedia?: unknown }).matchMedia;
    }
  };
}
