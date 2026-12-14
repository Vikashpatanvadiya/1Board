"use client";

import { useEffect, useRef } from "react";
import type { ChartTheme } from "./CandlestickChart";
import { chartPalette } from "@/lib/chart-palette";
import { chartPriceFormat, compactChartPrice } from "@/lib/chart-precision";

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
    const palette = chartPalette(containerRef.current, theme);

    import("lightweight-charts").then((mod) => {
      if (cancelled || !containerRef.current) return;
      containerRef.current.innerHTML = "";

      const chart = mod.createChart(containerRef.current, {
        height,
        localization: { priceFormatter: compactChartPrice },
        autoSize: true,
        layout: {
          background: { color: "transparent" } as never,
          textColor: palette.text,
          fontFamily: "Geist Mono, ui-monospace, monospace",
          fontSize: 12,
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { color: palette.grid },
        },
        crosshair: {
          vertLine: { color: palette.crosshair, style: 2 },
          horzLine: { color: palette.crosshair, style: 2 },
        },
        rightPriceScale: {
          borderVisible: false,
          scaleMargins: { top: 0.12, bottom: 0.1 },
        },
        timeScale: { borderColor: palette.border, timeVisible: true },
      });

      const area = chart.addAreaSeries({
        priceFormat: chartPriceFormat(data.map((row) => row.value)),
        lineColor: palette.line,
        topColor: palette.areaTop,
        bottomColor: palette.areaBottom,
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
