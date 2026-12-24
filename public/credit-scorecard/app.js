import { names, num, pct, plot, waterfall } from "./plots.js";
const $ = (q) => document.querySelector(q);
const tabs = {
  overview: "Overview",
  data: "Data",
  scorecard: "Scorecard",
  compare: "Compare",
  explain: "Explain",
  report: "Validation",
};
$("nav").innerHTML = Object.entries(tabs)
  .map(([id, title]) => '<a href="#' + id + '">' + title + "</a>")
  .join("");
const panel = (title, body, cls = "") =>
  '<section class="' + cls + '"><h2>' + title + "</h2>" + body + "</section>";
const p = (t) => "<p>" + t + "</p>";
const pair = (a, b) => '<div class="pair">' + a + b + "</div>";
const table = (head, rows) =>
  '<div class="scroll" tabindex="0" role="region" aria-label="' +
  head[0] +
  ' table"><table><thead><tr>' +
  head.map((t) => "<th>" + t + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (row) => "<tr>" + row.map((t) => "<td>" + t + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const tip = (text, hint) =>
  '<span class="tip" tabindex="0" data-tip="' +
  hint +
  '" aria-label="' +
  text +
  ": " +
  hint +
  '">' +
  text +
  "</span>";
const stat = (t, v, d) =>
  '<div class="stat">' + p(t) + "<strong>" + v + "</strong>" + p(d) + "</div>";
const bar = (v) =>
  '<div class="track"><i style="width:' + v * 100 + '%"></i></div>';
const bands = [
  "<520",
  "520–549",
  "550–579",
  "580–609",
  "610–639",
  "640–669",
  "670+",
];
const bins = [
  "<2.5%",
  "2.5–5%",
  "5–10%",
  "10–20%",
  "20–40%",
  "40–60%",
  "60–100%",
];
const splits = ["Training", "Validation", "Holdout"];
const measures = [
  "ROC-AUC ↑",
  "PR-AUC (AP) ↑",
  "KS ↑",
  "Brier ↓",
  "Log loss ↓",
];
const definition =
  "Event: first 90+ days past due within 365 days after observation. All histories are fictional. No real lending decisions or IFRS 9 estimates.";
const limitations =
  "Single synthetic generator and one observation date per split. These results do not establish performance in Nigeria or any real population. No causal, fairness or regulatory conclusions.";
const assumptions =
  "WoE = ln(non-event share / event share), adding 0.5 per class per bin. Training quintiles except late months (0, 1, 2+); missing change has its own bin. Minimum support 3%; smaller bins stop fitting. IV sums share differences times WoE.";
const protocol =
  "L2 logistic regression on frozen WoE and binary logistic XGBoost on the same raw features with native missing handling. No class reweighting or post-hoc calibration. Choose 30, 65 or 100 rounds by validation log loss only. Holdout is not used for tuning.";
const inference =
  "95% ROC-AUC intervals: 200 seeded row bootstrap samples. Event-rate intervals: Wilson 95%. Curves sampled for display; metrics use all rows. PR-AUC uses average precision. Intervals do not cover model selection uncertainty.";
const driftNote =
  "PSI compares cohort proportions to training in frozen feature or PD bins, with 0.5 added per bin. Larger values indicate more change, not necessarily worse performance.";
const support =
  "† Fewer than 30 histories or five events: interpret cautiously. Empty groups have no estimate. Intervals describe observed rates, not model PD.";
const rowsFor = (rows, labels) =>
  rows.map(([n, k, pred, obs, l, h], i) => [
    labels[i] + (n < 30 || k < 5 ? " †" : ""),
    n,
    k,
    pct(pred),
    pct(obs),
    n ? pct(l) + " – " + pct(h) : "—",
  ]);
const rateTable = (rows, labels, title) =>
  table(
    [title, "N", "Events", "Mean PD", "Observed", "95% interval"],
    rowsFor(rows, labels),
  );
const selected = (q) => $(q).selectedIndex;
let data, index;
function draw() {
  if (!data) return;
  const tab = Object.hasOwn(tabs, location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
  for (const a of document.querySelectorAll("nav a"))
    if (a.hash === "#" + tab) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  const d = data,
    s = d.splits[index],
    models = s.models,
    [lr, tree] = models,
    rate = s.events / s.n;
  const meta = [
    d.shift ? "Shifted population" : "Baseline histories",
    "v" + d.version,
    splits[index],
    s.date + " → " + s.end,
    s.n + " histories",
    s.events + " events",
    "365-day PD",
  ].join(" · ");
  const caution = [
    "In-sample fit, not independent validation.",
    "Used for round selection; not an independent test.",
    "Untouched out-of-time cohort.",
  ][index];
  const stats =
    '<div class="stats">' +
    stat("Histories", s.n.toLocaleString("en-US"), splits[index] + " cohort") +
    stat("Observed defaults", pct(rate), s.events + " events") +
    models
      .map((m, i) =>
        stat(names[i] + " PD", pct(m.mean), "Mean predicted probability"),
      )
      .join("") +
    "</div>";
  const chart = (t) => plot(models, t, rate);
  const metrics = () =>
    panel(
      "Model comparison",
      table(
        ["Metric", ...names],
        measures
          .map((t, i) => [
            tip(
              t,
              [
                "Ranking of events over non-events",
                "Precision weighted by recall gains",
                "Maximum absolute separation of class distributions",
                "Mean squared probability error",
                "Negative log likelihood per record",
              ][i],
            ),
            ...models.map((m) => num(m.values[i])),
          ])
          .concat([
            ["AUC · 95% CI", ...models.map((m) => m.ci.map(num).join(" – "))],
          ]),
      ) +
        p(
          "↑ Higher is better · ↓ Lower is better. Estimated probabilities are not observed outcomes.",
        ),
    );
  const overview = () =>
    stats +
    pair(metrics(), chart("cal")) +
    panel(
      "Reading this experiment",
      p(caution + " " + definition) +
        p(
          "XGBoost minus logistic ROC-AUC: " +
            num(tree.values[0] - lr.values[0]) +
            ". A higher ranking metric alone does not imply better probability calibration. " +
            limitations,
        ) +
        '<a href="#report">Validation &amp; research report →</a>',
      "note",
    );
  const dataView = () =>
    panel(
      "Cohort timeline",
      p(
        "Otsima synthetic histories · vintage 2026-12-24 · seed 2412. " +
          definition,
      ) +
        table(
          ["Split", "Observation", "Follow-up end", "N", "Events", "Rate"],
          d.splits.map((r, i) => [
            splits[i],
            r.date,
            r.end,
            r.n,
            r.events,
            pct(r.events / r.n),
          ]),
        ) +
        p(
          "7,600 unique fictional IDs. No duplicate entities, incomplete windows, range violations or exclusions. No real benchmark imported. Shifted histories change utilisation, late months and event odds only in 2024.",
        ),
    ) +
    panel(
      "Feature dictionary",
      table(
        ["At observation", "Definition", "Missing"],
        d.features.map((f, i) => [
          f,
          [
            "Used share of fictional limit",
            "Months with late payment",
            "Months since account opening",
            "Change over preceding month",
          ][i],
          s.missing[i],
        ]),
      ) +
        p(
          "Structural ranges: 0–100%, 0–12, 12–144 months and −90% to 90%. No winsorisation after generation. IDs, dates, audit groups and future outcomes are excluded.",
        ),
    ) +
    "<h2>Feature distributions</h2>" +
    d.features
      .map((f, i) =>
        panel(
          f,
          table(
            ["Training bin", "Count", "Share", "Distribution"],
            s.counts[i].map((n, k) => [
              d.bins[i].labels[k],
              n,
              pct(n / s.n),
              bar(n / s.n),
            ]),
          ),
        ),
      )
      .join("");
  const scorecard = () =>
    panel(
      "Illustrative points",
      p(
        "Higher points mean lower model PD. Score = 600 − 20 × log₂(20 × PD / (1 − PD)). At 20:1 non-event odds the score is 600; doubling those odds adds 20 points. No decision cutoffs.",
      ) +
        p(
          "Intercept " +
            num(d.intercept) +
            " · starting points " +
            num(d.base - d.factor * d.intercept) +
            " · add the component for each bin. Bands use continuous lower-inclusive limits.",
        ) +
        table(
          [
            "Score",
            "Share",
            "Distribution",
            "N",
            "Events",
            "Mean PD",
            "Observed",
            "95% interval",
          ],
          rowsFor(lr.bands, bands).map(([label, n, ...r]) => [
            label,
            pct(n / s.n),
            bar(n / s.n),
            n,
            ...r,
          ]),
        ) +
        p(support),
    ) +
    panel(
      "Training transformations",
      p(assumptions) +
        p(
          "4,000 training histories only. Display edges rounded; full precision in the experiment file. No categorical inputs.",
        ),
    ) +
    d.bins
      .map((b, i) =>
        panel(
          d.features[i],
          p(
            "Coefficient " +
              num(d.coef[i]) +
              " · IV " +
              num(b.iv.reduce((a, v) => a + v, 0)),
          ) +
            table(
              ["Bin", "N", "Events", "Rate", "WoE", "IV", "Points"],
              b.labels.map((t, k) => [
                t,
                b.n[k],
                b.events[k],
                pct(b.events[k] / b.n[k]),
                num(b.w[k]),
                num(b.iv[k]),
                num(-d.factor * d.coef[i] * b.w[k]),
              ]),
            ),
        ),
      )
      .join("");
  const compare = () =>
    stats +
    pair(metrics(), chart("cal")) +
    pair(chart("roc"), chart("pr")) +
    panel(
      "Reliability by predicted probability",
      p(inference) +
        models
          .map(
            (m, i) =>
              "<h3>" + names[i] + "</h3>" + rateTable(m.cal, bins, "PD band"),
          )
          .join("") +
        p(support),
    );
  const explain = () => {
    const order = d.features
      .map((_, i) => i)
      .sort((a, b) => tree.importance[b] - tree.importance[a]);
    return (
      pair(
        panel(
          "Global contribution",
          p("Mean absolute log-odds contribution · " + s.n + " histories") +
            table(
              ["Feature", "TreeSHAP", "Relative", "Logistic"],
              order.map((i) => [
                d.features[i],
                num(tree.importance[i]),
                bar(tree.importance[i] / tree.importance[order[0]]),
                num(lr.importance[i]),
              ]),
            ),
        ),
        waterfall(tree, d.features),
      ) +
      panel(
        "Frozen synthetic case · " + s.caseId,
        table(
          ["Log-odds", ...names, "Logistic points"],
          [
            [
              "Base",
              num(lr.base),
              num(tree.base),
              num(d.base - d.factor * lr.base),
            ],
            ...d.features.map((f, i) => [
              f,
              num(lr.case[i]),
              num(tree.case[i]),
              num(-d.factor * lr.case[i]),
            ]),
            ["Estimated PD", pct(lr.prob), pct(tree.prob), num(lr.score)],
          ],
        ) +
          p(
            "XGBoost native exact TreeSHAP uses training path coverage as background. Logistic uses coefficient × WoE from an intercept baseline. Add contributions to the respective base and apply the sigmoid. Different baselines limit direct comparison. Contributions are not causal effects.",
          ),
      )
    );
  };
  const cards = () =>
    panel(
      "Model cards · v" + d.version,
      p(protocol) +
        p(
          "Scorecard · L2, C = " +
            d.C +
            ", LBFGS converged in " +
            d.iterations +
            " iterations, tolerance 1e−9. Transparent but assumes additive bin effects.",
        ) +
        p(
          "XGBoost · histogram trees, depth " +
            d.params.max_depth +
            ", learning rate 0.07, min child weight 8, seed 2412, one thread. Validation losses: " +
            d.losses.map(num).join(" / ") +
            ". Selected " +
            d.rounds +
            " rounds. Flexible interactions can overfit.",
        ) +
        p(assumptions) +
        p(limitations) +
        p("Snapshot SHA-256 · " + d.hash) +
        '<a href="https://github.com/otsimaofficial/credit-scorecard">Reproduce the experiment ↗</a>',
    );
  const report = () =>
    '<div class="actions"><button id="csv">Metrics CSV ↓</button><button id="json">Model cards &amp; results ↓</button><button id="print">Print / Save PDF</button></div>' +
    panel(
      "Research report · " + d.run,
      p("Educational use only. " + definition) +
        p(
          "Does additional model complexity improve ranking and probability accuracy? " +
            caution,
        ) +
        p(
          "Mean PD minus observed rate: logistic " +
            pct(lr.mean - rate) +
            "; XGBoost " +
            pct(tree.mean - rate) +
            ". " +
            inference,
        ),
      "note",
    ) +
    pair(metrics(), chart("cal")) +
    panel(
      "Population stability",
      table(
        ["Feature / PD", "Training N", "Selected N", "PSI"],
        [...d.features, ...names].map((f, i) => [
          f,
          4000,
          s.n,
          num([...s.drift, lr.drift, tree.drift][i]),
        ]),
      ) + p(driftNote),
    ) +
    panel(
      "Synthetic audit groups",
      p(
        "A and B are random fictional tags, never model features. Compare estimated and observed rates within groups; differences can reflect noise, not discrimination.",
      ) +
        models
          .map(
            (m, i) =>
              "<h3>" +
              names[i] +
              "</h3>" +
              rateTable(m.audit, ["A", "B"], "Group"),
          )
          .join("") +
        p(support),
    ) +
    cards();
  $("article").innerHTML =
    '<p class="meta">' +
    meta +
    "</p>" +
    { overview, data: dataView, scorecard, compare, explain, report }[tab]();
  if (tab === "report") {
    const download = (content, ext, type) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([content], { type }));
      a.download = d.run + "-" + splits[index] + "." + ext;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $("#print").onclick = () => window.print();
    $("#json").onclick = () =>
      download(
        JSON.stringify(
          {
            meta,
            definition,
            protocol,
            assumptions,
            inference,
            limitations,
            driftNote,
            measures,
            names,
            bins,
            bands,
            modelCards: $("article section:last-child").innerText,
            experiment: d,
          },
          null,
          2,
        ),
        "json",
        "application/json",
      );
    $("#csv").onclick = () => {
      const rows = [
        [d.run, meta],
        ...Array.from(
          document.querySelectorAll(
            "article h2,article h3,article p,article tr",
          ),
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
let generation = 0;
function clear(message) {
  data = null;
  $("article").innerHTML = "";
  $("#status").textContent = message;
}
async function load(e) {
  e?.preventDefault();
  const token = ++generation;
  clear("Loading experiment…");
  index = selected("#cohort");
  const id = selected("#dataset"),
    version = selected("#version") + 1;
  try {
    const res = await fetch("run" + id + version + ".json");
    if (!res.ok) throw Error();
    const d = await res.json();
    if (token !== generation) return;
    if (
      d.shift !== id ||
      d.version !== version ||
      d.splits.length !== 3 ||
      d.splits.some(
        (s) =>
          !(s.events > 0 && s.events < s.n) ||
          s.models.length !== 2 ||
          s.models.some(
            (m) => m.values.length !== 5 || !m.values.every(Number.isFinite),
          ),
      )
    )
      throw Error();
    data = d;
    $("#status").textContent = "";
    draw();
  } catch {
    if (token === generation)
      clear(
        "Experiment unavailable: missing or invalid model results. No estimates shown. Retry loading the snapshot.",
      );
  }
}
$("form").onchange = () => {
  generation++;
  clear("Selection changed. Load the experiment to refresh the results.");
};
$("form").onsubmit = load;
window.onhashchange = draw;
load();
