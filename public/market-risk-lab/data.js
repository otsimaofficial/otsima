export function random(seed) {
  return () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) + 0.5) / 4294967296;
}
export function normal(r) {
  return Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r());
}
export function weekdays(from, to) {
  const dates = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86400000) {
    const d = new Date(t);
    if (d.getUTCDay() % 6) dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}
export function clean(rows) {
  if (!rows.length) throw Error("No observations available.");
  const map = new Map(),
    flags = { missing: 0, duplicate: 0, invalid: 0, stale: 0 };
  for (const [date, value] of rows) {
    if (map.has(date)) flags.duplicate++;
    else map.set(date, value);
  }
  const series = [];
  let previous;
  const dates = [...map.keys()].sort();
  for (const date of weekdays(dates[0], dates.at(-1))) {
    const value = map.get(date);
    if (!map.has(date)) flags.missing++;
    else if (!Number.isFinite(value) || value <= 0) flags.invalid++;
    else {
      if (value === previous) flags.stale++;
      series.push({
        date,
        value,
        loss: previous ? 100 * (1 - value / previous) : null,
      });
      previous = value;
      continue;
    }
    previous = null;
  }
  return { series, flags };
}
