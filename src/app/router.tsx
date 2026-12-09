import { lazy, Suspense } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { env } from '@/lib/env';
import { AppShell } from './AppShell';
import { AuthGate } from './AuthGate';
import { RouteFallback } from './RouteFallback';

// Same condition src/main.tsx uses to start MSW. `import.meta.env.DEV` is `false` in the
// production build, so the chip and its chunk are dropped.
const MockCostsChip =
  import.meta.env.DEV && (env.mockCosts || env.mockApi)
    ? lazy(async () => ({ default: (await import('./MockCostsChip')).MockCostsChip }))
    : null;

const headerActions = MockCostsChip ? (
  <Suspense fallback={null}>
    <MockCostsChip />
  </Suspense>
) : undefined;

export const routes: RouteObject[] = [
  {
    element: <AuthGate />,
    // Shown while the first page chunk loads; later navigations keep the current page meanwhile.
    hydrateFallbackElement: <RouteFallback />,
    children: [
      {
        element: <AppShell headerActions={headerActions} />,
        children: [
          {
            index: true,
            lazy: async () => ({
              Component: (await import('@/pages/ChangeOrderListPage')).ChangeOrderListPage,
            }),
          },
          {
            path: 'change-orders/:id',
            lazy: async () => ({
              Component: (await import('@/pages/ChangeOrderDetailPage')).ChangeOrderDetailPage,
            }),
          },
        ],
      },
    ],
  },
  // `import.meta.env.DEV` is `false` in the production build, so this route and its chunk are dropped.
  ...(import.meta.env.DEV
    ? [
        {
          path: '/_catalog',
          lazy: async () => ({ Component: (await import('@/catalog/CatalogPage')).CatalogPage }),
        },
      ]
    : []),
];

export const router = createBrowserRouter(routes, { basename: env.routerBasename });
