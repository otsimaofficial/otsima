import { chart } from "./chart.js";
const $ = (q) => document.querySelector(q);
const tabs = {
  overview: "Overview",
  terms: "Instruments",
  flows: "Cash flows",
  risk: "Risk",
  scenarios: "Scenarios",
  report: "Report",
};
$("nav").innerHTML = Object.entries(tabs)
  .map(([id, label]) => '<a href="#' + id + '">' + label + "</a>")
  .join("");
const num = (v) => v.toFixed(6);
const pct = (v) => (100 * v).toFixed(2) + "%";
const p = (text) => "<p>" + text + "</p>";
const panel = (title, body) =>
  "<section><h2>" + title + "</h2>" + body + "</section>";
const table = (heads, rows) =>
  '<div class="scroll" role="region" aria-label="' +
  heads[0] +
  ' table" tabindex="0"><table><thead><tr>' +
  heads.map((t) => "<th>" + t + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (r) =>
        "<tr" +
        (r[0] === 0 ? " data-base" : "") +
        ">" +
        r.map((t) => "<td>" + t + "</td>").join("") +
        "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const stat = (name, val, detail, hint) =>
  '<div class="stat">' +
  p(
    '<span class="tip" tabindex="0" aria-label="' +
      name +
      ": " +
      hint +
      '" data-tip="' +
      hint +
      '">' +
      name +
      "</span>",
  ) +
  "<strong>" +
  val +
  "</strong>" +
  p(detail) +
  "</div>";
const source = "https://github.com/otsimaofficial/bond-risk-toolkit";
const terms = (t) =>
  t.instrument_id + " · " + pct(t.coupon) + " · " + t.maturity.slice(0, 4);
const scope =
  "Fictional FGN-style instruments, not issue-specific terms or historical quotes. Single nominal YTM, not a term structure. No tax, costs, liquidity, credit losses, options, amortisation or stubs.";
const conventions =
  "Regular six-month periods · Actual/Actual ICMA · no holiday calendar or date roll. Payments on settlement excluded; buyer receives subsequent coupons and par at maturity. Zero-coupon dates are discount anchors only.";
let runs, version, r;
function download(content, ext, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = r.id + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function draw() {
  const tab = Object.hasOwn(tabs, location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
  for (const a of document.querySelectorAll("nav a"))
    if (a.hash === "#" + tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  if (!r) return;
  const t = r.terms,
    q = r.scenarios,
    last = q.at(-1),
    zero = q[10],
    end = r.flows.at(-1);
  const meta =
    terms(t) +
    " · Settlement " +
    r.settlement +
    " · " +
    pct(r.y) +
    " nominal YTM, compounded twice yearly · ±" +
    r.span +
    " bp · NGN per 100 face";
  const stats =
    '<div class="stats">' +
    stat(
      "Clean price",
      r.clean.toFixed(4),
      "Excludes accrual",
      "Full value less earned interest",
    ) +
    stat(
      "Accrued interest",
      r.accrued.toFixed(4),
      "Since period start",
      "Coupon × elapsed fraction",
    ) +
    stat(
      "Dirty price",
      r.dirty.toFixed(4),
      "Full present value",
      "Sum of discounted payments",
    ) +
    stat(
      "DV01",
      num(r.dv01),
      "NGN per 1 bp",
      "Positive first-order sensitivity",
    ) +
    "</div>";
  const riskStats =
    '<div class="stats">' +
    stat("Macaulay", r.mac.toFixed(4), "Years", "PV-weighted payment time") +
    stat(
      "Modified",
      r.modified.toFixed(4),
      "Years",
      "Relative first derivative magnitude",
    ) +
    stat(
      "Convexity",
      r.convexity.toFixed(4),
      "Years²",
      "Relative second derivative",
    ) +
    stat(
      "Exact +1 bp",
      num(r.signed),
      "Signed NGN change",
      "Repriced minus base dirty price",
    ) +
    "</div>";
  const finding =
    "At +" +
    last.bp +
    " bp, full repricing changes value by " +
    num(last.change) +
    " NGN (" +
    last.percent.toFixed(3) +
    "%). Duration alone misses by " +
    num(Math.abs(last.error1)) +
    " NGN; with convexity the absolute error is " +
    num(Math.abs(last.error2)) +
    " NGN.";
  const curve = () =>
    chart(
      "Price–yield curve",
      "Dirty price (NGN per 100) vs. shift from " + pct(r.y) + " YTM (bp)",
      q.map((s) => ({
        ...s,
        first: r.dirty + s.duration,
        second: r.dirty + s.quadratic,
      })),
      [
        ["dirty", "Full repricing"],
        ["first", "Duration"],
        ["second", "Duration + convexity"],
      ],
      "Dashed vertical line: 0 bp, base price " +
        num(zero.dirty) +
        ". " +
        finding,
    );
  const overview = () =>
    stats +
    curve() +
    riskStats +
    panel(
      "Research checks",
      p(
        "Principal reconciles to 100 NGN. Clean + accrued = dirty. Yield inversion and central-difference checks passed.",
      ) +
        p(scope) +
        '<a href="#scenarios">Explore approximation errors →</a>',
    );
  const catalog = () =>
    panel(
      "Instrument catalogue",
      p(
        t.source_id +
          " · vintage " +
          t.vintage +
          " · all examples supported. The same hypothetical yield is used across instruments on each date to isolate contractual differences.",
      ) +
        table(
          [
            "Identifier",
            "Issue",
            "Maturity",
            "Annual coupon",
            "Frequency",
            "Face / redemption",
            "Status",
          ],
          runs.map((set) => {
            const b = set[0][0].terms;
            return [
              b.instrument_id,
              b.issue,
              b.maturity,
              pct(b.coupon),
              b.coupon ? "Semiannual" : "Zero",
              b.currency + " 100 / 100",
              "Supported",
            ];
          }),
        ) +
        p(conventions) +
        p(scope),
    );
  const recon = () =>
    panel(
      "Price reconciliation",
      table(
        ["Component", "NGN per 100"],
        [
          ["Clean quote", num(r.clean)],
          ["Accrued interest", num(r.accrued)],
          ["Dirty price", num(r.dirty)],
          ["Total PV", num(r.flows.reduce((v, a) => v + a.pv, 0))],
        ],
      ) +
        p(
          "YTM from clean price: " +
            pct(r.root.ytm) +
            " · " +
            r.root.status +
            " in " +
            r.root.iterations +
            " bisections. Signed price residual " +
            r.root.residual.toExponential(3) +
            " NGN, tolerance 1 × 10⁻¹⁰. Root bracket −100% to 500%.",
        ),
    );
  const flows = () =>
    recon() +
    chart(
      "Contractual payments",
      "NGN per 100 nominal · payment dates",
      r.flows,
      [["amount", "Interest + principal"]],
      r.flows.length +
        " remaining payments. Final payment " +
        num(end.amount) +
        " NGN on " +
        end.date +
        ".",
      true,
    ) +
    panel(
      "Remaining cash flows",
      table(
        ["Date", "Years", "Interest", "Principal", "Total", "PV"],
        r.flows.map((f) => [
          f.date,
          ...[f.years, f.interest, f.principal, f.amount, f.pv].map(num),
        ]),
      ) +
        p(
          "Years are fractional coupon periods divided by two. PV = payment × (1 + y/2)⁻²ᵗ. Accrued = semiannual coupon × actual elapsed days / actual period days.",
        ),
    );
  const risk = () =>
    riskStats +
    panel(
      "Interest-rate sensitivity",
      p(
        "Macaulay duration is the PV-weighted mean payment time t. Modified duration D divides it by (1 + y/2). Convexity C is the PV-weighted average of t(t + 0.5) / (1 + y/2)². Yield y is annual and decimal.",
      ) +
        p(
          "DV01 is the positive magnitude D × dirty price × 0.0001. The signed +1 bp result uses full repricing, so curvature makes it slightly different.",
        ) +
        table(
          ["Measure", "Analytical", "Central ±1 bp", "Absolute difference"],
          [
            ["DV01 · NGN", r.dv01, r.central],
            ["Convexity · years²", r.convexity, r.numeric_convexity],
          ].map(([name, a, b]) => [
            name,
            num(a),
            num(b),
            Math.abs(a - b).toExponential(3),
          ]),
        ) +
        p(
          "Passed central-difference validation · relative tolerance 0.002%, convexity absolute floor 0.000001.",
        ),
    );
  const scenarios = () =>
    curve() +
    chart(
      "Approximation error",
      "Signed error (NGN per 100) vs. hypothetical shift (bp)",
      q,
      [
        ["error1", "Duration"],
        ["error2", "Duration + convexity"],
      ],
      "Approximation minus exact change. Both errors vanish at 0 bp. Higher-order terms matter more as yield moves away from the starting point.",
    ) +
    panel(
      "Parallel yield shifts",
      p(
        "1 bp = 0.01 percentage point = 0.0001 decimal. For shock h, duration change = −P × D × h; second order adds ½ × P × C × h². All changes use dirty price P and fixed cash flows.",
      ) +
        table(
          [
            "Shift bp",
            "YTM",
            "Dirty NGN",
            "Exact Δ",
            "Δ %",
            "D Δ",
            "D+C Δ",
            "D error",
            "D+C error",
          ],
          q.map((a) => [
            a.bp,
            pct(a.yield_decimal),
            ...[
              a.dirty,
              a.change,
              a.percent,
              a.duration,
              a.quadratic,
              a.error1,
              a.error2,
            ].map(num),
          ]),
        ),
    );
  const report = () =>
    '<div class="actions"><button id="csv">Download CSV ↓</button><button id="json">Full snapshot ↓</button><button id="print">Print / Save PDF</button></div>' +
    panel(
      "Valuation report · " + r.id,
      p(
        "Otsima Bond Risk v" +
          version +
          " · " +
          t.source_id +
          " · vintage " +
          t.vintage +
          " · " +
          t.structure +
          " · " +
          t.issue +
          " to " +
          t.maturity +
          ".",
      ) +
        p(finding) +
        p(scope) +
        '<a href="' +
        source +
        '">Source, methods &amp; tests ↗</a>',
    ) +
    flows() +
    risk() +
    scenarios();
  $("article").innerHTML =
    '<div class="meta">' +
    meta +
    "<br>" +
    conventions +
    "</div>" +
    { overview, terms: catalog, flows, risk, scenarios, report }[tab]();
  if (tab === "report") {
    $("#print").onclick = () => window.print();
    $("#json").onclick = () =>
      download(
        JSON.stringify(
          { version, meta, conventions, scope, valuation: r },
          null,
          2,
        ),
        "json",
        "application/json",
      );
    $("#csv").onclick = () => {
      const rows = [
        [r.id, meta],
        [conventions],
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
function clear(message) {
  r = null;
  $("article").innerHTML = "";
  $("#status").textContent = message;
}
function execute(e) {
  e?.preventDefault();
  try {
    const item =
      runs[$("#bond").selectedIndex][$("#date").selectedIndex][
        $("#shock").selectedIndex
      ];
    if (
      item.root.status !== "Converged" ||
      Math.abs(item.root.residual) > 1e-10 ||
      item.scenarios.length !== 21 ||
      item.scenarios[10].bp !== 0 ||
      !item.flows.length ||
      Math.abs(item.clean + item.accrued - item.dirty) > 1e-9 ||
      item.flows.reduce((s, f) => s + f.principal, 0) !== 100
    )
      throw Error();
    r = item;
    $("#status").textContent = "";
    draw();
  } catch {
    clear("Invalid or unsupported valuation snapshot. Results withheld.");
  }
}
try {
  const res = await fetch("runs.json");
  if (!res.ok) throw Error();
  const db = await res.json();
  runs = db.runs;
  version = db.version;
  runs.forEach((s) => $("#bond").add(new Option(terms(s[0][0].terms))));
  runs[0].forEach((s) => $("#date").add(new Option(s[0].settlement)));
  runs[0][0].forEach((s) => $("#shock").add(new Option("±" + s.span + " bp")));
  $("#date").selectedIndex = 1;
  $("#shock").selectedIndex = 1;
  $("form button").disabled = false;
  $("form").onchange = () =>
    clear("Inputs changed. Run the experiment to refresh results.");
  $("form").onsubmit = execute;
  window.onhashchange = draw;
  matchMedia("(max-width:700px)").onchange = draw;
  execute();
} catch {
  clear("Valuation registry unavailable. Reload to retry. No results shown.");
}
