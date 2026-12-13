/** Адаптивная шкала: границы и шаг подстраиваются под разброс значений игрока. */
export function niceScale(min: number, max: number, target = 4) {
  const range = Math.max(max - min, 1);
  const raw = range / target;
  const e = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / e;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
  const lo = Math.floor((min - step * 0.2) / step) * step;
  const hi = Math.ceil((max + step * 0.2) / step) * step;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += step) ticks.push(Math.round(t));
  return { lo, hi, step, ticks };
}
