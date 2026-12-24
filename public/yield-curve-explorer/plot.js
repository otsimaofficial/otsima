const colors = ["#0f7d52", "#344a70", "#a8581c", "#19201c"];
export function plot(
  title,
  axes,
  source,
  series,
  caption,
  labels = [],
  zero = false,
) {
  const points = series
    .flatMap((s) => s.points)
    .filter((p) => Number.isFinite(p[1]));
  if (!points.length)
    return '<p class="notice">No supported values for ' + title + ".</p>";
  const mobile = matchMedia("(max-width:700px)").matches;
  const w = mobile ? 345 : 1000,
    l = mobile ? 52 : 70,
    r = w - 22,
    b = 245;
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const lo = labels.length ? 0 : Math.min(...xs),
    hi = labels.length ? labels.length - 1 : Math.max(...xs);
  const floor = Math.min(...ys, ...(zero ? [0] : [])),
    ceil = Math.max(...ys, ...(zero ? [0] : []));
  const pad = Math.max((ceil - floor) * 0.08, 0.00001);
  const x = (v) => l + ((r - l) * (v - lo)) / (hi - lo || 1),
    y = (v) => b - ((b - 15) * (v - floor + pad)) / (ceil - floor + 2 * pad);
  const label = (a, c, t, anchor = "middle") =>
    '<text x="' +
    a +
    '" y="' +
    c +
    '" text-anchor="' +
    anchor +
    '">' +
    t +
    "</text>";
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const v = floor + ((ceil - floor) * i) / 4;
    if (i && ceil === floor) continue;
    svg +=
      '<path stroke="#dce5df" d="M' +
      l +
      " " +
      y(v) +
      "H" +
      r +
      '"/>' +
      label(l - 6, y(v) + 4, v.toFixed(ceil - floor < 0.1 ? 4 : 2), "end");
  }
  if (zero)
    svg +=
      '<path stroke="#7c8b83" stroke-dasharray="4 4" d="M' +
      l +
      " " +
      y(0) +
      "H" +
      r +
      '"/>';
  const n = mobile ? 2 : 5;
  for (let i = 0; i <= n; i++) {
    const v = lo + ((hi - lo) * i) / n;
    svg += label(
      x(labels.length ? Math.round(v) : v),
      b + 22,
      labels.length ? labels[Math.round(v)] : +v.toFixed(2),
      i === 0 ? "start" : i === n ? "end" : "middle",
    );
  }
  let key = "";
  series.forEach(({ name, points, dots }, j) => {
    const color = dots ? colors[3] : colors[j % 3];
    key +=
      '<span style="color:' +
      color +
      '">' +
      (dots ? "● " : ["━ ", "┄ ", "··· "][j % 3]) +
      name +
      "</span>";
    let path = "",
      markers = "",
      gap = true;
    for (const [a, v] of points) {
      if (v === null) {
        gap = true;
        continue;
      }
      path += (gap ? "M" : "L") + x(a) + " " + y(v);
      gap = false;
      markers +=
        '<circle cx="' +
        x(a) +
        '" cy="' +
        y(v) +
        '" r="' +
        (dots ? 4 : points.length > 30 ? 3 : 2.7) +
        '" fill="' +
        (!dots && points.length > 30 ? "transparent" : color) +
        '"><title>' +
        name +
        " · " +
        (labels[a] ?? a.toFixed(2)) +
        " : " +
        v.toFixed(5) +
        "</title></circle>";
    }
    if (!dots)
      svg +=
        '<path fill="none" stroke="' +
        color +
        '" stroke-width="2.5" stroke-dasharray="' +
        ["none", "8 5", "2 4"][j % 3] +
        '" d="' +
        path +
        '"/>';
    svg += markers;
  });
  return (
    "<figure><h2>" +
    title +
    "</h2><p>" +
    axes +
    '</p><div class="key">' +
    key +
    '</div><svg role="img" aria-label="' +
    title +
    ". " +
    caption +
    '" viewBox="0 0 ' +
    w +
    ' 278" font-size="' +
    (mobile ? 11 : 14) +
    '" fill="#53635b">' +
    svg +
    "</svg><figcaption>" +
    source +
    " · " +
    caption +
    "</figcaption></figure>"
  );
}
