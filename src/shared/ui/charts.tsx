import type { CSSProperties, ReactNode } from 'react';

/*
 * Small charts for metric tiles, in the manner of Apple Health: one number, one picture that fits the kind of number.
 * Each chart is decorative (aria-hidden): the number and its caption carry the meaning as text.
 */

/** A metric tile: coloured label with an icon, a big value with a smaller unit, a badge, and a chart under it. */
export function MetricTile({ label, color, value, unit, badge, note, chart }: {
  label: string; color: string; value: ReactNode; unit?: string; badge?: ReactNode; note?: ReactNode; chart?: ReactNode;
}) {
  return (
    <section className="cb-metric" style={{ '--metric': color } as CSSProperties} aria-label={label}>
      <div className="cb-metric-label" data-text-style="label">{label}</div>
      <div className="cb-metric-value"><span className="cb-metric-num">{value}</span>{unit && <span data-text-style="label-lg" className="muted">{unit}</span>}</div>
      {(badge || note) && <div className="cb-metric-meta">{badge}{note && <span data-text-style="body-sm" className="muted">{note}</span>}</div>}
      {chart && <div className="cb-metric-chart" aria-hidden="true">{chart}</div>}
    </section>
  );
}

/** Bars for a short series, the last one in full colour. */
export function SparkBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <span className="cb-spark">
      {values.map((v, i) => <span key={i} data-last={i === values.length - 1 || undefined} style={{ height: `${Math.max(6, (v / max) * 100)}%` }} />)}
    </span>
  );
}

/** A share as a ring (Activity rings). */
export function Ring({ value, size = 64 }: { value: number; size?: number }) {
  return <Arcs size={size} parts={[{ key: 'v', value: Math.max(0, Math.min(1, value)) }]} total={1} />;
}

/**
 * One drawing for every round chart, so the KPI ring and the sources donut look alike: the same track,
 * a stroke of 14% of the size, round ends, and a gap between parts that stays visible at any size.
 */
const RATIO = 0.14;
function Arcs({ size, parts, total }: { size: number; parts: { key: string; value: number; color?: string }[]; total: number }) {
  const stroke = Math.max(4, Math.round(size * RATIO));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = parts.filter((p) => p.value > 0);
  // Round ends reach half a stroke past each end of the dash: shorten by a stroke and a gap, start half of that later.
  const cut = shown.length > 1 ? stroke + 3 : 0;
  let offset = 0;
  return (
    <svg className="cb-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="cb-ring-track" />
      {shown.map((p) => {
        const len = (p.value / (total || 1)) * c;
        const el = <circle key={p.key} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={p.color ? undefined : 'cb-ring-fill'} stroke={p.color}
          strokeDasharray={`${Math.max(0.001, len - cut)} ${c}`} strokeDashoffset={-(offset + cut / 2)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
        offset += len;
        return el;
      })}
    </svg>
  );
}

/** Where a value sits between the lowest and the highest (Health «range»): a track from min to max with a dot at the average. */
export function RangeBar({ min, max, value, scale }: { min: number; max: number; value: number; scale: number }) {
  const pos = (x: number) => `${(Math.max(0, Math.min(scale, x)) / Math.max(1, scale)) * 100}%`;
  return (
    <span className="cb-range">
      <span className="cb-range-span" style={{ left: pos(min), width: `calc(${pos(max)} - ${pos(min)})` }} />
      <span className="cb-range-dot" style={{ left: pos(value) }} />
    </span>
  );
}

/** One dot per item, the counted ones in colour: «5 of 16» seen at once. */
export function DotGrid({ total, on, cap = 40 }: { total: number; on: number; cap?: number }) {
  const n = Math.min(total, cap);
  const k = Math.round((on / Math.max(1, total)) * n);
  return <span className="cb-dotgrid">{Array.from({ length: n }, (_, i) => <span key={i} data-on={i < k || undefined} />)}</span>;
}

/** Shares of a whole as a donut, with a number in the middle. */
export function Donut({ items, size = 148, center }: { items: { key: string; value: number; color: string }[]; size?: number; center?: ReactNode }) {
  const total = items.reduce((n, it) => n + it.value, 0);
  return (
    <span className="cb-donut" style={{ width: size, height: size }}>
      <Arcs size={size} parts={items} total={total} />
      {center && <span className="cb-donut-center">{center}</span>}
    </span>
  );
}

/** The left laurel branch from the design (32×32, outlined leaves); the right one is its mirror. Drawn in the text colour. */
const BRANCH = 'M22.8065 3.33284C22.0142 3.30585 21.2438 3.50409 20.5817 3.90533C19.9195 4.30657 19.3918 4.89497 19.0576 5.6046C18.7234 6.31422 18.5959 7.11704 18.6894 7.92308C18.783 8.72913 19.0939 9.50655 19.5872 10.1683C20.3795 10.1952 21.1499 9.99701 21.8121 9.59577C22.4742 9.19453 23.002 8.60613 23.3362 7.8965C23.6704 7.18688 23.7979 6.38406 23.7043 5.57802C23.6107 4.77197 23.2999 3.99454 22.8065 3.33284ZM17.8508 13.5738C18.3978 13 18.762 12.2928 18.9026 11.5314C19.0432 10.7701 18.9546 9.98464 18.6468 9.26316C18.339 8.54169 17.8241 7.91267 17.1599 7.44659C16.4956 6.9805 15.7083 6.69577 14.886 6.62429C14.339 7.19812 13.9748 7.90534 13.8342 8.6667C13.6936 9.42806 13.7822 10.2135 14.09 10.9349C14.3978 11.6564 14.9127 12.2854 15.5769 12.7515C16.2412 13.2176 17.0286 13.5023 17.8508 13.5738ZM17.4185 18.1019C17.7526 17.383 17.8708 16.5964 17.7598 15.8301C17.6488 15.0639 17.3131 14.3484 16.7902 13.7637C16.2673 13.179 15.578 12.7483 14.7993 12.5198C14.0207 12.2913 13.1836 12.2741 12.3818 12.47C12.0477 13.1889 11.9295 13.9756 12.0405 14.7418C12.1515 15.508 12.4872 16.2236 13.0101 16.8083C13.533 17.393 14.2223 17.8237 15.001 18.0522C15.7796 18.2807 16.6167 18.2979 17.4185 18.1019ZM20.038 22.8837C20.1358 22.097 20.0072 21.3119 19.6667 20.6166C19.3263 19.9212 18.7874 19.343 18.1105 18.9467C17.4336 18.5504 16.6454 18.3516 15.8342 18.3728C15.0231 18.3939 14.2209 18.634 13.5178 19.0663C13.4201 19.853 13.5487 20.638 13.8891 21.3334C14.2295 22.0287 14.7684 22.6069 15.4453 23.0033C16.1222 23.3996 16.9104 23.5983 17.7216 23.5772C18.5328 23.5561 19.3349 23.3159 20.038 22.8837ZM23.8342 27.3333C23.7582 26.5442 23.4617 25.8061 22.9779 25.2016C22.4941 24.5971 21.8422 24.1502 21.0952 23.9109C20.3483 23.6716 19.5357 23.6493 18.7486 23.8467C17.9615 24.044 17.231 24.4532 16.6389 25.0282C16.7149 25.8173 17.0115 26.5555 17.4952 27.16C17.979 27.7644 18.6309 28.2114 19.3779 28.4507C20.1249 28.69 20.9374 28.7122 21.7245 28.5149C22.5116 28.3175 23.2421 27.9084 23.8342 27.3333Z';
function Branch({ flip }: { flip?: boolean }) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d={BRANCH} stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A short distinction between two laurel branches: «Топ 10%». */
export function Laurels({ children }: { children: ReactNode }) {
  return <span className="cb-laurels"><Branch />{children}<Branch flip /></span>;
}
