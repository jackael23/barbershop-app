import { flushSync } from 'react-dom';

/** Lumilipat ang napiling gupit papunta sa susunod na screen, kung suportado ng browser. */
export function smoothly(change: () => void) {
  const doc = document as Document & { startViewTransition?: (f: () => void) => unknown };
  if (!doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  doc.startViewTransition(() => flushSync(change));
}
