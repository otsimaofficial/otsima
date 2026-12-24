import { mean } from "./risk.js";
// Gaussian quasi-likelihood. Direct, constrained Nelder–Mead.
function minimize(f, start, limit) {
  const n = start.length,
    point = (x) => ({ x, y: f(x) });
  const simplex = [
    point(start),
    ...start.map((_, i) =>
      point(start.map((v, j) => (i === j ? v + 0.015 : v))),
    ),
  ];
  for (let iter = 0; iter < limit; iter++) {
    simplex.sort((a, b) => a.y - b.y);
    const best = simplex[0],
      worst = simplex[n];
    if (
      Number.isFinite(best.y) &&
      worst.y - best.y < 1e-9 &&
      simplex.every((p) => p.x.every((v, i) => Math.abs(v - best.x[i]) < 1e-5))
    )
      return { ...best, iter };
    const center = start.map((_, i) =>
      mean(simplex.slice(0, n).map((p) => p.x[i])),
    );
    const move = (k) => point(center.map((v, i) => v + k * (v - worst.x[i])));
    const reflection = move(1);
    if (reflection.y < best.y) {
      const expansion = move(2);
      simplex[n] = expansion.y < reflection.y ? expansion : reflection;
    } else if (reflection.y < simplex[n - 1].y) simplex[n] = reflection;
    else {
      const contraction = move(reflection.y < worst.y ? 0.5 : -0.5);
      if (contraction.y < Math.min(worst.y, reflection.y))
        simplex[n] = contraction;
      else
        for (let i = 1; i <= n; i++)
          simplex[i] = point(simplex[i].x.map((v, j) => (v + best.x[j]) / 2));
    }
  }
  throw Error("Optimizer did not converge");
}
export function volatility(train, hold, limit = 900) {
  const scale = mean(train.map((x) => x * x));
  return ["Rolling 30", "GARCH(1,1)", "EGARCH", "GJR-GARCH"].map((name, id) => {
    try {
      if (!(scale > 0) || train.length < 250 || !hold.length)
        throw Error("Insufficient variation or history");
      const eg = id === 2,
        x = train.concat(hold).map((v) => v / Math.sqrt(scale));
      function path([w, a, b, g = 0], save) {
        if (
          eg
            ? Math.abs(b) >= 0.999
            : w <= 0 || a < 0 || b < 0 || a + g < 0 || a + b + g / 2 >= 0.999
        )
          return Infinity;
        let h = 1,
          sum = 0;
        for (let i = 0; i < (save ? x.length : train.length); i++) {
          if (!(h > 1e-12 && h < 1e10)) return Infinity;
          if (save) save.push(h * scale);
          const z = x[i] / Math.sqrt(h);
          sum += Math.log(h) + z * z;
          h = eg
            ? Math.exp(
                w +
                  b * Math.log(h) +
                  a * (Math.abs(z) - Math.sqrt(2 / Math.PI)) +
                  g * z,
              )
            : w + b * h + (a + (z < 0 ? g : 0)) * x[i] ** 2;
        }
        return sum / train.length;
      }
      const h = [];
      let params = [],
        iter = 0;
      if (id) {
        const fit = minimize(
          path,
          eg
            ? [0, 0.15, 0.93, -0.06]
            : id === 3
              ? [0.04, 0.04, 0.86, 0.1]
              : [0.04, 0.08, 0.88],
          limit,
        );
        params = fit.x;
        iter = fit.iter;
        if (!Number.isFinite(path(params, h)))
          throw Error("Unstable variance path");
      } else
        for (let i = 0; i < x.length; i++)
          h.push(
            i < 30 ? null : scale * mean(x.slice(i - 30, i).map((v) => v * v)),
          );
      const qlike = mean(
        hold.map(
          (v, i) =>
            Math.log(h[train.length + i]) + (v * v) / h[train.length + i],
        ),
      );
      const z2 = train.slice(30).map((v, i) => (v * v) / h[i + 30]),
        m = mean(z2);
      const ac =
        mean(z2.slice(1).map((v, i) => (v - m) * (z2[i] - m))) /
        mean(z2.map((v) => (v - m) ** 2));
      if (!Number.isFinite(ac + qlike)) throw Error("Undefined diagnostics");
      return {
        name,
        params,
        iter,
        qlike,
        ac,
        sigma: h.map((v) => (v === null ? null : Math.sqrt(v))),
      };
    } catch (e) {
      return { name, error: e.message };
    }
  });
}
