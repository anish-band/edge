import { useSyncExternalStore } from 'react';

/** A tiny pathname router: enough for a handful of screens, no dependency. */
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', fn);
  };
}

export function navigate(path: string, replace = false) {
  if (path === location.pathname + location.search) return;
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  listeners.forEach((l) => l());
  window.scrollTo(0, 0);
}

export function usePath(): string {
  return useSyncExternalStore(
    subscribe,
    () => location.pathname + location.search,
    () => '/',
  );
}

export function parsePath(path: string): { route: string; query: URLSearchParams } {
  const [p, q = ''] = path.split('?');
  return { route: p.replace(/\/+$/, '') || '/', query: new URLSearchParams(q) };
}
