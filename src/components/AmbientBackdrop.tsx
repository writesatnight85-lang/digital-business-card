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
 * Brushed Metallic Gold light-reflecting backdrop + living particle canvas.
 * Reacts smoothly to real phone tilt (DeviceOrientationEvent gyroscope on Android/iOS)
 * and mouse movement on desktop so specular light shines across the gold as you move.
 */
export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  scene,
  theme,
  bgImageDataUrl,
  bgDimOpacity,
}) => {
  const sheenLayerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
  });

  // Real-time smoothed gyroscope + pointer light reflection loop
  useEffect(() => {
    const el = sheenLayerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let targetX = 0.5;
    let targetY = 0.35;
    let curX = 0.5;
    let curY = 0.35;
    let hasSensorInput = false;
    let lastInputTime = 0;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null && e.beta === null) return;
      hasSensorInput = true;
      lastInputTime = performance.now();
      // gamma: left/right tilt (-45..45 deg), beta: front/back tilt (10..80 deg typical holding angle)
      const gamma = Math.max(-42, Math.min(42, e.gamma ?? 0));
      const beta = Math.max(0, Math.min(90, (e.beta ?? 45) - 5));
      targetX = 0.5 + (gamma / 42) * 0.46;
      targetY = 0.1 + (beta / 90) * 0.8;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hasSensorInput = true;
      lastInputTime = performance.now();
      targetX = e.clientX / Math.max(1, window.innerWidth);
      targetY = e.clientY / Math.max(1, window.innerHeight);
    };

    // Android Chrome fires deviceorientation automatically; iOS 13+ activates on first tap
    const maybeAttachOrientation = () => {
      window.addEventListener("deviceorientation", handleOrientation, {
        passive: true,
      });
    };

    const devOrientCtor =
      typeof DeviceOrientationEvent !== "undefined"
        ? (DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<"granted" | "denied">;
          })
        : null;

    let iosPermissionAsked = false;
    const handleFirstTapForIos = () => {
      if (iosPermissionAsked || !devOrientCtor?.requestPermission) return;
      iosPermissionAsked = true;
      void devOrientCtor
        .requestPermission()
        .then((res) => {
          if (res === "granted") maybeAttachOrientation();
        })
        .catch(() => {
          /* Fallback to gentle ambient shine */
        });
    };

    if (devOrientCtor?.requestPermission) {
      window.addEventListener("pointerdown", handleFirstTapForIos, {
        passive: true,
        once: true,
      });
    } else {
      maybeAttachOrientation();
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let rafId = 0;
    const animateLight = (now: number) => {
      // Gentle living shimmer if lying flat or before sensor input arrives
      const idle = !hasSensorInput || now - lastInputTime > 3500;
      if (idle) {
        const t = now * 0.00055;
        targetX = 0.5 + Math.sin(t) * 0.34;
        targetY = 0.42 + Math.cos(t * 0.78) * 0.26;
      }

      // Exponential smoothing for silky liquid-gold light reflection
      curX += (targetX - curX) * 0.1;
      curY += (targetY - curY) * 0.1;

      const angle = 108 + (curX - 0.5) * 64 + (curY - 0.5) * 26;
      const bandPos = 15 + curX * 70;
      const glintIntensity = 0.42 + Math.abs(curX - 0.5) * 0.5;

      el.style.setProperty("--gold-x", `${(curX * 100).toFixed(1)}%`);
      el.style.setProperty("--gold-y", `${(curY * 100).toFixed(1)}%`);
      el.style.setProperty("--gold-x2", `${((1 - curX) * 100).toFixed(1)}%`);
      el.style.setProperty("--gold-y2", `${((1 - curY) * 100).toFixed(1)}%`);
      el.style.setProperty("--gold-angle", `${angle.toFixed(1)}deg`);
      el.style.setProperty("--gold-band", `${bandPos.toFixed(1)}%`);
      el.style.setProperty("--gold-glint", glintIntensity.toFixed(2));

      rafId = window.requestAnimationFrame(animateLight);
    };

    rafId = window.requestAnimationFrame(animateLight);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("deviceorientation", handleOrientation);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handleFirstTapForIos);
    };
  }, []);

  // Living ambient particles (subtle warm gold sparks / leaves / stars)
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

    const count = scene === "leaves" ? 16 : scene === "constellation" ? 26 : 30;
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
          ? 7 + Math.random() * 5
          : scene === "constellation"
            ? 1.5 + Math.random() * 2
            : 1.8 + Math.random() * 2.6,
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
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let frameId = 0;
    let tick = 0;

    const render = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, width, height);

      const glintRgb = theme === "dark" ? "255, 238, 192" : "255, 250, 232";
      const emeraldRgb = theme === "dark" ? "0, 150, 43" : "0, 118, 34";

      for (const p of particles) {
        p.phase += 0.025;
        p.angle += p.spin;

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

        if (p.x < -24) p.x = width + 24;
        if (p.x > width + 24) p.x = -24;
        if (p.y < -24) p.y = height + 24;
        if (p.y > height + 24) p.y = -24;

        const rgb = p.isGold ? glintRgb : emeraldRgb;
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase + tick));

        if (scene === "leaves") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = `rgba(${rgb}, ${(theme === "dark" ? 0.3 : 0.28) * pulse})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(${rgb}, ${(theme === "dark" ? 0.6 : 0.55) * pulse})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          if (scene === "fireflies") {
            ctx.fillStyle = `rgba(${rgb}, ${(theme === "dark" ? 0.16 : 0.14) * pulse})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 3.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (scene === "constellation") {
        ctx.lineWidth = 0.9;
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const a = particles[i];
            const b = particles[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 135) {
              const alpha = (1 - d / 135) * 0.22;
              ctx.strokeStyle = `rgba(${glintRgb}, ${alpha.toFixed(3)})`;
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
    <div ref={sheenLayerRef} className="ambient-backdrop-layer" aria-hidden="true">
      {/* Default Metallic Gold Light-Reflecting Foil Backdrop */}
      {!bgImageDataUrl && (
        <>
          <div className="gold-foil-base" />
          <div className="gold-foil-reflection" />
          <div className="gold-foil-sheen-band" />
        </>
      )}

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
