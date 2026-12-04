/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useEffect, useRef } from "react";

import { type SetkaWallpaperPattern } from "./setkaWallpaperStore";

interface Props {
    pattern: SetkaWallpaperPattern;
    isDark: boolean;
    accentColor?: string;
}

const TILE = 180;

// Exact Path2D primitives matching the 180x180 SVG patterns in setkaWallpaperStore.ts
const SETKA_ICONS: Path2D[] | null =
    typeof Path2D !== "undefined"
        ? [
              new Path2D("M26 32c0-7 6-12 14-12s14 5 14 12-6 12-14 12c-2 0-4-.4-6-1l-7 3 2-6c-2-2-3-5-3-8z"),
              new Path2D("M128 28l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"),
              new Path2D("M84 74c-4-5-12-4-15 1-2 4-1 9 3 13l12 10 12-10c4-4 5-9 3-13-3-5-11-6-15-1z"),
              new Path2D("M154 112a10 10 0 1 1-20 0a10 10 0 1 1 20 0M144 102v20M134 112h20"),
              new Path2D("M28 118h14a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4zM29 118v-4a6 6 0 0 1 12 0v4"),
              new Path2D("M90 144l10-18 10 18-10-4z"),
          ]
        : null;

const SETKA_CENTERS: [number, number][] = [
    [40, 32],
    [128, 38],
    [84, 82],
    [144, 112],
    [35, 126],
    [100, 136],
];

function getTilePrimitives(pattern: SetkaWallpaperPattern): { paths: Path2D[]; centers: [number, number][] } | null {
    if (typeof Path2D === "undefined") return null;
    switch (pattern) {
        case "setka":
            return SETKA_ICONS ? { paths: SETKA_ICONS, centers: SETKA_CENTERS } : null;
        case "snow":
            return {
                paths: [
                    new Path2D("M40 20v36M22 38h36M27 25l26 26M53 25L27 51"),
                    new Path2D("M130 96v28M116 110h28M120 100l20 20M140 100l-20 20"),
                    new Path2D("M137.5 36a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M40.5 138a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0"),
                ],
                centers: [
                    [40, 38],
                    [130, 110],
                    [88, 86],
                ],
            };
        case "stars":
            return {
                paths: [
                    new Path2D("M40 24l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"),
                    new Path2D("M132 104l5 12 12 5-12 5-5 12-5-12-12-5 12-5z"),
                    new Path2D("M139 36a3 3 0 1 1-6 0a3 3 0 1 1 6 0M48.5 136a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0"),
                ],
                centers: [
                    [40, 38],
                    [132, 121],
                    [90, 86],
                ],
            };
        case "geo":
            return {
                paths: [
                    new Path2D("M45 18l23 27-23 27-23-27z"),
                    new Path2D("M135 108l21 27-21 27-21-27z"),
                    new Path2D("M145 42a10 10 0 1 1-20 0a10 10 0 1 1 20 0M53 135a8 8 0 1 1-16 0a8 8 0 1 1 16 0"),
                ],
                centers: [
                    [45, 45],
                    [135, 135],
                    [90, 90],
                ],
            };
        case "hearts":
            return {
                paths: [
                    new Path2D("M44 42c-4-5-12-4-15 1-2 4-1 9 3 13l12 10 12-10c4-4 5-9 3-13-3-5-11-6-15-1z"),
                    new Path2D("M134 114c-3-4-9-3-11 1-2 3-1 7 2 10l9 8 9-8c3-3 4-7 2-10-2-4-8-5-11-1z"),
                ],
                centers: [
                    [44, 52],
                    [134, 122],
                ],
            };
        case "diamonds":
            return {
                paths: [
                    new Path2D("M45 20l18 22-18 22-18-22z"),
                    new Path2D("M135 104l16 20-16 20-16-20z"),
                    new Path2D("M135 28l8 10-8 10-8-10zM45 122l8 10-8 10-8-10z"),
                ],
                centers: [
                    [45, 42],
                    [135, 124],
                    [90, 82],
                ],
            };
        case "dots":
            return {
                paths: [
                    new Path2D("M35 30a5 5 0 1 1-10 0a5 5 0 1 1 10 0M155 30a5 5 0 1 1-10 0a5 5 0 1 1 10 0"),
                    new Path2D("M64 90a4 4 0 1 1-8 0a4 4 0 1 1 8 0M126 90a6 6 0 1 1-12 0a6 6 0 1 1 12 0"),
                    new Path2D("M95 150a5 5 0 1 1-10 0a5 5 0 1 1 10 0M153 150a3 3 0 1 1-6 0a3 3 0 1 1 6 0"),
                ],
                centers: [
                    [90, 30],
                    [90, 90],
                    [120, 150],
                ],
            };
        case "hex":
            return {
                paths: [
                    new Path2D("M45 14l27 16v32L45 78 18 62V30z"),
                    new Path2D("M135 102l27 16v32l-27 16-27-16v-32z"),
                    new Path2D("M135 14l21 12v24l-21 12-21-12V26z"),
                ],
                centers: [
                    [45, 46],
                    [135, 134],
                    [135, 38],
                ],
            };
        case "circuit":
            return {
                paths: [
                    new Path2D("M18 42h36l16 18h40M118 60a4 4 0 1 1-8 0a4 4 0 1 1 8 0"),
                    new Path2D("M162 126h-42l-18-20H62M62 106a4 4 0 1 1-8 0a4 4 0 1 1 8 0"),
                ],
                centers: [
                    [68, 50],
                    [110, 116],
                ],
            };
        default:
            return null;
    }
}

/**
 * Interactive vector canvas matching the exact 180x180 Setka SVG wallpaper patterns,
 * gently displacing curves and icons around the cursor.
 */
const SetkaInteractivePatternCanvas: React.FC<Props> = ({ pattern, isDark }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (pattern === "none") return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = window.innerWidth;
        let height = window.innerHeight;
        let dpr = Math.min(window.devicePixelRatio || 1, 2);

        const resize = (): void => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();

        let targetX = -9999;
        let targetY = -9999;
        let curX = -9999;
        let curY = -9999;
        let activeEnergy = 0;
        let rafId = 0;

        const strokeBase = isDark ? "rgba(255, 255, 255, 0.088)" : "rgba(88, 60, 160, 0.095)";
        const tilePrims = getTilePrimitives(pattern);
        const radius = 190;

        const displace = (px: number, py: number, strength: number): [number, number] => {
            const dx = px - curX;
            const dy = py - curY;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.1 && dist < radius) {
                const falloff = (1 - dist / radius) ** 2;
                return [px + (dx / dist) * strength * falloff, py + (dy / dist) * strength * falloff];
            }
            return [px, py];
        };

        const draw = (): void => {
            rafId = 0;
            curX += (targetX - curX) * 0.18;
            curY += (targetY - curY) * 0.18;
            activeEnergy *= 0.92;

            ctx.clearRect(0, 0, width, height);
            const strength = 18 * Math.min(1, activeEnergy + 0.3);

            ctx.strokeStyle = strokeBase;
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";

            if (tilePrims) {
                const cols = Math.ceil(width / TILE) + 1;
                const rows = Math.ceil(height / TILE) + 1;
                for (let row = 0; row < rows; row++) {
                    for (let col = 0; col < cols; col++) {
                        const ox = col * TILE;
                        const oy = row * TILE;
                        for (let i = 0; i < tilePrims.paths.length; i++) {
                            const [cx, cy] = tilePrims.centers[i] ?? [90, 90];
                            const [nx, ny] = displace(ox + cx, oy + cy, strength);
                            ctx.save();
                            ctx.translate(ox + (nx - (ox + cx)), oy + (ny - (oy + cy)));
                            ctx.stroke(tilePrims.paths[i]);
                            ctx.restore();
                        }
                    }
                }
            } else {
                // Continuous line patterns: topo, waves, lines, grid
                const stepX = 24;
                if (pattern === "grid" || pattern === "lines") {
                    const rowStep = pattern === "grid" ? 45 : 60;
                    for (let y = 30; y <= height + rowStep; y += rowStep) {
                        ctx.beginPath();
                        for (let x = 0; x <= width + stepX; x += stepX) {
                            const [px, py] = displace(x, y, strength);
                            if (x === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        }
                        ctx.stroke();
                    }
                    if (pattern === "grid") {
                        for (let x = 45; x <= width + 45; x += 45) {
                            ctx.beginPath();
                            for (let y = 0; y <= height + stepX; y += stepX) {
                                const [px, py] = displace(x, y, strength);
                                if (y === 0) ctx.moveTo(px, py);
                                else ctx.lineTo(px, py);
                            }
                            ctx.stroke();
                        }
                    }
                } else {
                    const rowGap = pattern === "topo" ? 46 : 60;
                    const rows = Math.ceil(height / rowGap) + 2;
                    for (let r = -1; r < rows; r++) {
                        const baseY = r * rowGap;
                        ctx.beginPath();
                        for (let x = 0; x <= width + stepX; x += stepX) {
                            const wave =
                                pattern === "topo"
                                    ? Math.sin(x * 0.012 + r * 1.5) * 15 + Math.cos(x * 0.007 - r * 0.9) * 9
                                    : Math.sin((x / 90) * Math.PI) * 10;
                            const [px, py] = displace(x, baseY + wave, strength);
                            if (x === 0) ctx.moveTo(px, py);
                            else ctx.lineTo(px, py);
                        }
                        ctx.stroke();
                    }
                }
            }

            if (activeEnergy > 0.02 || Math.hypot(targetX - curX, targetY - curY) > 0.8) {
                rafId = window.requestAnimationFrame(draw);
            }
        };

        const schedule = (): void => {
            if (!rafId) rafId = window.requestAnimationFrame(draw);
        };

        const onPointerMove = (ev: PointerEvent): void => {
            targetX = ev.clientX;
            targetY = ev.clientY;
            if (curX < -5000) {
                curX = targetX;
                curY = targetY;
            }
            activeEnergy = 1;
            schedule();
        };

        const onResize = (): void => {
            resize();
            schedule();
        };

        draw();
        window.addEventListener("pointermove", onPointerMove, { passive: true });
        window.addEventListener("resize", onResize);
        return () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("resize", onResize);
        };
    }, [isDark, pattern]);

    if (pattern === "none") return null;

    return <canvas ref={canvasRef} className="mx_SetkaInteractivePatternCanvas" aria-hidden="true" />;
};

export default SetkaInteractivePatternCanvas;
