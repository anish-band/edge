import { lazy, Suspense } from 'react';
import { parsePath, usePath } from './lib/router';

const Styleguide = lazy(() => import('./screens/Styleguide').then((m) => ({ default: m.Styleguide })));

export default function App() {
  const { route } = parsePath(usePath());
  return (
    <Suspense fallback={<div className="p-6 text-dim">…</div>}>
      {route === '/styleguide' ? <Styleguide /> : <main className="p-6 font-mono">EDGE</main>}
    </Suspense>
  );
}
