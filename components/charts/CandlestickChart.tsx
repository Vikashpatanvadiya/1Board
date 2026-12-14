"use client";

import { useEffect, useRef } from "react";
import type { Candle } from "@/lib/types";
import { chartPalette } from "@/lib/chart-palette";
import { chartPriceFormat } from "@/lib/chart-precision";

export type ChartTheme = "dark" | "light";

interface CandlestickChartProps {
  data: Candle[];
  height?: number;
  showVolume?: boolean;
  theme?: ChartTheme;
}

export function CandlestickChart({
  data,
  height = 400,
  showVolume = false,
  theme = "dark",
}: CandlestickChartProps) {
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
          borderColor: palette.border,
          // Leave room at the bottom so volume bars don't overlap the candles.
          scaleMargins: showVolume
            ? { top: 0.1, bottom: 0.26 }
            : { top: 0.1, bottom: 0.1 },
        },
        timeScale: { borderColor: palette.border, timeVisible: true },
      });

      const candles = chart.addCandlestickSeries({
        priceFormat: chartPriceFormat(
          data.flatMap((row) => [row.open, row.close, row.low, row.high]),
        ),
        upColor: palette.up,
        downColor: palette.down,
        borderUpColor: palette.up,
        borderDownColor: palette.down,
        wickUpColor: palette.up,
        wickDownColor: palette.down,
      });
      candles.setData(data as never);

      if (showVolume && data.some((d) => d.volume > 0)) {
        const volume = chart.addHistogramSeries({
          priceFormat: { type: "volume" },
          priceScaleId: "volume",
        });
        volume.setData(
          data.map((d) => ({
            time: d.time,
            value: d.volume,
            color:
              d.close >= d.open
                ? "rgba(98,196,163,.25)"
                : "rgba(240,135,131,.25)",
          })) as never,
        );
        chart.priceScale("volume").applyOptions({
          scaleMargins: { top: 0.78, bottom: 0 },
        });
      }

      chart.timeScale().fitContent();
      if (data.length < 5)
        chart.timeScale().applyOptions({ barSpacing: 12, rightOffset: 5 });
      chartRef.current = chart;
    });

    return () => {
      cancelled = true;
      chartRef.current?.remove();
      chartRef.current = null;
    };
  }, [data, height, showVolume, theme]);

  return <div ref={containerRef} className="w-full" />;
}
