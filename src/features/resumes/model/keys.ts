export function withKeys<T>(list: T[], text: (x: T) => string): Array<{ key: string; item: T }> {
  const seen = new Map<string, number>();
  return list.map((item) => {
    const base = text(item);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { key: n === 1 ? base : `${base}#${n}`, item };
  });
}
