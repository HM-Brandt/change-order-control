import type { ReactNode } from 'react';

export interface CatalogEntry {
  name: string;
  states: { label: string; render: () => ReactNode }[];
}
