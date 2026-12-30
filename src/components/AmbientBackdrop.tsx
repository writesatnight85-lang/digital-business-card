import React, { useEffect, useRef } from "react";
import type { BackgroundSceneId, ThemeMode } from "../types/card";

interface AmbientBackdropProps {
  scene: BackgroundSceneId;
  theme: ThemeMode;
  bgImageDataUrl: string | null;
  bgDimOpacity: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  spin: number;
  angle: number;
  isGold: boolean;
}

/**
 * Living canvas backdrop behind the card.
 * Renders warm editorial particles (fireflies, drifting oak leaves, or constellations)
 * plus an optional user-uploaded background image with a readability scrim.
 */
export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  scene,
  theme,
  bgImageDataUrl,
  bgDimOpacity,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
  });

  useEffect(() => {
    if (scene === "calm") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = scene === "leaves" ? 18 : scene === "constellation" ? 30 : 34;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx:
        scene === "leaves"
          ? 0.25 + Math.random() * 0.4
          : (Math.random() - 0.5) * 0.35,
      vy:
        scene === "leaves"
          ? 0.35 + Math.random() * 0.45
          : (Math.random() - 0.5) * 0.35,
      size:
        scene === "leaves"
          ? 7 + Math.random() * 6
          : scene === "constellation"
            ? 1.5 + Math.random() * 2
            : 1.8 + Math.random() * 2.8,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.02,
      angle: Math.random() * Math.PI * 2,
      isGold: idx % 3 !== 0,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = {
        x: e.clientX,
        y: e.clientY,
        active: true,
      };
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let frameId = 0;
    let tick = 0;

    const render = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, width, height);

      const goldRgb = theme === "dark" ? "207, 161, 90" : "162, 112, 34";
      const emeraldRgb = theme === "dark" ? "0, 175, 52" : "0, 130, 38";

      for (const p of particles) {
        p.phase += 0.025;
        p.angle += p.spin;

        // Gentle drift + subtle pointer sway
        if (scene === "leaves") {
          p.x += p.vx + Math.sin(p.phase) * 0.42;
          p.y += p.vy;
        } else {
          p.x += p.vx + Math.cos(p.phase * 0.7) * 0.14;
          p.y += p.vy + Math.sin(p.phase * 0.6) * 0.14;
        }

        if (pointerRef.current.active) {
          const dx = p.x - pointerRef.current.x;
          const dy = p.y - pointerRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 130) {
            const push = (1 - dist / 130) * 0.45;
            p.x += (dx / dist) * push;
            p.y += (dy / dist) * push;
          }
        }

        // Wrap softly around viewport
        if (p.x < -24) p.x = width + 24;
        if (p.x > width + 24) p.x = -24;
        if (p.y < -24) p.y = height + 24;
        if (p.y > height + 24) p.y = -24;

        const rgb = p.isGold ? goldRgb : emeraldRgb;
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase + tick));

        if (scene === "leaves") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = `rgba(${rgb}, ${(theme === "dark" ? 0.26 : 0.22) * pulse})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(${rgb}, 0.35)`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-p.size * 0.8, 0);
          ctx.lineTo(p.size * 0.8, 0);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(${rgb}, ${(theme === "dark" ? 0.55 : 0.42) * pulse})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          if (scene === "fireflies") {
            ctx.fillStyle = `rgba(${rgb}, ${(theme === "dark" ? 0.14 : 0.09) * pulse})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Draw gentle constellation lines between nearby stars
      if (scene === "constellation") {
        ctx.lineWidth = 0.9;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const a = particles[i];
            const b = particles[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 135) {
              const alpha = (1 - d / 135) * (theme === "dark" ? 0.18 : 0.14);
              ctx.strokeStyle = `rgba(${goldRgb}, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      frameId = window.requestAnimationFrame(render);
    };

    frameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [scene, theme]);

  const scrimRgb = theme === "dark" ? "14, 20, 16" : "243, 237, 226";

  return (
    <div className="ambient-backdrop-layer" aria-hidden="true">
      {bgImageDataUrl && (
        <>
          <div
            className="custom-bg-photo"
            style={{ backgroundImage: `url(${bgImageDataUrl})` }}
          />
          <div
            className="custom-bg-scrim"
            style={{
              backgroundColor: `rgba(${scrimRgb}, ${Math.min(
                0.88,
                Math.max(0.18, bgDimOpacity)
              )})`,
            }}
          />
        </>
      )}

      {scene !== "calm" && (
        <canvas ref={canvasRef} className="ambient-canvas" />
      )}
    </div>
  );
};
