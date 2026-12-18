export function initials(name: string) {
  const w = name
    .replaceAll(/[«»"]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (w.length >= 2) {
    return (w[0][0] + w[1][0]).toUpperCase();
  }
  const caps = ((w[0] ?? '').match(/./gsu) ?? []).filter(
    (c) => c === c.toUpperCase() && /\p{L}/u.test(c),
  );
  return caps.length >= 2 ? caps.slice(0, 2).join('') : (w[0] ?? '').slice(0, 2).toUpperCase();
}
