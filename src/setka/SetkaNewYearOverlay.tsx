/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useEffect, useRef, useState } from "react";

const SNOW_STORAGE_KEY = "setka.newyear.snow";
const SNOW_EVENT = "setka:newyear-snow-changed";

export function isWinterSeason(now = new Date()): boolean {
    const m = now.getMonth(); // 0 = Jan, 11 = Dec
    const d = now.getDate();
    return m === 11 || m === 0 || (m === 1 && d <= 27);
}

export function isNewYearGreetingDays(now = new Date()): boolean {
    const m = now.getMonth();
    const d = now.getDate();
    return (m === 11 && d === 31) || (m === 0 && d <= 2);
}

export function isSetkaSnowEnabled(): boolean {
    try {
        const stored = window.localStorage?.getItem(SNOW_STORAGE_KEY);
        if (stored === "off") return false;
        if (stored === "on") return true;
    } catch {
        // Ignore storage access errors.
    }
    return isWinterSeason();
}

export function setSetkaSnowEnabled(enabled: boolean): void {
    try {
        window.localStorage?.setItem(SNOW_STORAGE_KEY, enabled ? "on" : "off");
    } catch {
        // Ignore storage errors.
    }
    window.dispatchEvent(new CustomEvent(SNOW_EVENT));
}

interface Flake {
    x: number;
    y: number;
    r: number;
    vy: number;
    vx: number;
    alpha: number;
}

const SetkaNewYearOverlay: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [snowEnabled, setSnowEnabled] = useState<boolean>(() => isSetkaSnowEnabled());
    const showGreeting = isNewYearGreetingDays();

    useEffect(() => {
        const onChanged = (): void => setSnowEnabled(isSetkaSnowEnabled());
        window.addEventListener(SNOW_EVENT, onChanged);
        return () => window.removeEventListener(SNOW_EVENT, onChanged);
    }, []);

    useEffect(() => {
        if (!snowEnabled) return;
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        if (reduced) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = window.innerWidth;
        let height = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

        const resize = (): void => {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener("resize", resize);

        const count = Math.min(42, Math.max(22, Math.floor(width / 38)));
        const flakes: Flake[] = Array.from({ length: count }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            r: 1.2 + Math.random() * 2.2,
            vy: 0.45 + Math.random() * 0.85,
            vx: (Math.random() - 0.5) * 0.35,
            alpha: 0.28 + Math.random() * 0.45,
        }));

        let raf = 0;
        const tick = (): void => {
            if (!document.hidden) {
                ctx.clearRect(0, 0, width, height);
                for (const f of flakes) {
                    f.y += f.vy;
                    f.x += f.vx + Math.sin(f.y * 0.012) * 0.22;
                    if (f.y > height + 6) {
                        f.y = -6;
                        f.x = Math.random() * width;
                    }
                    if (f.x > width + 6) f.x = -6;
                    else if (f.x < -6) f.x = width + 6;

                    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
                    ctx.beginPath();
                    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            raf = window.requestAnimationFrame(tick);
        };
        raf = window.requestAnimationFrame(tick);

        return () => {
            window.cancelAnimationFrame(raf);
            window.removeEventListener("resize", resize);
        };
    }, [snowEnabled]);

    if (!snowEnabled && !showGreeting) return null;

    return (
        <>
            {snowEnabled && (
                <canvas
                    ref={canvasRef}
                    className="mx_SetkaSnowCanvas"
                    aria-hidden="true"
                />
            )}
            {showGreeting && (
                <div className="mx_SetkaNewYearBadge" aria-hidden="true">
                    ❄️ С Новым Годом!
                </div>
            )}
        </>
    );
};

export default SetkaNewYearOverlay;
