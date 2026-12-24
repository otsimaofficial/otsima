import { random, normal } from "./data.js";
export const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export function empirical(a, c) {
  const x = a.slice().sort((a, b) => a - b),
    k = Math.ceil(x.length * c) - 1;
  const mass = +(x.length * (1 - c)).toFixed(9),
    n = Math.floor(mass);
  const sum = x.slice(x.length - n).reduce((s, v) => s + v, 0);
  return { var: x[k], es: (sum + (mass - n) * x[x.length - n - 1]) / mass };
}
export function compare(a, c, seed) {
  if (a.length < 250 || !a.every(Number.isFinite))
    throw Error("Need 250 consecutive valid daily returns.");
  const m = mean(a),
    s = Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
  if (!(s > 0))
    throw Error("Constant sample: dispersion undefined for fitting.");
  const z = {
    0.95: 1.6448536269514722,
    0.975: 1.959963984540054,
    0.99: 2.3263478740408408,
  }[c];
  if (!z) throw Error("Unsupported confidence.");
  const r = random(seed);
  return [
    empirical(a, c),
    {
      var: m + s * z,
      es: m + (s * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI) / (1 - c),
    },
    empirical(
      Array.from({ length: 5000 }, () => m + s * normal(r)),
      c,
    ),
  ];
}
function likelihood(n, k, p) {
  return (k ? k * Math.log(p) : 0) + (k < n ? (n - k) * Math.log1p(-p) : 0);
}
function test(lr, df, reason) {
  if (reason) return { reason };
  lr = Math.max(0, lr);
  const x = Math.sqrt(lr / 2),
    t = 1 / (1 + 0.3275911 * x);
  const p =
    df === 2
      ? Math.exp(-lr / 2)
      : t *
        (0.254829592 +
          t *
            (-0.284496736 +
              t * (1.421413741 + t * (-1.453152027 + 1.061405429 * t)))) *
        Math.exp(-lr / 2);
  return { lr, p };
}
export function coverage(hits, c) {
  const n = hits.length,
    k = hits.filter(Boolean).length,
    q = 1 - c;
  const uc = 2 * (likelihood(n, k, k / n) - likelihood(n, k, q));
  const counts = [0, 0, 0, 0];
  for (let i = 1; i < n; i++)
    counts[2 * Number(hits[i - 1]) + Number(hits[i])]++;
  const [a, b, d, e] = counts;
  const ind =
    2 *
    (likelihood(a + b, b, b / (a + b)) +
      likelihood(d + e, e, e / (d + e)) -
      likelihood(n - 1, b + e, (b + e) / (n - 1)));
  const sparse =
    n * q < 5 - 1e-9 || !k || k === n ? "Sparse or boundary count" : null;
  const few =
    Math.min(a + b, d + e, b + e, a + d) < 5
      ? "Insufficient transition margins"
      : null;
  return {
    n,
    k,
    counts,
    tests: [
      test(uc, 1, sparse),
      test(ind, 1, few),
      test(uc + ind, 2, sparse || few),
    ],
  };
}
