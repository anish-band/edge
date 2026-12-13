import { lazy, Suspense } from 'react';
import { parsePath, usePath } from './lib/router';

const Practice = lazy(() => import('./screens/Practice').then((m) => ({ default: m.Practice })));
const Styleguide = lazy(() => import('./screens/Styleguide').then((m) => ({ default: m.Styleguide })));

export default function App() {
  const { route } = parsePath(usePath());
  return (
    <Suspense fallback={<div className="p-6 text-dim">…</div>}>
      {route === '/styleguide' ? <Styleguide /> : route === '/practice' ? <Practice /> : <main className="p-6 font-mono">EDGE · <a className="text-you underline" href="/practice">practice</a></main>}
    </Suspense>
  );
}
