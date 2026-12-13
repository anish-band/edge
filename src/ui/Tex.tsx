import { useEffect, useState } from 'react';

/** KaTeX, loaded lazily the first time any maths is shown (keeps the landing bundle small). */
type Katex = typeof import('katex').default;
let katexPromise: Promise<Katex> | null = null;
function loadKatex(): Promise<Katex> {
  if (!katexPromise) {
    katexPromise = Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([m]) => m.default);
  }
  return katexPromise;
}

export function Tex({ tex, display = false, className = '' }: { tex: string; display?: boolean; className?: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadKatex().then((k) => {
      if (live) setHtml(k.renderToString(tex, { displayMode: display, throwOnError: false, output: 'html' }));
    });
    return () => {
      live = false;
    };
  }, [tex, display]);
  if (html == null) return <code className={`num text-sm text-dim ${className}`}>{tex}</code>;
  return display ? (
    <div className={`max-w-full overflow-x-auto overflow-y-hidden ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/** Inline markdown-lite: *emphasis* only. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i) => (p.startsWith('*') && p.endsWith('*') ? <em key={i} className="text-text not-italic underline decoration-you/60 underline-offset-2">{p.slice(1, -1)}</em> : <span key={i}>{p}</span>))}
    </>
  );
}
