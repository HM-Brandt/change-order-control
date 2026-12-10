import { vi } from 'vitest';

// "Print" opens a tab with `window.open` and sends it to a `blob:` URL (D16). jsdom has neither
// a real tab nor `URL.createObjectURL`, so the page tests simulate both with this helper.

export interface FakeTab {
  location: { href: string };
  closed: boolean;
  close: ReturnType<typeof vi.fn>;
  document: { title: string; body: { textContent: string } };
}

export const FAKE_BLOB_URL = 'blob:http://localhost/print-test';

function fakeTab(): FakeTab {
  const tab: FakeTab = {
    location: { href: 'about:blank' },
    closed: false,
    close: vi.fn(() => {
      tab.closed = true;
    }),
    document: { title: '', body: { textContent: '' } },
  };
  return tab;
}

export interface PrintWindowMock {
  /** Every tab `window.open` returned, in order. */
  tabs: FakeTab[];
  open: ReturnType<typeof vi.fn>;
  /** The Blobs given to `URL.createObjectURL`, in order. */
  blobs: Blob[];
  revokeObjectURL: ReturnType<typeof vi.fn>;
  /** `window.open` returns `null` from now on (pop-up blocked). */
  block: () => void;
  restore: () => void;
}

/** Installs the fake `window.open`, `URL.createObjectURL` and `URL.revokeObjectURL`. */
export function mockPrintWindow(): PrintWindowMock {
  const tabs: FakeTab[] = [];
  const blobs: Blob[] = [];
  let blocked = false;
  const previousOpen = window.open;
  const open = vi.fn(() => {
    if (blocked) return null;
    const tab = fakeTab();
    tabs.push(tab);
    return tab as unknown as Window;
  });
  const revokeObjectURL = vi.fn();
  window.open = open as unknown as typeof window.open;
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: (blob: Blob) => {
      blobs.push(blob);
      return FAKE_BLOB_URL;
    },
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: revokeObjectURL,
  });
  return {
    tabs,
    open,
    blobs,
    revokeObjectURL,
    block: () => {
      blocked = true;
    },
    restore: () => {
      window.open = previousOpen;
      delete (URL as { createObjectURL?: unknown }).createObjectURL;
      delete (URL as { revokeObjectURL?: unknown }).revokeObjectURL;
    },
  };
}

/** The PDF bytes as text (one char per byte), to read what the mock PDF shows. */
export async function pdfText(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return text;
}
