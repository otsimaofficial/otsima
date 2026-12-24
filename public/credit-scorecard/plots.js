export const names = ["WoE logistic", "XGBoost"];
export const num = (v) => (v == null ? "—" : v.toFixed(4));
export const pct = (v) => (v == null ? "—" : (100 * v).toFixed(2) + "%");
export const colors = ["#0f7d52", "#344a70"];
export function plot(models, type, rate) {
  const [title, horizontal, vertical] = {
    roc: ["ROC curve", "False positive rate", "True positive rate"],
    pr: ["Precision–recall", "Recall", "Precision"],
    cal: [
      "Probability calibration",
      "Mean predicted PD",
      "Observed default rate",
    ],
  }[type];
  const cal = type === "cal";
  const series = models.map((m) =>
    cal ? m.cal.filter((r) => r[0] >= 30).map((r) => [r[2], r[3]]) : m[type],
  );
  const max = cal
    ? Math.max(0.1, Math.ceil(Math.max(0, ...series.flat(2)) * 10) / 10)
    : 1;
  const x = (v) => 48 + (v / max) * 396,
    y = (v) => 244 - (v / max) * 224;
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const v = (i * max) / 4,
      t = +(100 * v).toFixed(1) + "%";
    svg +=
      '<path stroke="#e0e8e3" d="M48 ' +
      y(v) +
      "H444M" +
      x(v) +
      ' 20V244"/><text text-anchor="end" x="42" y="' +
      (y(v) + 5) +
      '">' +
      t +
      '</text><text text-anchor="middle" x="' +
      x(v) +
      '" y="266">' +
      t +
      "</text>";
  }
  svg +=
    '<path stroke="#79847f" stroke-dasharray="5 5" d="M48 ' +
    y(type === "pr" ? rate : 0) +
    "L444 " +
    y(type === "pr" ? rate : max) +
    '"/>';
  series.forEach((points, j) => {
    const line = points.map(([a, b]) => x(a) + "," + y(b)).join(" ");
    if (points.length)
      svg +=
        '<polyline fill="none" points="' +
        line +
        '" stroke="' +
        colors[j] +
        '" stroke-width="2.7" ' +
        (j ? 'stroke-dasharray="7 4"' : "") +
        "/>";
    for (const [a, b] of points)
      svg +=
        '<circle cx="' +
        x(a) +
        '" cy="' +
        y(b) +
        '" r="4" fill="' +
        (cal ? colors[j] : "transparent") +
        '"><title>' +
        names[j] +
        " · " +
        horizontal +
        ": " +
        pct(a) +
        " · " +
        vertical +
        ": " +
        pct(b) +
        "</title></circle>";
  });
  const caption = cal
    ? "Dotted diagonal = perfect agreement. Bins with fewer than 30 histories omitted."
    : type === "roc"
      ? "Dotted diagonal = random ranking."
      : "Dotted baseline = observed event rate " + pct(rate) + ".";
  return (
    "<figure><h2>" +
    title +
    "</h2><p>" +
    vertical +
    " vs. " +
    horizontal.toLowerCase() +
    '</p><div class="key">' +
    models
      .map(
        (m, j) =>
          "<span>" +
          (j ? "┄ " : "━ ") +
          names[j] +
          " · " +
          (cal
            ? "mean PD " + pct(m.mean)
            : num(m.values[type === "roc" ? 0 : 1])) +
          "</span>",
      )
      .join("") +
    '</div><svg role="img" aria-label="' +
    title +
    " · " +
    caption +
    '" viewBox="0 0 472 276" font-size="14" fill="#53635b">' +
    svg +
    "</svg><figcaption>" +
    caption +
    "</figcaption></figure>"
  );
}
export function waterfall(tree, features) {
  let total = tree.base;
  const steps = tree.case.map((v, i) => {
    const start = total;
    total += v;
    return [features[i], start, total];
  });
  const values = steps.flatMap((row) => row.slice(1));
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const x = (v) => 212 + ((v - lo) * 228) / (hi - lo || 1);
  let svg = "";
  steps.forEach(([name, start, end], i) => {
    const y = 20 + i * 46;
    svg +=
      '<text x="0" y="' +
      (y + 14) +
      '">' +
      name +
      '</text><rect x="' +
      Math.min(x(start), x(end)) +
      '" y="' +
      y +
      '" width="' +
      Math.abs(x(start) - x(end)) +
      '" height="20" fill="' +
      colors[+(end < start)] +
      '"/><text x="522" text-anchor="end" y="' +
      (y + 14) +
      '">' +
      (end > start ? "+" : "") +
      num(end - start) +
      "</text>";
    if (i < 3)
      svg +=
        '<path stroke="#78877d" stroke-dasharray="3 3" d="M' +
        x(end) +
        " " +
        (y + 20) +
        'v26"/>';
  });
  return (
    "<figure><h2>TreeSHAP waterfall</h2><p>Base " +
    num(tree.base) +
    " → final " +
    num(total) +
    ' log-odds</p><svg viewBox="0 0 528 196" role="img" aria-label="Cumulative tree contributions, tabulated below" font-size="15">' +
    svg +
    "</svg><figcaption>Fixed case · estimated 365-day PD " +
    pct(tree.prob) +
    ". Positive increments raise model log-odds.</figcaption></figure>"
  );
}
