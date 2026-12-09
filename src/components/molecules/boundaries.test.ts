import { describe, expect, it } from 'vitest';

// D15 / plan 06: molecules only import React, MUI, atoms, lib/, i18n/, types/ and their own files.
// ESLint does not forbid a molecule importing another molecule, so this checks the sources directly.
const sources = import.meta.glob<string>(['./*/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const IMPORT_SOURCE = /^\s*(?:import|export)\b[^'"]*?\bfrom\s+['"]([^'"]+)['"]/gm;

const ALLOWED = [
  /^react$/,
  /^@mui\/material(\/|$)/,
  /^@mui\/icons-material\//,
  /^@\/components\/atoms$/,
  /^@\/lib\//,
  /^@\/i18n\//,
  /^@\/types$/,
  // A file of the same molecule (./columns, ./CostLineRow), never a sibling folder.
  /^\.\/[A-Za-z]+$/,
];

const importsOf = (code: string) => [...code.matchAll(IMPORT_SOURCE)].map((match) => match[1]);

describe('molecule import boundaries (D15)', () => {
  const files = Object.entries(sources);

  // 14.2 added UserMenu.
  it('finds the 12 molecules', () => {
    const folders = new Set(files.map(([path]) => path.split('/')[1]));
    expect(folders.size).toBe(12);
  });

  it.each(files)(
    '%s only imports React, MUI, atoms, lib, i18n, types or its own files',
    (_path, code) => {
      const forbidden = importsOf(code).filter(
        (source) => !ALLOWED.some((pattern) => pattern.test(source)),
      );
      expect(forbidden).toEqual([]);
    },
  );
});
