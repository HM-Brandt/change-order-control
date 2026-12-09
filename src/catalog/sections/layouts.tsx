import { catalogText } from '../text';
import type { CatalogEntry } from '../types';
import {
  AppLayoutDemo,
  CenteredLayoutLoginDemo,
  CenteredLayoutNotFoundDemo,
  DetailLayoutDemo,
  ListLayoutDemo,
} from './layoutDemos';

const { states } = catalogText.layouts;

export const entries: CatalogEntry[] = [
  {
    name: 'AppLayout',
    states: [{ label: states.appLayout, render: () => <AppLayoutDemo /> }],
  },
  {
    name: 'ListLayout',
    states: [{ label: states.listLayout, render: () => <ListLayoutDemo /> }],
  },
  {
    name: 'DetailLayout',
    states: [
      { label: states.detailWithFooter, render: () => <DetailLayoutDemo withFooter /> },
      { label: states.detailWithoutFooter, render: () => <DetailLayoutDemo withFooter={false} /> },
    ],
  },
  {
    name: 'CenteredLayout',
    states: [
      { label: states.centeredLogin, render: () => <CenteredLayoutLoginDemo /> },
      { label: states.centeredNotFound, render: () => <CenteredLayoutNotFoundDemo /> },
    ],
  },
];
