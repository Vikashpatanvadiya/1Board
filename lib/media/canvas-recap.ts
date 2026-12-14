"use client";
import type { RecapScene } from "./recap-story";
export function drawRecapScene(
  canvas: HTMLCanvasElement,
  scene: RecapScene,
  index: number,
  total: number,
  progress = 1,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");
  const w = canvas.width,
    h = canvas.height;
  const scale = w / 1080;
  ctx.save();
  ctx.scale(scale, scale);
  const height = h / scale;
  ctx.fillStyle = "#100f0e";
  ctx.fillRect(0, 0, 1080, height);
  ctx.strokeStyle = "#302d28";
  ctx.lineWidth = 1;
  for (let y = 100; y < height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(1016, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#ff793d";
  ctx.beginPath();
  ctx.moveTo(64, 95);
  ctx.lineTo(85, 60);
  ctx.lineTo(97, 60);
  ctx.lineTo(119, 95);
  ctx.lineTo(104, 95);
  ctx.lineTo(91, 74);
  ctx.lineTo(79, 95);
  ctx.fill();
  ctx.fillStyle = "#eeece6";
  ctx.font = "500 30px Geist, sans-serif";
  ctx.fillText("Control", 138, 91);
  ctx.fillStyle = "#b6b2a9";
  ctx.font = '20px "Geist Mono", monospace';
  ctx.fillText("SOLANA / DAILY EDITION", 64, height * 0.3);
  const wrap = (
    text: string,
    y: number,
    size: number,
    color: string,
    max = 920,
  ) => {
    ctx.fillStyle = color;
    ctx.font = `${size >= 60 ? 500 : 400} ${size}px Geist, sans-serif`;
    let line = "";
    for (const word of text.split(" ")) {
      const next = `${line} ${word}`.trim();
      if (ctx.measureText(next).width > max && line) {
        ctx.fillText(line, 64, y);
        y += size * 1.25;
        line = word;
      } else line = next;
    }
    ctx.fillText(line, 64, y);
    return y + size * 1.25;
  };
  let y = wrap(scene.title, height * 0.4, 32, "#b6b2a9");
  y = wrap(scene.value, y + 50, scene.value.length > 30 ? 54 : 76, "#eeece6");
  wrap(scene.caption, y + 38, 25, "#b6b2a9");
  ctx.fillStyle = "#b6b2a9";
  ctx.font = '17px "Geist Mono", monospace';
  ctx.fillText("DATA BY COINGECKO · NOT FINANCIAL ADVICE", 64, height - 75);
  ctx.fillText(
    `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
    850,
    height - 75,
  );
  ctx.fillStyle = "#302d28";
  ctx.fillRect(64, height - 40, 952, 3);
  ctx.fillStyle = "#ff793d";
  ctx.fillRect(64, height - 40, 952 * Math.max(0, Math.min(1, progress)), 3);
  ctx.restore();
}
export async function renderRecapVideo(
  canvas: HTMLCanvasElement,
  scenes: RecapScene[],
  seconds: number,
  onProgress: (progress: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  if (!canvas.captureStream || typeof MediaRecorder === "undefined")
    throw new Error(
      "Video export is unavailable in this browser. Download the PNG and captions instead.",
    );
  const mime = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ].find((type) => MediaRecorder.isTypeSupported(type));
  if (!mime)
    throw new Error(
      "This browser has no supported recording format. Download the PNG instead.",
    );
  const stream = canvas.captureStream(24);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 3500000,
  });
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setInterval>;
    let error: Error | null = null;
    const abort = () => {
      error = new Error("Video export canceled.");
      if (recorder.state !== "inactive") recorder.stop();
    };
    const finish = () => {
      clearInterval(timer);
      signal?.removeEventListener("abort", abort);
      stream.getTracks().forEach((track) => track.stop());
    };
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => {
      error = new Error("The browser could not finish recording.");
      finish();
      reject(error);
    };
    recorder.onstop = () => {
      finish();
      if (error) reject(error);
      else resolve(new Blob(chunks, { type: recorder.mimeType }));
    };
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) {
      finish();
      reject(new Error("Video export canceled."));
      return;
    }
    recorder.start(250);
    const start = performance.now();
    timer = setInterval(() => {
      try {
        const p = Math.min(1, (performance.now() - start) / (seconds * 1000));
        const index = Math.min(
          scenes.length - 1,
          Math.floor(p * scenes.length),
        );
        drawRecapScene(canvas, scenes[index], index, scenes.length, p);
        onProgress(p);
        if (p === 1) recorder.stop();
      } catch (caught) {
        error = caught instanceof Error ? caught : new Error("Render failed");
        recorder.stop();
      }
    }, 1000 / 24);
  });
}
