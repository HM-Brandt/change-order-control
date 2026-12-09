import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useListUrlState, type ListUrlState } from './useListUrlState';

// Renders the hook inside a memory router at `url` and exposes its latest value and the router.
function setup(url: string) {
  const current: { value: ListUrlState | null } = { value: null };
  function Probe() {
    current.value = useListUrlState();
    return null;
  }
  const router = createMemoryRouter([{ path: '/', element: <Probe /> }], {
    initialEntries: [url],
  });
  render(<RouterProvider router={router} />);
  const state = () => {
    if (!current.value) throw new Error('Probe did not render');
    return current.value;
  };
  return { router, state };
}

describe('useListUrlState (9.3, 9.4)', () => {
  it('with a clean URL: query "" and no job expanded', () => {
    const { state } = setup('/');

    expect(state().query).toBe('');
    expect(state().expandedJobId).toBeNull();
  });

  it('reads ?q= and ?job=', () => {
    const { state } = setup('/?q=2408&job=7');

    expect(state().query).toBe('2408');
    expect(state().expandedJobId).toBe(7);
  });

  it.each(['abc', '-7', '7.5', ''])('?job=%s is not a job: expandedJobId is null', (job) => {
    const { state } = setup(`/?job=${job}`);

    expect(state().expandedJobId).toBeNull();
  });

  it('setQuery writes ?q= with replace and keeps ?job=', () => {
    const { router, state } = setup('/?job=7');

    act(() => state().setQuery('2408'));

    expect(state().query).toBe('2408');
    expect(new URLSearchParams(router.state.location.search).get('q')).toBe('2408');
    expect(new URLSearchParams(router.state.location.search).get('job')).toBe('7');
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('setQuery("") removes ?q= (clean URL is /)', () => {
    const { router, state } = setup('/?q=2408');

    act(() => state().setQuery(''));

    expect(state().query).toBe('');
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('');
  });

  it('toggleJob opens a job with replace, keeps ?q=, and closes it on a second toggle', () => {
    const { router, state } = setup('/?q=river');

    act(() => state().toggleJob(7));

    expect(state().expandedJobId).toBe(7);
    expect(new URLSearchParams(router.state.location.search).get('job')).toBe('7');
    expect(new URLSearchParams(router.state.location.search).get('q')).toBe('river');
    expect(router.state.historyAction).toBe('REPLACE');

    act(() => state().toggleJob(7));

    expect(state().expandedJobId).toBeNull();
    expect(router.state.location.search).toBe('?q=river');
  });

  it('toggleJob on another job switches the expanded job', () => {
    const { router, state } = setup('/?job=7');

    act(() => state().toggleJob(8));

    expect(state().expandedJobId).toBe(8);
    expect(router.state.location.search).toBe('?job=8');
  });

  it('typing and expanding never add history entries', () => {
    const { router, state } = setup('/');

    act(() => state().setQuery('2'));
    act(() => state().setQuery('24'));
    act(() => state().toggleJob(7));

    // A single entry: going back from here leaves nothing to pop to inside the app.
    act(() => {
      void router.navigate(-1);
    });
    expect(router.state.location.search).toBe('?q=24&job=7');
  });
});
