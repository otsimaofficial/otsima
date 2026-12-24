const colors = ["#0f7d52", "#253e58", "#af6811", "#846395"];
export function chart(
  title,
  subtitle,
  dates,
  lines,
  unit,
  caption,
  mode = "",
  cut = 0,
) {
  const mobile = innerWidth < 700,
    w = mobile ? 350 : 1020,
    h = mobile ? 235 : 248,
    l = 50,
    r = w - 16;
  const vals = lines.flatMap((a) => a.values).filter(Number.isFinite);
  if (!vals.length) return "<p>No valid observations to plot.</p>";
  const max = Math.max(...vals),
    min = Math.min(...vals, 0),
    span = max - min || 1;
  const n = dates.length,
    x = (i) => l + ((r - l) * i) / (n - 1),
    y = (v) => 12 + ((h - 12) * (max - v)) / span;
  let svg = "";
  if (cut)
    svg +=
      '<rect x="' +
      x(cut) +
      '" y="10" width="' +
      (r - x(cut)) +
      '" height="' +
      (h - 10) +
      '" fill="#e9f6ef"/>';
  for (let j = 0; j <= 4; j++) {
    const v = min + (j * span) / 4;
    svg +=
      '<path stroke="#dfe7e2" d="M' +
      l +
      " " +
      y(v) +
      "H" +
      r +
      '"/><text text-anchor="end" x="' +
      (l - 6) +
      '" y="' +
      (y(v) + 4) +
      '">' +
      v.toFixed(max > 10 ? 0 : 1) +
      unit +
      "</text>";
  }
  const ticks = mobile ? 2 : 5;
  for (let j = 0; j <= ticks; j++) {
    const i = Math.round((j * (n - 1)) / ticks);
    svg +=
      '<text text-anchor="' +
      (!j ? "start" : j === ticks ? "end" : "middle") +
      '" x="' +
      x(i) +
      '" y="' +
      (h + 22) +
      '">' +
      dates[i] +
      "</text>";
  }
  let marks = "";
  lines.forEach(({ values, name }, k) => {
    const color = colors[k];
    let path = "";
    values.forEach((v, i) => {
      if (v === null) return;
      const label =
        "<title>" +
        dates[i] +
        " · " +
        name +
        ": " +
        v.toFixed(3) +
        unit +
        "</title>";
      if (mode === "hist") {
        const width = (r - l) / (n - 1);
        svg +=
          '<rect x="' +
          (x(i) - width * 0.45) +
          '" y="' +
          y(v) +
          '" width="' +
          width * 0.9 +
          '" height="' +
          (h - y(v)) +
          '" fill="' +
          (i >= cut ? "#a95322" : color) +
          '">' +
          label +
          "</rect>";
        return;
      }
      path += (path ? "L" : "M") + x(i).toFixed(2) + " " + y(v).toFixed(2);
      const hit = mode === "hits" && !k && v > lines[1].values[i];
      marks +=
        '<circle cx="' +
        x(i) +
        '" cy="' +
        y(v) +
        '" r="' +
        (hit ? 4 : 3) +
        '" fill="' +
        (hit ? "#b6451e" : "transparent") +
        '">' +
        label +
        "</circle>";
    });
    if (path)
      svg +=
        '<path d="' +
        path +
        '" fill="none" stroke="' +
        color +
        '" stroke-width="' +
        (k || n < 500 ? 1.9 : 1.2) +
        '" ' +
        (k > 1 ? 'stroke-dasharray="' + (k === 2 ? "6 3" : "2 2") + '"' : "") +
        "/>";
  });
  const legend = lines
    .map(
      (a, i) => '<span style="color:' + colors[i] + '">━ ' + a.name + "</span>",
    )
    .join(" &nbsp; ");
  return (
    '<figure><div class="heading"><h2>' +
    title +
    "</h2><div>" +
    legend +
    "</div></div><p>" +
    subtitle +
    '</p><svg role="img" aria-label="' +
    title +
    ". " +
    caption +
    '" viewBox="0 0 ' +
    w +
    " " +
    (h + 30) +
    '" fill="#53635b" font-size="12">' +
    svg +
    marks +
    "</svg><figcaption>" +
    caption +
    "</figcaption></figure>"
  );
}
export function histogram(sample, q) {
  const step = Math.max(q - Math.min(...sample), Math.max(...sample) - q) / 18;
  const start = Math.floor((Math.min(...sample) - q) / step),
    end = Math.floor((Math.max(...sample) - q) / step);
  const bins = Array(end - start + 1).fill(0);
  for (const v of sample) bins[Math.floor((v - q) / step) - start]++;
  const labels = bins.map(
    (_, i) => (q + (start + i + 0.5) * step).toFixed(2) + "%",
  );
  return chart(
    "Loss distribution",
    "250 preceding days · bin centres in loss %",
    labels,
    [{ name: "Days", values: bins }],
    "",
    "Shaded region: losses at or above " +
      q.toFixed(3) +
      "% VaR. " +
      sample.filter((v) => v >= q).length +
      " observations in that region.",
    "hist",
    -start,
  );
}
