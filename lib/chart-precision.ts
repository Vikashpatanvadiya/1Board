export function chartPriceFormat(values: number[]) {
  const smallest = values.filter(value => Number.isFinite(value) && value > 0).reduce((min, value) => Math.min(min, value), Infinity);
  const precision = !Number.isFinite(smallest) || smallest >= 1 ? 2 : Math.min(12, Math.max(2, Math.ceil(-Math.log10(smallest)) + 3));
  return { type: "price" as const, precision, minMove: 10 ** -precision };
}
