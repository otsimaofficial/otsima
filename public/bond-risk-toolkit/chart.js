const colors = ["#0f7d52", "#344a70", "#a8581c"];
export function chart(title, subtitle, rows, series, caption, flow = false) {
  const mobile = matchMedia("(max-width:700px)").matches;
  const width = mobile ? 340 : 1000,
    left = mobile ? 60 : 90,
    right = width - 22,
    top = 20,
    bottom = 245;
  const values = series.flatMap(([key]) => rows.map((r) => r[key]));
  const max = Math.max(...values),
    min = Math.min(...values, ...(flow ? [0] : []));
  const spread = max - min || 1;
  const x = (i) =>
    rows.length === 1
      ? (right + left) / 2
      : left + ((right - left) * i) / (rows.length - 1);
  const y = (v) => bottom - ((v - min) / spread) * (bottom - top);
  const line = (a, b, c, d, dash = "") =>
    '<path stroke="' +
    (dash ? "#78867e" : "#dce5df") +
    '" stroke-dasharray="' +
    dash +
    '" d="M' +
    a +
    " " +
    b +
    "L" +
    c +
    " " +
    d +
    '"/>';
  const label = (a, b, str, anchor = "middle") =>
    '<text x="' +
    a +
    '" y="' +
    b +
    '" text-anchor="' +
    anchor +
    '">' +
    str +
    "</text>";
  let svg = "";
  for (let i = 0; i <= 4; i++) {
    const val = min + (spread * i) / 4;
    svg +=
      line(left, y(val), right, y(val)) +
      label(
        left - 6,
        y(val) + 4,
        val.toFixed(spread < 0.01 ? 6 : spread < 1 ? 4 : 2),
        "end",
      );
  }
  const ticks = new Set(
    Array.from({ length: mobile ? 3 : 6 }, (_, i) =>
      Math.round(((rows.length - 1) * i) / (mobile ? 2 : 5)),
    ),
  );
  if (!flow) {
    ticks.add(10);
    svg += line(x(10), top, x(10), bottom, "4 4");
    if (min < 0) svg += line(left, y(0), right, y(0), "3 4");
  }
  for (const i of ticks) {
    const r = rows[i];
    svg += label(
      x(i),
      bottom + 22,
      flow ? r.date : r.bp,
      rows.length === 1
        ? "middle"
        : i === 0
          ? "start"
          : i === rows.length - 1
            ? "end"
            : "middle",
    );
  }
  series.forEach(([key, name], j) => {
    const pts = rows.map((r, i) => x(i) + "," + y(r[key])).join(" ");
    if (!flow)
      svg +=
        '<polyline fill="none" stroke="' +
        colors[j] +
        '" stroke-width="2.6" stroke-dasharray="' +
        ["none", "8 5", "2 4"][j] +
        '" points="' +
        pts +
        '"/>';
    rows.forEach((r, i) => {
      const desc =
        "<title>" +
        (flow ? r.date : r.bp + " bp") +
        " · " +
        name +
        " " +
        r[key].toFixed(6) +
        " NGN</title>";
      const w = Math.min(26, ((right - left) / rows.length) * 0.6);
      svg += flow
        ? '<rect fill="' +
          colors[j] +
          '" x="' +
          (x(i) - w / 2) +
          '" y="' +
          y(r[key]) +
          '" width="' +
          w +
          '" height="' +
          (bottom - y(r[key])) +
          '">' +
          desc +
          "</rect>"
        : '<circle cx="' +
          x(i) +
          '" cy="' +
          y(r[key]) +
          '" r="' +
          (i === 10 ? 4 : 2.5) +
          '" fill="' +
          colors[j] +
          '">' +
          desc +
          "</circle>";
    });
  });
  return (
    "<figure><h2>" +
    title +
    "</h2><p>" +
    subtitle +
    '</p><div class="key">' +
    series
      .map(
        (s, j) =>
          '<span style="color:' +
          colors[j] +
          '">' +
          ["━", "┄", "···"][j] +
          " " +
          s[1] +
          "</span>",
      )
      .join("") +
    '</div><svg role="img" aria-label="' +
    title +
    ". " +
    caption +
    '" viewBox="0 0 ' +
    width +
    ' 277" font-size="' +
    (mobile ? 11 : 14) +
    '" fill="#53635b">' +
    svg +
    "</svg><figcaption>" +
    caption +
    "</figcaption></figure>"
  );
}
