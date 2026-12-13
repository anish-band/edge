import { lazy, Suspense } from 'react';
import { todayKey } from './engine/daily';
import { parsePath, usePath } from './lib/router';
import { Home } from './screens/Home';

const Daily = lazy(() => import('./screens/Daily').then((m) => ({ default: m.Daily })));
const Practice = lazy(() => import('./screens/Practice').then((m) => ({ default: m.Practice })));
const Archive = lazy(() => import('./screens/Archive').then((m) => ({ default: m.Archive })));
const Notebook = lazy(() => import('./screens/notebook/Notebook').then((m) => ({ default: m.Notebook })));
const Styleguide = lazy(() => import('./screens/Styleguide').then((m) => ({ default: m.Styleguide })));

function Route() {
  const { route, query } = parsePath(usePath());
  switch (route) {
    case '/daily': {
      const date = query.get('date');
      const valid = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date < todayKey();
      return valid ? <Daily key={date} dateKey={date} archive /> : <Daily key="today" />;
    }
    case '/practice':
      return <Practice key={query.toString()} />;
    case '/notebook':
      return <Notebook />;
    case '/archive':
      return <Archive />;
    case '/styleguide':
      return <Styleguide />;
    default:
      return <Home />;
  }
}

export default function App() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-dim">…</div>}>
      <Route />
    </Suspense>
  );
}
