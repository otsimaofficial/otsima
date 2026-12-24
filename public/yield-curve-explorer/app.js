import { plot } from "./plot.js";
const $ = (q) => document.querySelector(q);
const tabs = {
  overview: "Overview",
  curve: "Curve",
  compare: "Compare",
  history: "History",
  factors: "Factors",
  report: "Report",
};
$("nav").innerHTML = Object.entries(tabs)
  .map(([id, label]) => '<a href="#' + id + '">' + label + "</a>")
  .join("");
const f = (n, k = 3) => (Number.isFinite(n) ? n.toFixed(k) : "—");
const pct = (n) => (n == null ? "—" : f(n) + "%");
const p = (t) => "<p>" + t + "</p>";
const notice = (t) => '<p class="notice">' + t + "</p>";
const panel = (t, b) => "<section><h2>" + t + "</h2>" + b + "</section>";
const table = (heads, rows) =>
  '<div class="scroll" tabindex="0" role="region" aria-label="' +
  heads[0] +
  ' table"><table><thead><tr>' +
  heads.map((t) => "<th>" + t + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (r) =>
        "<tr>" +
        r
          .map((t) =>
            typeof t === "string" && t.startsWith("<td ")
              ? t
              : "<td>" + t + "</td>",
          )
          .join("") +
        "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const stat = (title, v, desc, hint) =>
  '<div class="stat"><p><span class="tip" tabindex="0" aria-label="' +
  title +
  ": " +
  hint +
  '" data-tip="' +
  hint +
  '">' +
  title +
  "</span></p><strong>" +
  v +
  "</strong>" +
  p(desc) +
  "</div>";
const diff = (a, b) => (a == null || b == null ? null : 100 * (a - b));
const shape = (g) => [
  g?.[4],
  diff(g?.[6], g?.[2]),
  g?.[4] != null && g[2] != null && g[6] != null
    ? 100 * (2 * g[4] - g[2] - g[6])
    : null,
];
const definition =
  "Level = 5Y rate (%). Slope = 10Y − 2Y. Curvature = 2 × 5Y − 2Y − 10Y. Spreads in bp; 1 percentage point = 100 bp.";
const scope =
  "All rates and dates are fictional. No licensed DMO or FMDQ observations. Coupon YTM describes one bond’s yield, an auction rate describes a primary issue, and a spot rate discounts one payment. A par yield would price a coupon bond at face value. No series is certified for discounting.";
const methods =
  "Equal-weight least squares on identical eligible inputs. Nelson–Siegel (NS) uses β₀ + β₁A + β₂B, with A = (1 − exp(−t/τ))/(t/τ), B = A − exp(−t/τ). NSS adds β₃B(t, τ₂). β₀ 0–40%, other coefficients ±25 percentage points. Decay bounds 0.15–3 and 3.01–16 years. Three starts; smallest converged squared error retained. Minimum distinct maturities: linear 2, NS 6, NSS 8. No extrapolation.";
const dates = Array.from(
  { length: 16 },
  (_, i) =>
    2022 + Math.floor(i / 4) + "-" + ["01", "04", "07", "10"][i % 4] + "-15",
);
dates.forEach((s) => $("#date").add(new Option(s)));
$("#date").selectedIndex = 15;
let db,
  index,
  model,
  prior = 11,
  tenor = 4,
  token = 0;
function draw() {
  const tab = Object.hasOwn(tabs, location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
  for (const link of document.querySelectorAll("nav a"))
    if (link.hash === "#" + tab) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  if (!db) return;
  const { history: h, config: c } = db,
    { grid: g, models: names, unit } = c;
  const a = h[index],
    b = h[prior],
    m = a.models[model],
    ref = b.models[model],
    pc = db.factors[model];
  const spot = c.kind === "Dirty price",
    eligible = a.rows.filter((r) => r.flag === "eligible");
  const src = c.source + " · " + c.curveType + " · " + a.date;
  const period = dates[0] + " to " + dates.at(-1);
  const research =
    c.source + " · " + period + " · " + c.curveType + " · " + names[model];
  const basis = spot
    ? "Dirty prices in NGN per 100. Semiannual regular coupons, par redemption, valuation on coupon date after payment. Spot discount factor = (1 + rate% / 200)^(−2t). Linear benchmark bootstraps spot knots sequentially."
    : "Semiannual nominal rates (%). Linear interpolation passes through eligible observations. This is not a zero curve.";
  const meta =
    src +
    " · " +
    names[model] +
    " · " +
    (c.gaps ? "Archive with gaps" : "Complete archive") +
    " · NGN · nominal semiannual";
  const missing = 13 - a.rows.length,
    stale = a.rows.length - a.t.length;
  const warnings =
    (missing || stale
      ? notice(
          missing +
            " absent maturities · " +
            stale +
            " stale excluded. Interior holes may be fitted; unsupported tails stay blank.",
        )
      : "") +
    (m.error
      ? notice(names[model] + ": " + m.error + ". No substitute fit used.")
      : m.spread > 5 || (model && m.starts.length < 3)
        ? notice(
            "Fit sensitivity: some starts failed or fitted rates differ by over 5 bp. Inspect diagnostics.",
          )
        : "");
  const stats =
    '<div class="stats">' +
    stat(
      "Observations",
      a.t.length + " / 13",
      "Eligible maturities",
      "Stale points are excluded",
    ) +
    stat(
      "Coverage",
      a.t.length ? a.t[0] + "–" + a.t.at(-1) + "Y" : "—",
      "Remaining maturity",
      "Regular months divided by twelve",
    ) +
    stat("RMSE", f(m.rmse, 4), unit, "Root mean squared error") +
    stat(
      "5Y level",
      pct(m.grid?.[4]),
      names[model],
      "Five-year fitted annual rate",
    ) +
    "</div>";
  const gridTable = () =>
    table(
      ["Years", ...names],
      g.map((t, i) => [t, ...a.models.map((v) => pct(v.grid?.[i]))]),
    );
  const observations = () =>
    panel(
      "Observation register",
      p(src + " · vintage 2026-12-24 · " + c.kind + " · " + basis) +
        (a.rows.length
          ? table(
              [
                "Synthetic ID",
                "As of",
                "Maturity",
                "Years",
                "Coupon",
                "Input",
                "Quality",
              ],
              a.rows.map((r) => [
                r.id,
                r.date,
                r.maturity,
                ((+r.maturity.slice(0, 4) - +r.date.slice(0, 4)) * 12 +
                  +r.maturity.slice(5, 7) -
                  +r.date.slice(5, 7)) /
                  12,
                pct(r.coupon),
                f(r.value, 5) + " " + r.unit,
                r.flag,
              ]),
            )
          : p("No observations on this date.")),
    );
  const curve = () => {
    const sets = a.models.flatMap((v, i) =>
      v.error ? [] : [{ name: names[i], points: v.line }],
    );
    const raw = {
      name: c.kind,
      dots: true,
      points: eligible.map((r, i) => [a.t[i], r.value]),
    };
    if (!spot) sets.push(raw);
    return (
      plot(
        spot ? "Price-implied spot curves" : "Yield by maturity",
        "Annual rate (%) vs. remaining years",
        src,
        sets,
        m.error
          ? "Selected fit unavailable. Other supported methods labelled separately."
          : names[model] +
              " · 5Y " +
              pct(m.grid[4]) +
              " · 10Y " +
              pct(m.grid[6]) +
              ".",
      ) +
      (spot
        ? plot(
            "Observed synthetic prices",
            "Dirty NGN per 100 vs. remaining years",
            src,
            [raw],
            "Prices are inputs, not observed spot rates.",
          )
        : "")
    );
  };
  const metric = () =>
    panel(
      "Fit diagnostics",
      p(
        "Residual = model minus input · " +
          unit +
          ". 5Y test removes that maturity and refits. Interpolation’s in-sample error is mechanically near zero.",
      ) +
        table(
          [
            "Method",
            "Fit / starts",
            "RMSE",
            "MAE",
            "5Y test error",
            "Max start spread (bp)",
          ],
          a.models.map((v, i) =>
            v.error
              ? [names[i], v.error, "—", "—", "—", "—"]
              : [
                  names[i],
                  i ? "Converged " + v.starts.length + "/3" : "Exact knots",
                  f(v.rmse, 5),
                  f(v.mae, 5),
                  f(v.hold, 5),
                  i ? f(v.spread) : "—",
                ],
          ),
        ) +
        table(
          ["Method", "β₀", "β₁", "β₂", "τ₁", "β₃", "τ₂", "Start RMSE"],
          a.models
            .slice(1)
            .map((v, i) => [
              names[i + 1],
              ...Array.from({ length: 6 }, (_, k) => f(v.params?.[k])),
              v.starts?.map((x) => f(x, 4)).join(" / ") || "—",
            ]),
        ) +
        p(methods),
    );
  const residuals = () =>
    plot(
      "Residuals by maturity",
      unit + " vs. remaining years",
      src,
      a.models.flatMap((v, i) =>
        v.error
          ? []
          : [{ name: names[i], points: a.t.map((t, k) => [t, v.residual[k]]) }],
      ),
      "Zero indicates exact fit. Positive values indicate overestimation.",
      [],
      true,
    ) +
    panel(
      "Residuals · " + unit,
      table(
        ["Years", ...names],
        a.t.map((t, k) => [t, ...a.models.map((v) => f(v.residual?.[k], 5))]),
      ),
    );
  const overview = () =>
    stats +
    curve() +
    panel(
      "Reading the curve",
      p(basis) +
        p(definition) +
        p(scope) +
        '<a href="#curve">Inspect observations and residuals →</a>',
    );
  const select = (id, title, items, current) =>
    '<label class="inline">' +
    title +
    '<select id="' +
    id +
    '">' +
    items
      .map(
        (s, i) =>
          "<option " +
          (i === current ? "selected" : "") +
          ">" +
          s +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const comparison = () =>
    select("prior", "Reference date", dates, prior) +
    (ref.error ? notice("Reference unavailable: " + ref.error) : "") +
    (!m.error && !ref.error
      ? plot(
          "Historical overlay",
          "Rate (%) vs. remaining years",
          src,
          [
            { name: a.date, points: m.line },
            { name: b.date, points: ref.line },
          ],
          names[model] +
            " · selected minus reference. Only overlapping supported tenors are compared.",
        )
      : "") +
    panel(
      "Common maturities",
      table(
        ["Years", a.date, b.date, "Change bp"],
        g.map((t, i) => [
          t,
          pct(m.grid?.[i]),
          pct(ref.grid?.[i]),
          f(diff(m.grid?.[i], ref.grid?.[i])),
        ]),
      ) +
        p(definition) +
        table(
          ["Measure", a.date, b.date, "Change bp"],
          ["Level %", "Slope bp", "Curvature bp"].map((name, i) => {
            const x = shape(m.grid)[i],
              y = shape(ref.grid)[i];
            return [
              name,
              f(x),
              f(y),
              f(x == null || y == null ? null : (x - y) * (i ? 1 : 100)),
            ];
          }),
        ),
    );
  const coverage = () =>
    panel(
      "Input coverage",
      p(
        research +
          " ? Raw observations, before interpolation. Blank dates are never filled.",
      ) +
        table(
          ["Date", ...g.map((t) => t + "Y")],
          h.map((s) => [
            s.date,
            ...g.map((t) => {
              const row = s.rows.find((r) => {
                const months =
                  (Number(r.maturity.slice(0, 4)) -
                    Number(s.date.slice(0, 4))) *
                    12 +
                  Number(r.maturity.slice(5, 7)) -
                  Number(s.date.slice(5, 7));
                return months === 12 * t;
              });
              return row ? (row.flag === "stale" ? "Stale" : "Yes") : "?";
            }),
          ]),
        ),
    );
  const history = () => {
    const values = h
      .flatMap((s) => s.models[model].grid || [])
      .filter(Number.isFinite);
    const min = Math.min(...values),
      max = Math.max(...values);
    const points = h.map((s, i) => [i, s.models[model].grid?.[tenor] ?? null]);
    return (
      select(
        "tenor",
        "Common maturity",
        g.map((t) => t + " years"),
        tenor,
      ) +
      plot(
        g[tenor] + "Y rate history",
        "Nominal % · quarterly",
        research,
        [{ name: names[model], points }],
        points.filter((x) => x[1] != null).length +
          " supported dates. Breaks indicate missing estimates.",
        dates,
      ) +
      panel(
        "Term structure heatmap",
        p(
          research +
            " · light to dark: " +
            pct(min) +
            " to " +
            pct(max) +
            ". — unsupported. * Incomplete input coverage.",
        ) +
          table(
            ["Date", ...g.map((t) => t + "Y")],
            h.map((s) => [
              s.date + (s.t.length < 13 ? " *" : ""),
              ...g.map((_, k) => {
                const v = s.models[model].grid?.[k];
                if (v == null) return "—";
                const q = (v - min) / (max - min || 1);
                return (
                  '<td class="cell" style="background:hsl(153 48% ' +
                  (96 - q * 72) +
                  "%);color:" +
                  (q > 0.62 ? "white" : "#10271d") +
                  '">' +
                  f(v, 2) +
                  "%</td>"
                );
              }),
            ]),
          ),
      )
    );
  };
  const factors = () => {
    if (pc.error) return notice(pc.error);
    const share = pc.share.slice(0, 3).reduce((s, v) => s + v, 0);
    const labels = pc.load.map((_, i) => "PC" + (i + 1));
    const scores = dates.slice(1).map((d) => pc.scores[pc.dates.indexOf(d)]);
    return (
      panel(
        "Principal components",
        p(
          research +
            " · " +
            pc.dates.length +
            " adjacent complete quarterly changes, centred in bp without scaling. Missing intervals are excluded, never bridged. Signs are arbitrary; PC numbers do not imply level, slope or curvature.",
        ) +
          p(
            "First three explain " +
              pct(share * 100) +
              " of variance. Reconstruction RMSE " +
              f(pc.errorBP, 4) +
              " bp.",
          ),
      ) +
      plot(
        "Explained variance",
        "Share (%) by component",
        research,
        [
          {
            name: "Variance",
            points: pc.share.map((v, i) => [i + 1, v * 100]),
          },
        ],
        "PC1 explains " + pct(pc.share[0] * 100) + ".",
        [],
        true,
      ) +
      plot(
        "Factor loadings",
        "Loading vs. maturity (years)",
        research,
        labels.map((name, j) => ({
          name,
          points: g.map((t, i) => [t, pc.load[j][i]]),
        })),
        "Unit eigenvectors on the common grid.",
        [],
        true,
      ) +
      plot(
        "Factor scores",
        "Centred changes projected onto PCs (bp)",
        research,
        labels.map((name, j) => ({
          name,
          points: scores.map((v, i) => [i, v?.[j] ?? null]),
        })),
        "Dates mark the end of each change.",
        dates.slice(1),
        true,
      ) +
      panel(
        "PCA tables",
        table(
          ["Component", "Variance %"],
          pc.share.map((v, i) => [i + 1, pct(v * 100)]),
        ) +
          table(
            ["Years", "Mean Δ bp", ...labels],
            g.map((t, i) => [
              t,
              f(pc.mean[i]),
              ...pc.load.map((v) => f(v[i], 5)),
            ]),
          ) +
          table(
            ["Quarter end", ...labels],
            scores.map((v, i) => [
              dates[i + 1],
              ...labels.map((_, j) => f(v?.[j])),
            ]),
          ),
      )
    );
  };
  const report = () =>
    '<div class="actions"><button id="csv">Metrics CSV ↓</button><button id="json">Research JSON ↓</button><button id="print">Print / Save PDF</button></div>' +
    panel(
      "Research snapshot · v" + c.version,
      p("How robust are fitted curves to sparse maturity coverage? " + scope) +
        p("Archive SHA-256: " + db.dataHash) +
        p("Configuration SHA-256: " + db.configHash),
    ) +
    stats +
    curve() +
    metric() +
    observations() +
    residuals() +
    comparison() +
    factors();
  $("article").innerHTML =
    '<div class="meta">' +
    meta +
    "</div>" +
    warnings +
    {
      overview,
      curve: () =>
        curve() +
        panel("Common grid (%)", gridTable()) +
        metric() +
        residuals() +
        observations(),
      compare: comparison,
      history: () => history() + coverage(),
      factors,
      report,
    }[tab]();
  if ($("#prior"))
    $("#prior").onchange = (e) => {
      prior = e.target.selectedIndex;
      draw();
      $("#prior").focus();
    };
  if ($("#tenor"))
    $("#tenor").onchange = (e) => {
      tenor = e.target.selectedIndex;
      draw();
      $("#tenor").focus();
    };
  if (tab === "report") {
    function download(content, ext, type) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([content], { type }));
      link.download =
        "curve-" +
        db.configHash.slice(0, 8) +
        "-" +
        a.date +
        "-" +
        model +
        "." +
        ext;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
    $("#print").onclick = () => window.print();
    $("#json").onclick = () =>
      download(
        JSON.stringify(
          {
            meta,
            scope,
            basis,
            definition,
            methods,
            selected: names[model],
            reference: b,
            asOf: a,
            pca: pc,
            config: c,
            dataHash: db.dataHash,
            configHash: db.configHash,
          },
          null,
          2,
        ),
        "json",
        "application/json",
      );
    $("#csv").onclick = () => {
      const rows = [
        [meta],
        [basis],
        ...Array.from(
          document.querySelectorAll("article h2,article p,article tr"),
          (el) =>
            el.tagName === "TR"
              ? Array.from(el.cells, (c) => c.textContent)
              : [el.textContent],
        ),
      ];
      download(
        rows
          .map((row) =>
            row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(","),
          )
          .join("\r\n"),
        "csv",
        "text/csv;charset=utf-8",
      );
    };
  }
}
function clear(msg) {
  db = null;
  $("#status").textContent = msg;
  $("article").innerHTML = "";
}
async function load(e) {
  e?.preventDefault();
  const id = ++token;
  clear("Loading dated research…");
  const val = (q) => $(q).selectedIndex;
  index = val("#date");
  model = val("#model");
  try {
    const response = await fetch(
      "archive" + val("#archive") + val("#kind") + ".json",
    );
    if (!response.ok) throw Error();
    const result = await response.json();
    if (token !== id) return;
    if (
      result.history[index].date !== dates[index] ||
      result.config.kind !==
        ["Coupon YTM", "Auction rate", "Dirty price"][val("#kind")] ||
      result.config.gaps !== !!val("#archive")
    )
      throw Error();
    db = result;
    $("#status").textContent = "";
    draw();
  } catch {
    if (token === id)
      clear(
        "Missing or inconsistent archive. No results shown. Reload to retry.",
      );
  }
}
$("form").onchange = () => {
  token++;
  clear("Selection changed. Choose Explore to refresh the results.");
};
$("form").onsubmit = load;
window.onhashchange = draw;
matchMedia("(max-width:700px)").onchange = draw;
load();
