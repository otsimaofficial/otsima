export const fmt = (x) => x.toFixed(3),
  pct = (x) => fmt(x) + "%";
export function verdict(t) {
  return t.reason
    ? "Inconclusive: " + t.reason
    : "LR " +
        fmt(t.lr) +
        " · p " +
        (t.p < 0.001 ? "<0.001" : fmt(t.p)) +
        " · " +
        (t.p < 0.05 ? "Reject" : "Not rejected");
}
export function csv(a, j) {
  const { config: c, rows, split, vol, risk } = a;
  const lines = [
    ["Market Risk Analytics Lab", a.runId, a.time],
    [
      "Synthetic level points · arithmetic losses % · 1 day",
      c.id,
      c.year,
      c.c,
      risk[j].name,
    ],
    ["SHA-256", c.hash],
    ["Training", rows[0].date, rows[split - 1].date, split],
    ["Holdout", rows[split].date, rows.at(-1).date, rows.length - split],
    ["Window", 250, "Normal draws", 5000, "Seed", 714 + rows.length - 1],
    ["Quality", JSON.stringify(a.flags)],
    [
      "Method",
      "Final VaR %",
      "Final ES %",
      "Exceptions",
      "Expected",
      "Observed coverage %",
      "Kupiec",
      "Independence",
      "Conditional",
      "00/01/10/11",
    ],
  ];
  for (const m of risk)
    lines.push([
      m.name,
      fmt(m.var),
      fmt(m.es),
      m.k,
      fmt(m.n * (1 - c.c)),
      fmt(100 * (1 - m.k / m.n)),
      ...m.tests.map(verdict),
      m.counts.join("/"),
    ]);
  lines.push([
    "Model",
    "QLIKE",
    "Squared residual AC1",
    "Iterations",
    "Normalized coefficients",
  ]);
  for (const v of vol)
    lines.push(
      v.error
        ? [v.name, v.error]
        : [v.name, fmt(v.qlike), fmt(v.ac), v.iter, ...v.params],
    );
  lines.push([
    "Date",
    "Level",
    "Loss %",
    "Sample",
    ...risk.flatMap((m) => [m.name + " VaR %", m.name + " ES %", "Exception"]),
    ...vol.map((v) => v.name + " sigma %"),
  ]);
  rows.forEach((r, i) =>
    lines.push([
      r.date,
      r.value,
      r.loss,
      i < split ? "Training" : "Holdout",
      ...risk.flatMap((m) => {
        const p = m.path[i - split];
        return p ? [p.var, p.es, +(r.loss > p.var)] : ["", "", ""];
      }),
      ...vol.map((v) => v.sigma?.[i] ?? ""),
    ]),
  );
  return lines
    .map((row) =>
      row.map((s) => '"' + String(s).replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n");
}
