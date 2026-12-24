import { clean } from "./data.js";
import { compare, coverage } from "./risk.js";
import { volatility } from "./vol.js";
export const methods = ["Historical", "Gaussian", "Monte Carlo"];
export function run(raw, config) {
  const { id, year, c, hash } = config;
  const { flags, series } = clean(
    raw.filter(([date]) => +date.slice(0, 4) <= year),
  );
  const rows = series.slice(1);
  if (rows.some((r) => r.loss === null) || flags.missing || flags.invalid)
    throw Error(
      "Calendar gap or invalid level. No imputation; experiment withheld.",
    );
  const split = rows.findIndex((r) => +r.date.slice(0, 4) === year);
  if (split < 250)
    throw Error("Missing holdout or insufficient training history.");
  const loss = rows.map((r) => r.loss),
    hold = loss.slice(split);
  const paths = methods.map(() => []);
  for (let i = split; i < rows.length; i++) {
    compare(loss.slice(i - 250, i), c, 714 + i).forEach((p, j) =>
      paths[j].push(p),
    );
  }
  const risk = paths.map((path, j) => ({
    name: methods[j],
    ...path.at(-1),
    path,
    ...coverage(
      path.map((p, i) => hold[i] > p.var),
      c,
    ),
  }));
  return {
    config,
    flags,
    series,
    rows,
    split,
    risk,
    vol: volatility(
      loss.slice(0, split).map((v) => -v),
      hold.map((v) => -v),
    ),
    runId: [id, year, c, hash.slice(0, 10), "v1"].join("-"),
    time: new Date().toISOString(),
  };
}
