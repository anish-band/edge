import { useState, type ReactNode } from 'react';
import { useSettings } from '../store/settings';
import { Button, EvInput, Pips, ProbSlider, RangeSlider, Toggle } from '../ui/controls';
import { ROUND_PIPS } from '../ui/pips';
import { Coin, Die, PlayingCard, Scene } from '../ui/illustrations';
import { Meter } from '../ui/Meter';
import { SevenSeg } from '../ui/SevenSeg';
import { Tex } from '../ui/Tex';
import type { Illustration } from '../engine/types';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="instrument space-y-4 p-4">
      <h2 className="text-xs uppercase tracking-[0.25em] text-dim">{title}</h2>
      {children}
    </section>
  );
}

const SCENES: Illustration[] = [
  { kind: 'dice', count: 3 },
  { kind: 'coins', count: 5, pattern: 'HHTHT' },
  { kind: 'cards', count: 5, highlight: 'ace' },
  { kind: 'urn', balls: [{ color: 'red', n: 5 }, { color: 'blue', n: 4 }] },
  { kind: 'doors', n: 4, open: 2 },
  { kind: 'people', n: 23 },
  { kind: 'bus', gaps: [5, 15] },
  { kind: 'stick', marks: 2 },
  { kind: 'test', prevalence: 0.01 },
  { kind: 'walk', start: 3, end: 8 },
  { kind: 'boxes', boxes: ['GG', 'SS', 'GS'] },
  { kind: 'wheel', red: 18, black: 18, green: 1 },
];

export function Styleguide() {
  const { colorblind, sound, set } = useSettings();
  const [p, setP] = useState(0.37);
  const [ev, setEv] = useState(7.5);
  const [quote, setQuote] = useState<[number, number]>([9.5, 11.5]);
  const [meter, setMeter] = useState(412);

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-6">
      <header>
        <h1 className="text-3xl font-bold tracking-[0.2em] text-you">EDGE / styleguide</h1>
        <p className="text-sm text-dim">Every component, in one place.</p>
      </header>

      <Section title="Settings">
        <Toggle label="High-contrast / colourblind mode" on={colorblind} onChange={(v) => set({ colorblind: v })} />
        <Toggle label="Sound" on={sound} onChange={(v) => set({ sound: v })} />
      </Section>

      <Section title="Colour tokens">
        <div className="grid grid-cols-3 gap-2 text-xs">
          {['you', 'truth', 'crowd', 'great', 'good', 'meh', 'miss', 'trap', 'dim'].map((c) => (
            <div key={c} className="flex items-center gap-2">
              <span className="h-5 w-5 rounded" style={{ background: `var(--${c})` }} />
              <span className="num">{c}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <p className="font-display text-2xl font-bold">Your gut said 50%. The dice disagree.</p>
        <p className="num text-sm text-dim">Monospace numbers: 0123456789 · 41.7% · $1,000</p>
        <div className="flex flex-wrap items-end gap-4">
          <SevenSeg value="41.7%" size={56} />
          <SevenSeg value="16.67%" size={40} color="var(--truth)" />
          <SevenSeg value="-3.25" size={32} color="var(--crowd)" />
        </div>
        <Tex tex="P(\text{carrier}\mid +) = \frac{0.95 \cdot 0.01}{0.95\cdot 0.01 + 0.05 \cdot 0.99}" display />
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">Commit</Button>
          <Button variant="truth">Try a twin</Button>
          <Button>Share</Button>
          <Button variant="ghost">Skip</Button>
          <Button size="sm">Small</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Edge meter">
        <div className="flex justify-center">
          <Meter value={meter} />
        </div>
        <div className="flex justify-center gap-2">
          {[0, 180, 412, 560].map((v) => (
            <Button key={v} size="sm" variant="ghost" onClick={() => setMeter(v)}>
              {v}
            </Button>
          ))}
        </div>
      </Section>

      <Section title="Probability slider">
        <ProbSlider
          value={p}
          onChange={setP}
          markers={[
            { value: 0.42, color: 'var(--truth)', label: 'truth' },
            { value: 0.5, color: 'var(--crowd)', label: 'crowd' },
          ]}
        />
      </Section>

      <Section title="EV input">
        <EvInput value={ev} onChange={setEv} range={[1, 20]} unit="$" />
      </Section>

      <Section title="Bid / ask">
        <RangeSlider min={3} max={18} step={0.25} bid={quote[0]} ask={quote[1]} maxWidth={3} onChange={(b, a) => setQuote([b, a])} />
        <p className="num text-center text-sm">
          <span className="text-dim">bid</span> <span className="text-you">{quote[0]}</span> <span className="text-dim">· ask</span> <span className="text-you">{quote[1]}</span>
        </p>
      </Section>

      <Section title="Difficulty pips">
        <Pips
          pips={ROUND_PIPS.map((r, i) => ({
            ...r,
            state: i < 2 ? 'done' : i === 2 ? 'current' : 'todo',
            result: i === 0 ? 'var(--great)' : i === 1 ? 'var(--meh)' : undefined,
          }))}
        />
      </Section>

      <Section title="Dice, coins, cards">
        <div className="flex flex-wrap items-center gap-2">
          {[1, 2, 3, 4, 5, 6].map((f) => (
            <Die key={f} face={f} />
          ))}
          <Die sides={20} face={17} />
          <Die />
        </div>
        <div className="flex flex-wrap gap-2">
          <Coin heads />
          <Coin heads={false} />
          <Coin />
          <PlayingCard card={0} />
          <PlayingCard card={13 + 11} />
          <PlayingCard card={39 + 9} hot />
          <PlayingCard />
        </div>
      </Section>

      <Section title="Prompt illustrations">
        <div className="grid grid-cols-2 gap-4">
          {SCENES.map((s, i) => (
            <div key={i} className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-lg bg-ink/50 p-2">
              <Scene ill={s} />
              <span className="num text-[10px] text-dim">{s.kind}</span>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
