export function compactChartPrice(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value !== 0 && Math.abs(value) < 0.00001) return value.toExponential(3);
  return value.toLocaleString("en-US", {
    maximumFractionDigits: Math.abs(value) < 1 ? 8 : 2,
    minimumFractionDigits: 2,
  });
}
export function chartPriceFormat(values: number[]) {
  const smallest = values
    .filter((value) => Number.isFinite(value) && value > 0)
    .reduce((min, value) => Math.min(min, value), Infinity);
  const precision =
    !Number.isFinite(smallest) || smallest >= 1
      ? 2
      : Math.min(16, Math.max(2, Math.ceil(-Math.log10(smallest)) + 3));
  return { type: "price" as const, precision, minMove: 10 ** -precision };
}
