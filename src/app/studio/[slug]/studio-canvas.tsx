"use client";

import { useEffect, useRef } from "react";
import { createStudio } from "@/lib/three/studio-scene";

/** The studio frame the render script screenshots: 800×700, baby-blue studio gradient. */
export function StudioCanvas({ slug }: { slug: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let studio: ReturnType<typeof createStudio> | undefined;
    let cancelled = false;
    // wait for the label fonts, then draw
    document.fonts.ready.then(() => {
      if (cancelled) return;
      studio = createStudio(canvas, slug);
      canvas.dataset.ready = "true";
    });
    return () => {
      cancelled = true;
      studio?.dispose();
    };
  }, [slug]);

  return (
    <div
      id="frame"
      style={{
        width: 800,
        height: 700,
        background:
          "radial-gradient(ellipse 80% 70% at 50% 38%, #f6fbfe 0%, #e0f0fa 52%, #c3e2f6 100%)",
      }}
    >
      <canvas ref={ref} style={{ width: 800, height: 700, display: "block" }} />
    </div>
  );
}
