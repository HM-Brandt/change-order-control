// Outside React on purpose: the header (app layer) needs to know whether a page holds unsaved
// changes without the page passing state up through the router outlet (D6).
const marks = new Set<symbol>();

/** Marks that some page holds unsaved changes; returns the function that clears the mark. */
export function registerUnsavedChanges(): () => void {
  const mark = Symbol('unsaved-changes');
  marks.add(mark);
  // Deleting a symbol twice is a no-op, so calling the cleanup again never affects other marks.
  return () => {
    marks.delete(mark);
  };
}

export function hasUnsavedChanges(): boolean {
  return marks.size > 0;
}
