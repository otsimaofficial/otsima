import { run } from "./engine.js";
import { chart, histogram } from "./charts.js";
import { fmt, pct, verdict, csv } from "./report.js";
const $ = (s) => document.querySelector(s);
const tabs = {
  overview: "Overview",
  data: "Data explorer",
  risk: "VaR & ES",
  volatility: "Volatility",
  validation: "Validation",
  report: "Report",
};
$("nav").innerHTML = Object.entries(tabs)
  .map(([id, label]) => '<a href="#' + id + '">' + label + "</a>")
  .join("");
const table = (heads, rows) =>
  '<div class="scroll" tabindex="0"><table><thead><tr>' +
  heads.map((s) => "<th>" + s + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map((r) => "<tr>" + r.map((v) => "<td>" + v + "</td>").join("") + "</tr>")
    .join("") +
  "</tbody></table></div>";
const panel = (title, body) =>
  "<section><h2>" + title + "</h2>" + body + "</section>";
const tip = (name, text) =>
  '<span tabindex="0" class="tip" aria-label="' +
  name +
  ": " +
  text +
  '" data-tip="' +
  text +
  '">' +
  name +
  "</span>";
const stat = (title, value, sub) =>
  '<div class="stat"><p>' +
  title +
  "</p><strong>" +
  value +
  "</strong><p>" +
  sub +
  "</p></div>";
const datasetNames = ["Synthetic index", "60/40 synthetic basket"];
let a,
  j,
  dirty = false;
function draw() {
  const tab = Object.hasOwn(tabs, location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + tab) {
      link.setAttribute("aria-current", "page");
      link.scrollLeft = 0;
    } else link.removeAttribute("aria-current");
  }
  if (!a || dirty) return;
  const {
    config: { id, c, year, hash },
    rows,
    split,
    series,
    flags,
    risk,
    vol,
  } = a;
  const m = risk[j],
    n = m.n,
    dates = rows.map((r) => r.date),
    hold = rows.slice(split).map((r) => r.loss),
    sample = rows.slice(-251, -1).map((r) => r.loss);
  const good = vol.filter((v) => !v.error),
    best = good.slice().sort((x, y) => x.qlike - y.qlike)[0];
  const meta =
    datasetNames[+(id === "basket")] +
    " · " +
    dates[split] +
    " to " +
    dates.at(-1) +
    " · " +
    n +
    " holdout days · " +
    c * 100 +
    "% confidence · 1-day loss % · " +
    m.name;
  const summary =
    '<div class="stats">' +
    stat(
      tip("Value at Risk", "Loss quantile at the selected confidence."),
      pct(m.var),
      "Final estimate",
    ) +
    stat(
      tip("Expected Shortfall", "Mean loss in the adverse tail."),
      pct(m.es),
      "Tail average",
    ) +
    stat("Exceptions", m.k + " / " + n, fmt(n * (1 - c)) + " expected") +
    stat("Observed coverage", pct(100 * (1 - m.k / n)), c * 100 + "% target") +
    "</div>";
  const validation = () =>
    chart(
      "Loss vs. VaR",
      "Daily loss (%) · dots mark exceptions",
      dates.slice(split),
      [
        { name: "Loss", values: hold },
        { name: m.name + " VaR", values: m.path.map((p) => p.var) },
      ],
      "%",
      "Loss exceeded the prior estimate on " +
        m.k +
        " days. Negative losses are gains.",
      "hits",
    );
  const comparison = () =>
    panel(
      "Tail risk comparison",
      "<p>For " +
        dates.at(-1) +
        " · " +
        dates.at(-251) +
        " through " +
        dates.at(-2) +
        " · 250 preceding observations</p>" +
        table(
          ["Method", "VaR", "ES", "Tail mass"],
          risk.map((r, i) => [
            r.name,
            pct(r.var),
            pct(r.es),
            i === 1
              ? "Continuous"
              : +((i === 2 ? 5000 : 250) * (1 - c)).toFixed(2) +
                " observations",
          ]),
        ) +
        "<p>Loss = −100 × arithmetic return. Historical and simulated VaR use nearest rank; ES averages the worst tail mass with fractional boundary weight. Gaussian uses the sample mean and population SD. Monte Carlo draws 5,000 fitted normal losses per date (seed 714 + zero-based return index; final seed " +
        (714 + rows.length - 1) +
        "). Sampling noise separates it from the analytic estimate; both can miss heavy tails.</p>",
    );
  const diagnostics = () =>
    panel(
      "Coverage diagnostics",
      table(
        ["Test", "Result at 5%"],
        [
          "Kupiec · frequency",
          "Christoffersen · independence",
          "Christoffersen · joint coverage",
        ].map((s, i) => [s, verdict(m.tests[i])]),
      ) +
        "<p>Transition counts (00 / 01 / 10 / 11): " +
        m.counts.join(" / ") +
        ". 1 denotes an exception. Likelihood ratios use asymptotic χ² (1, 1, 2 df). Fewer than five expected hits, boundary counts or small transition margins can make tests inconclusive. Sparse cells weaken inference even when calculated.</p><p>Non-rejection does not establish accuracy. VaR tests do not validate ES.</p>",
    );
  const volatility = () =>
    (good.length
      ? chart(
          "Conditional volatility",
          "Daily standard deviation · shading marks holdout",
          dates,
          good.map((v) => ({ name: v.name, values: v.sigma })),
          "%",
          "Lowest holdout QLIKE: " +
            best.name +
            " (" +
            fmt(best.qlike) +
            "). Lower is better.",
          "split",
          split,
        )
      : "<p>No models available.</p>") +
    panel(
      "Model diagnostics",
      table(
        [
          "Specification",
          "Fit",
          "QLIKE",
          "Squared residual AC₁",
          "ω / α / β / γ",
        ],
        vol.map((v) =>
          v.error
            ? [v.name, v.error, "—", "—", "—"]
            : [
                v.name,
                v.iter ? "Converged · " + v.iter + " iterations" : "Baseline",
                fmt(v.qlike),
                fmt(v.ac),
                v.params.map(fmt).join(" / ") || "30 days",
              ],
        ),
      ) +
        "<p>Zero-mean daily returns scaled by training RMS. Rolling RMS uses 30 prior days. Gaussian quasi-likelihood fits use training only, then update variance with past returns, without refitting. AC₁ measures lag-one correlation of squared standardized training residuals after 30 days.</p><p>GARCH: h′ = ω + αr² + βh. GJR adds γr² for negative returns. EGARCH: log h′ = ω + β log h + α(|z| − √(2/π)) + γz, z = r/√h. QLIKE averages log h + r²/h in percentage-point units. Squared returns are noisy variance proxies. Convergence does not guarantee a global optimum.</p>",
    );
  const provenance = () =>
    panel(
      "Data quality & provenance",
      "<p>" +
        series.length +
        " validated levels · " +
        rows.length +
        " daily returns · " +
        series[0].date +
        " to " +
        dates.at(-1) +
        "</p>" +
        table(
          [
            "Missing weekdays",
            "Duplicates",
            "Invalid / non-positive",
            "Unchanged",
          ],
          [Object.values(flags)],
        ) +
        "<p>Sorted ISO weekdays, no holiday exclusions. Keep first duplicate; reject gaps and invalid levels, flag unchanged levels. No filling, corporate actions or revisions. Initial level excluded from returns. Training: " +
        dates[0] +
        " to " +
        dates[split - 1] +
        " (" +
        split +
        " returns).</p><p>Otsima fixture v1 · seed 4321 · " +
        (id === "basket"
          ? "Daily fixed 60% synthetic index / 40% correlated synthetic series."
          : "Synthetic asymmetric variance process.") +
        " Index points, no currency. Full snapshot SHA-256: " +
        hash +
        '</p><a download href="' +
        id +
        '.json">Raw snapshot ↓</a> · <a href="https://github.com/otsimaofficial/market-risk-lab/blob/main/fixtures.js">Generator ↗</a>',
    );
  const catalog = () =>
    panel(
      "Dataset catalogue",
      table(
        ["Series", "Source / type", "Units", "Coverage", "Rights"],
        [
          ...datasetNames.map((s) => [
            s,
            "Otsima · synthetic",
            "Points",
            "2018–2025",
            "MIT",
          ]),
          [
            "NGX All-Share",
            "NGX · index",
            "Points",
            "Unverified",
            "Not enabled",
          ],
          ["USD/NGN", "CBN · FX", "NGN per USD", "Unverified", "Not enabled"],
          [
            "Global benchmark",
            "Provider pending · index",
            "Points",
            "Unverified",
            "Not enabled",
          ],
        ],
      ) +
        "<p>Real series are unavailable until coverage and redistribution rights are confirmed. No substitutes are used.</p>",
    );
  const warn =
    "<p>Research preview · Synthetic data only. Neither VaR nor ES is a maximum loss. Tail estimates are sensitive to small samples and distribution assumptions.</p>";
  const views = {
    overview: () =>
      summary +
      validation() +
      panel(
        "Experiment notes",
        "<p>" +
          series.length +
          " levels checked from " +
          series[0].date +
          " · " +
          Object.values(flags).reduce((s, x) => s + x, 0) +
          " quality flags · 3 loss methods · " +
          good.length +
          " of 4 volatility models available.</p>" +
          warn +
          '<a href="#report">View research report →</a>',
      ),
    data: () =>
      catalog() +
      provenance() +
      chart(
        "Index level",
        "Points · shaded holdout",
        series.map((v) => v.date),
        [{ name: "Level", values: series.map((v) => v.value) }],
        "",
        "Started at " +
          fmt(series[0].value) +
          " and ended at " +
          fmt(series.at(-1).value) +
          " points.",
        "split",
        split + 1,
      ) +
      chart(
        "Daily returns",
        "Arithmetic % · shaded holdout",
        dates,
        [{ name: "Return", values: rows.map((v) => -v.loss) }],
        "%",
        "Lowest daily return: " +
          pct(-Math.max(...rows.map((v) => v.loss))) +
          ".",
        "split",
        split,
      ),
    risk: () => summary + histogram(sample, m.var) + comparison() + warn,
    volatility,
    validation: () => summary + validation() + diagnostics(),
    report: () =>
      '<div class="actions"><button id="csv">Download CSV ↓</button><button id="print">Print / Save PDF</button></div><h2>How well did the models describe tail risk?</h2><p>' +
      a.runId +
      " · " +
      a.time +
      "</p>" +
      summary +
      warn +
      validation() +
      diagnostics() +
      comparison() +
      histogram(sample, m.var) +
      volatility() +
      provenance() +
      panel(
        "References",
        '<a href="https://doi.org/10.2307/2527341">Christoffersen (1998)</a> · <a href="https://arch.readthedocs.io/en/latest/univariate/volatility.html">ARCH specifications</a> · <a href="https://www.bis.org/basel_framework/chapter/MAR/33.htm">BIS market risk terminology</a>',
      ),
  };
  $("article").innerHTML = "<p>" + meta + "</p>" + views[tab]();
  if (tab === "report") {
    $("#print").onclick = () => window.print();
    $("#csv").onclick = () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([csv(a, j)], { type: "text/csv" }),
      );
      link.download = a.runId + "-" + m.name + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
  }
}
async function execute(e) {
  e?.preventDefault();
  const id = $("#dataset").value,
    year = +$("#year").value,
    c = +$("#confidence").value;
  j = $("#method").selectedIndex;
  dirty = false;
  a = null;
  $("article").innerHTML = "";
  $("#status").textContent = "Checking snapshot and fitting models…";
  const controls = [...document.querySelectorAll("form select,form button")];
  controls.forEach((el) => (el.disabled = true));
  try {
    const [raw, hashes] = await Promise.all([
      fetch(id + ".json").then((r) => r.text()),
      fetch("hashes.json").then((r) => r.json()),
    ]);
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== hashes[id]) throw Error("Snapshot fingerprint mismatch.");
    a = run(JSON.parse(raw), { id, year, c, hash });
    $("#status").textContent = "";
    draw();
  } catch (err) {
    a = null;
    $("#status").textContent =
      "Experiment unavailable: " +
      err.message +
      " Check the fixture and retry.";
  } finally {
    controls.forEach((el) => (el.disabled = false));
  }
}
$("form").onchange = () => {
  dirty = true;
  $("article").innerHTML = "";
  $("#status").textContent =
    "Settings changed. Run the experiment to refresh results.";
};
$("form").onsubmit = execute;
window.onhashchange = draw;
matchMedia("(max-width:699px)").onchange = draw;
execute();
