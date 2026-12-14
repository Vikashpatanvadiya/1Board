"use client";

import { useEffect, useRef } from "react";
import type { ChartTheme } from "./CandlestickChart";
import { chartPriceFormat } from "@/lib/chart-precision";

interface PriceLineChartProps {
  data: { time: string | number; value: number }[];
  height?: number;
  theme?: ChartTheme;
}

export function PriceLineChart({
  data,
  height = 400,
  theme = "dark",
}: PriceLineChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<{ remove: () => void } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    let cancelled = false;
    const grid = theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.06)";
    const border = theme === "dark" ? "#1F2937" : "#E5E7EB";

    import("lightweight-charts").then((mod) => {
      if (cancelled || !containerRef.current) return;
      containerRef.current.innerHTML = "";

      const chart = mod.createChart(containerRef.current, {
        height,
        autoSize: true,
        layout: {
          background: { color: "transparent" } as never,
          textColor: "#6B7280",
          fontFamily: "var(--font-jetbrains), ui-monospace, monospace",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: grid },
          horzLines: { color: grid },
        },
        rightPriceScale: { borderColor: border },
        timeScale: { borderColor: border, timeVisible: true },
      });

      const area = chart.addAreaSeries({
        priceFormat: chartPriceFormat(data.map(row => row.value)),
        lineColor: "#D4A843",
        topColor: "rgba(212, 168, 67, 0.2)",
        bottomColor: "rgba(212, 168, 67, 0.02)",
        lineWidth: 2,
      });
      area.setData(data as never);

      chart.timeScale().fitContent();
      chartRef.current = chart;
    });

    return () => {
      cancelled = true;
      chartRef.current?.remove();
      chartRef.current = null;
    };
  }, [data, height, theme]);

  return <div ref={containerRef} className="w-full" />;
}
