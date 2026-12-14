/** Canvas charts cannot resolve CSS var() inside colors or font families. */
export function chartPalette(element: HTMLElement, theme: "dark" | "light") {
  const style = getComputedStyle(element);
  const variable = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  const light = theme === "light";
  return {
    text: light ? "#66635b" : variable("--text-muted", "#99958c"),
    grid: light
      ? "rgba(40,35,25,.06)"
      : variable("--chart-grid", "rgba(238,236,230,.055)"),
    border: light ? "#dedbd3" : variable("--border", "#302d28"),
    crosshair: light ? "#878276" : variable("--border-accent", "#5e584e"),
    line: light ? "#ad4317" : variable("--chart-line-1", "#ff975f"),
    up: light ? "#147557" : variable("--positive", "#62c4a3"),
    down: light ? "#b64440" : variable("--negative", "#f08783"),
    areaTop: light ? "rgba(173,67,23,.15)" : "rgba(255,151,95,.18)",
    areaBottom: light ? "rgba(173,67,23,0)" : "rgba(255,151,95,0)",
  };
}
