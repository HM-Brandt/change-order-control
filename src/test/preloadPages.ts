// router.tsx loads the two app pages with React Router's `lazy` (12.5). In the browser that is a
// network chunk; under Vitest it is the first on-demand transform and evaluation of the whole page
// graph (MUI, React Hook Form, organisms...), which with every suite running in parallel can take
// several seconds and outlast a `findBy*` timeout while the DOM only shows the RouteFallback.
//
// Tests that render the real routes call this in a `beforeAll` (with a generous hook timeout): the
// router's `lazy` then resolves the already evaluated module in a few microtasks, so the tests
// wait for their data, not for the transform. The router still shows its hydrate fallback first
// (the `lazy` call is always async), so the 12.5 fallback test is unaffected.

/** Hook timeout for the `beforeAll` that preloads the pages on a cold transform cache. */
export const PRELOAD_TIMEOUT = 60_000;

/** Imports (transforms and evaluates) the page modules that router.tsx loads lazily. */
export async function preloadRoutePages(): Promise<void> {
  await Promise.all([
    import('@/pages/ChangeOrderListPage'),
    import('@/pages/ChangeOrderDetailPage'),
    import('@/pages/DevLoginPage'),
  ]);
}
