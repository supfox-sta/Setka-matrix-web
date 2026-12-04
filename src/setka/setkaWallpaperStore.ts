/*
Copyright 2026 Setka Matrix

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import {
    compressWallpaperFile,
    getSetkaWallpaperImageObjectUrl,
    storeSetkaWallpaperImageBlob,
} from "./setkaWallpaperImageDb";

export const SETKA_WALLPAPER_AUTO = "auto";
export const SETKA_WALLPAPER_LIGHT = "light";
export const SETKA_WALLPAPER_DARK = "dark";

const CUSTOM_PREFIX = "custom:";
const COLOR_PREFIX = "color:";
const IMAGE_PREFIX = "image:";
const GRADIENT_PREFIX = "gradient:";

const STORAGE_DEFAULT = "setka.wallpaper.default";
const STORAGE_ROOMS = "setka.wallpaper.rooms";
const STORAGE_SAVED_PRESETS = "setka.wallpaper.saved_presets";

export type SetkaWallpaperPattern =
    | "setka"
    | "topo"
    | "snow"
    | "geo"
    | "waves"
    | "lines"
    | "grid"
    | "hex"
    | "circuit"
    | "stars"
    | "dots"
    | "hearts"
    | "diamonds"
    | "none";

export interface SetkaWallpaperPreset {
    id: string;
    name: string;
    emoji: string;
    baseColor: string;
    accentColor: string;
    isDark: boolean;
    pattern?: SetkaWallpaperPattern;
    angle?: number;
    custom?: boolean;
}

export const SETKA_WALLPAPER_PATTERNS: { id: SetkaWallpaperPattern; label: string; emoji: string }[] = [
    { id: "setka", label: "Иконки", emoji: "💬" },
    { id: "topo", label: "Топография", emoji: "🗺️" },
    { id: "lines", label: "Линии", emoji: "📐" },
    { id: "waves", label: "Волны", emoji: "〰️" },
    { id: "grid", label: "Сетка", emoji: "🕸️" },
    { id: "hex", label: "Соты", emoji: "⬡" },
    { id: "circuit", label: "Вектор", emoji: "⚡" },
    { id: "snow", label: "Снег", emoji: "❄️" },
    { id: "stars", label: "Звёзды", emoji: "✨" },
    { id: "geo", label: "Фигуры", emoji: "💠" },
    { id: "dots", label: "Точки", emoji: "🫧" },
    { id: "hearts", label: "Сердца", emoji: "💜" },
    { id: "diamonds", label: "Ромбы", emoji: "♦️" },
    { id: "none", label: "Чистый", emoji: "◻️" },
];

export const SETKA_WALLPAPER_ANGLES = [-30, -15, 0, 15, 30, 45] as const;

export const SETKA_WALLPAPER_PRESETS: SetkaWallpaperPreset[] = [
    { id: "midnight", name: "Космос", emoji: "🌌", baseColor: "#110d24", accentColor: "#7c5cff", isDark: true, pattern: "stars", angle: 0 },
    { id: "topo", name: "Топография", emoji: "🗺️", baseColor: "#0e1124", accentColor: "#8b5cf6", isDark: true, pattern: "topo", angle: 0 },
    { id: "aurora", name: "Океан", emoji: "🌊", baseColor: "#0b192c", accentColor: "#38bdf8", isDark: true, pattern: "waves", angle: -15 },
    { id: "emerald", name: "Хвоя", emoji: "🌲", baseColor: "#0a1f1a", accentColor: "#10b981", isDark: true, pattern: "setka", angle: 0 },
    { id: "sunset", name: "Закат", emoji: "🌅", baseColor: "#241022", accentColor: "#f43f5e", isDark: true, pattern: "geo", angle: 15 },
    { id: "winter", name: "Зима", emoji: "❄️", baseColor: "#0e1b33", accentColor: "#60a5fa", isDark: true, pattern: "snow", angle: 15 },
    { id: "lavender", name: "Лаванда", emoji: "🌸", baseColor: "#efeaff", accentColor: "#7c5cff", isDark: false, pattern: "hearts", angle: -15 },
];

export function toSetkaGradientWallpaperStyle(
    preset: Pick<SetkaWallpaperPreset, "baseColor" | "accentColor" | "isDark" | "pattern" | "angle">,
): SetkaWallpaperStyle {
    return `${GRADIENT_PREFIX}${preset.baseColor},${preset.accentColor},${preset.isDark ? "dark" : "light"},${preset.pattern ?? "setka"},${preset.angle ?? 0}`;
}

export function getSavedWallpaperPresets(): SetkaWallpaperPreset[] {
    return readJson<SetkaWallpaperPreset[]>(STORAGE_SAVED_PRESETS, []);
}

export function saveCustomWallpaperPreset(
    name: string,
    baseColor: string,
    accentColor: string,
    isDark: boolean,
    pattern: SetkaWallpaperPattern = "setka",
    emoji = "🎨",
    angle = 0,
): SetkaWallpaperPreset {
    const list = getSavedWallpaperPresets();
    const preset: SetkaWallpaperPreset = {
        id: `user-${Date.now().toString(36)}`,
        name: name.trim() || "Моя тема",
        emoji,
        baseColor,
        accentColor,
        isDark,
        pattern,
        angle,
        custom: true,
    };
    writeJson(STORAGE_SAVED_PRESETS, [preset, ...list]);
    notifySetkaWallpaperChange();
    return preset;
}

export function deleteCustomWallpaperPreset(id: string): void {
    const list = getSavedWallpaperPresets().filter((p) => p.id !== id);
    writeJson(STORAGE_SAVED_PRESETS, list);
    notifySetkaWallpaperChange();
}

// Transparent SVG icon pattern used as the middle layer of Setka 3-layer Telegram-style wallpapers.
const SETKA_SVG_PATTERN_DARK =
    "data:image/svg+xml," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" fill="none" stroke="rgba(255,255,255,0.085)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
            `<path d="M26 32c0-7 6-12 14-12s14 5 14 12-6 12-14 12c-2 0-4-.4-6-1l-7 3 2-6c-2-2-3-5-3-8z"/>` +
            `<path d="M128 28l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>` +
            `<path d="M84 74c-4-5-12-4-15 1-2 4-1 9 3 13l12 10 12-10c4-4 5-9 3-13-3-5-11-6-15-1z"/>` +
            `<circle cx="144" cy="112" r="10"/><path d="M144 102v20M134 112h20"/>` +
            `<rect x="24" y="118" width="22" height="16" rx="4"/><path d="M29 118v-4a6 6 0 0 1 12 0v4"/>` +
            `<path d="M90 144l10-18 10 18-10-4z"/>` +
            `</svg>`,
    );

const SETKA_SVG_PATTERN_LIGHT =
    "data:image/svg+xml," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" fill="none" stroke="rgba(88,60,160,0.09)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">` +
            `<path d="M26 32c0-7 6-12 14-12s14 5 14 12-6 12-14 12c-2 0-4-.4-6-1l-7 3 2-6c-2-2-3-5-3-8z"/>` +
            `<path d="M128 28l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>` +
            `<path d="M84 74c-4-5-12-4-15 1-2 4-1 9 3 13l12 10 12-10c4-4 5-9 3-13-3-5-11-6-15-1z"/>` +
            `<circle cx="144" cy="112" r="10"/><path d="M144 102v20M134 112h20"/>` +
            `<rect x="24" y="118" width="22" height="16" rx="4"/><path d="M29 118v-4a6 6 0 0 1 12 0v4"/>` +
            `<path d="M90 144l10-18 10 18-10-4z"/>` +
            `</svg>`,
    );

const SETKA_PATTERN_PATHS =
    `<path d="M26 32c0-7 6-12 14-12s14 5 14 12-6 12-14 12c-2 0-4-.4-6-1l-7 3 2-6c-2-2-3-5-3-8z"/>` +
    `<path d="M128 28l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>` +
    `<path d="M84 74c-4-5-12-4-15 1-2 4-1 9 3 13l12 10 12-10c4-4 5-9 3-13-3-5-11-6-15-1z"/>` +
    `<circle cx="144" cy="112" r="10"/><path d="M144 102v20M134 112h20"/>` +
    `<rect x="24" y="118" width="22" height="16" rx="4"/><path d="M29 118v-4a6 6 0 0 1 12 0v4"/>` +
    `<path d="M90 144l10-18 10 18-10-4z"/>`;

export function getSetkaPatternDataUrl(
    pattern: SetkaWallpaperPattern,
    isDark: boolean,
    angle = 0,
): string | undefined {
    if (pattern === "none") return undefined;
    if (pattern === "setka" && angle === 0) return isDark ? SETKA_SVG_PATTERN_DARK : SETKA_SVG_PATTERN_LIGHT;
    const stroke = isDark ? "rgba(255,255,255,0.09)" : "rgba(88,60,160,0.095)";
    let body = "";
    if (pattern === "setka") {
        body = SETKA_PATTERN_PATHS;
    } else if (pattern === "topo") {
        // Seamless contour lines matching on 0/180 edges
        body =
            `<path d="M0 32 C38 14, 72 52, 114 34 C146 20, 162 18, 180 32"/>` +
            `<path d="M0 74 C36 52, 68 96, 110 72 C142 54, 160 60, 180 74"/>` +
            `<path d="M0 118 C42 138, 86 98, 126 122 C152 136, 166 130, 180 118"/>` +
            `<path d="M0 158 C36 142, 78 174, 120 152 C148 138, 164 148, 180 158"/>` +
            `<path d="M38 16 C64 4, 96 22, 84 44 C72 64, 34 52, 24 34 C18 24, 24 22, 38 16 Z"/>` +
            `<path d="M126 88 C148 76, 170 94, 158 112 C146 130, 114 120, 110 104 C108 94, 116 92, 126 88 Z"/>`;
    } else if (pattern === "snow") {
        body =
            `<path d="M40 20v36M22 38h36M27 25l26 26M53 25L27 51"/>` +
            `<path d="M130 96v28M116 110h28M120 100l20 20M140 100l-20 20"/>` +
            `<circle cx="135" cy="36" r="2.5"/><circle cx="38" cy="138" r="2.5"/><circle cx="90" cy="72" r="2"/>`;
    } else if (pattern === "geo") {
        body =
            `<polygon points="45,18 68,45 45,72 22,45"/>` +
            `<polygon points="135,108 156,135 135,162 114,135"/>` +
            `<circle cx="135" cy="42" r="10"/><circle cx="45" cy="135" r="8"/>`;
    } else if (pattern === "waves") {
        body =
            `<path d="M0 35q45-20 90 0t90 0"/>` +
            `<path d="M0 95q45-20 90 0t90 0"/>` +
            `<path d="M0 155q45-20 90 0t90 0"/>`;
    } else if (pattern === "stars") {
        body =
            `<path d="M40 24l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/>` +
            `<path d="M132 104l5 12 12 5-12 5-5 12-5-12-12-5 12-5z"/>` +
            `<circle cx="136" cy="36" r="3"/><circle cx="46" cy="136" r="2.5"/><circle cx="90" cy="84" r="2"/>`;
    } else if (pattern === "dots") {
        body =
            `<circle cx="30" cy="30" r="5"/><circle cx="90" cy="30" r="2.5"/><circle cx="150" cy="30" r="5"/>` +
            `<circle cx="60" cy="90" r="4"/><circle cx="120" cy="90" r="6"/>` +
            `<circle cx="30" cy="150" r="2.5"/><circle cx="90" cy="150" r="5"/><circle cx="150" cy="150" r="3"/>`;
    } else if (pattern === "hearts") {
        body =
            `<path d="M44 42c-4-5-12-4-15 1-2 4-1 9 3 13l12 10 12-10c4-4 5-9 3-13-3-5-11-6-15-1z"/>` +
            `<path d="M134 114c-3-4-9-3-11 1-2 3-1 7 2 10l9 8 9-8c3-3 4-7 2-10-2-4-8-5-11-1z"/>` +
            `<circle cx="136" cy="40" r="2.5"/><circle cx="42" cy="138" r="2.5"/>`;
    } else if (pattern === "diamonds") {
        body =
            `<path d="M45 20l18 22-18 22-18-22z"/>` +
            `<path d="M135 104l16 20-16 20-16-20z"/>` +
            `<path d="M135 28l8 10-8 10-8-10z"/>` +
            `<path d="M45 122l8 10-8 10-8-10z"/>`;
    } else if (pattern === "lines") {
        body =
            `<path d="M0 30L180 30M0 90L180 90M0 150L180 150"/>` +
            `<path d="M30 0L30 180M150 0L150 180" stroke-opacity="0.45"/>`;
    } else if (pattern === "grid") {
        body =
            `<path d="M0 45H180M0 90H180M0 135H180M45 0V180M90 0V180M135 0V180"/>`;
    } else if (pattern === "hex") {
        body =
            `<polygon points="45,14 72,30 72,62 45,78 18,62 18,30"/>` +
            `<polygon points="135,102 162,118 162,150 135,166 108,150 108,118"/>` +
            `<polygon points="135,14 156,26 156,50 135,62 114,50 114,26" stroke-opacity="0.55"/>`;
    } else if (pattern === "circuit") {
        body =
            `<path d="M18 42h36l16 18h40"/><circle cx="114" cy="60" r="4"/>` +
            `<path d="M162 126h-42l-18-20H62"/><circle cx="58" cy="106" r="4"/>` +
            `<path d="M28 148h52l14-14"/><circle cx="96" cy="132" r="3"/>`;
    }
    const content = angle ? `<g transform="rotate(${angle} 90 90)">${body}</g>` : body;
    return (
        "data:image/svg+xml," +
        encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`,
        )
    );
}

export const SETKA_WALLPAPER_LIGHT_URL = SETKA_SVG_PATTERN_LIGHT;
export const SETKA_WALLPAPER_DARK_URL = SETKA_SVG_PATTERN_DARK;

export type SetkaWallpaperStyle = string;

export interface SetkaResolvedWallpaper {
    backgroundImage?: string;
    backgroundColor?: string;
    accentColor?: string;
    isDarkOverride?: boolean;
    blurPx: number;
}

const listeners = new Set<() => void>();

function readJson<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
}

function writeJson(key: string, value: unknown): void {
    localStorage.setItem(key, JSON.stringify(value));
}

export function subscribeSetkaWallpaper(listener: () => void): () => void {
    listeners.add(listener);
    const onStorage = (ev: StorageEvent): void => {
        if (!ev.key || ev.key.startsWith("setka.wallpaper")) {
            listener();
        }
    };
    window.addEventListener("storage", onStorage);
    return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
    };
}

export function notifySetkaWallpaperChange(): void {
    listeners.forEach((listener) => listener());
}

export function getSetkaDefaultWallpaper(): SetkaWallpaperStyle {
    return localStorage.getItem(STORAGE_DEFAULT) ?? SETKA_WALLPAPER_AUTO;
}

export function setSetkaDefaultWallpaper(style: SetkaWallpaperStyle): void {
    localStorage.setItem(STORAGE_DEFAULT, style);
    notifySetkaWallpaperChange();
}

export function getSetkaRoomWallpaper(roomId: string): SetkaWallpaperStyle | null {
    const map = readJson<Record<string, string>>(STORAGE_ROOMS, {});
    return map[roomId] ?? null;
}

export function setSetkaRoomWallpaper(roomId: string, style: SetkaWallpaperStyle | null): void {
    const map = readJson<Record<string, string>>(STORAGE_ROOMS, {});
    if (style) {
        map[roomId] = style;
    } else {
        delete map[roomId];
    }
    writeJson(STORAGE_ROOMS, map);
    notifySetkaWallpaperChange();
}

export function toSetkaCustomWallpaperStyle(imageId: string): SetkaWallpaperStyle {
    return `${CUSTOM_PREFIX}${imageId}`;
}

export function toSetkaColorWallpaperStyle(colorHex: string): SetkaWallpaperStyle {
    return `${COLOR_PREFIX}${colorHex}`;
}

export function getSetkaCustomWallpaperImageId(style: string | null | undefined): string | null {
    if (!style?.startsWith(CUSTOM_PREFIX)) return null;
    return style.slice(CUSTOM_PREFIX.length) || null;
}

export async function getSetkaWallpaperImageUrl(imageId: string): Promise<string | null> {
    return getSetkaWallpaperImageObjectUrl(imageId);
}

export function getSetkaColorWallpaperHex(style: string | null | undefined): string | null {
    if (!style?.startsWith(COLOR_PREFIX)) return null;
    return style.slice(COLOR_PREFIX.length) || null;
}

export function resolveSetkaWallpaperStyle(
    style: SetkaWallpaperStyle | null | undefined,
    isDarkTheme: boolean,
    customImageUrl?: string | null,
): SetkaResolvedWallpaper {
    const resolved = style ?? SETKA_WALLPAPER_AUTO;
    const blurPx = 0;

    if (resolved === SETKA_WALLPAPER_AUTO) {
        return {
            backgroundImage: isDarkTheme ? SETKA_WALLPAPER_DARK_URL : SETKA_WALLPAPER_LIGHT_URL,
            blurPx,
        };
    }
    if (resolved === SETKA_WALLPAPER_LIGHT) {
        return { backgroundImage: SETKA_WALLPAPER_LIGHT_URL, blurPx };
    }
    if (resolved === SETKA_WALLPAPER_DARK) {
        return { backgroundImage: SETKA_WALLPAPER_DARK_URL, blurPx };
    }

    if (resolved.startsWith(GRADIENT_PREFIX)) {
        const [baseColor = "#110d24", accentColor = "#7c5cff", tone = "dark", pat = "setka", angleRaw = "0"] = resolved
            .slice(GRADIENT_PREFIX.length)
            .split(",");
        const dark = tone !== "light";
        const pattern = (pat as SetkaWallpaperPattern) || "setka";
        const angle = Number(angleRaw) || 0;
        return {
            backgroundImage: getSetkaPatternDataUrl(pattern, dark, angle),
            backgroundColor: baseColor,
            accentColor,
            isDarkOverride: dark,
            blurPx,
        };
    }

    const colorHex = getSetkaColorWallpaperHex(resolved);
    if (colorHex) {
        return { backgroundColor: colorHex.startsWith("#") ? colorHex : `#${colorHex}`, blurPx };
    }

    const imageId = getSetkaCustomWallpaperImageId(resolved);
    if (imageId && customImageUrl) {
        return { backgroundImage: customImageUrl, blurPx };
    }

    if (resolved.startsWith(IMAGE_PREFIX)) {
        return { backgroundImage: resolved.slice(IMAGE_PREFIX.length), blurPx };
    }

    return {
        backgroundImage: isDarkTheme ? SETKA_WALLPAPER_DARK_URL : SETKA_WALLPAPER_LIGHT_URL,
        blurPx,
    };
}

export function getSetkaPatternFromStyle(style: SetkaWallpaperStyle | null | undefined): SetkaWallpaperPattern {
    if (!style || !style.startsWith(GRADIENT_PREFIX)) return "setka";
    const parts = style.slice(GRADIENT_PREFIX.length).split(",");
    return (parts[3] as SetkaWallpaperPattern) || "setka";
}

export function getEffectiveSetkaWallpaper(
    roomId: string | null,
    isDarkTheme: boolean,
    customImageUrl?: string | null,
): SetkaResolvedWallpaper {
    const roomStyle = roomId ? getSetkaRoomWallpaper(roomId) : null;
    const style = roomStyle ?? getSetkaDefaultWallpaper();
    return resolveSetkaWallpaperStyle(style, isDarkTheme, customImageUrl);
}

export class SetkaWallpaperQuotaError extends Error {
    public constructor() {
        super("Wallpaper image is too large for local storage");
        this.name = "SetkaWallpaperQuotaError";
    }
}

export async function importSetkaWallpaperImage(file: File): Promise<SetkaWallpaperStyle> {
    const blob = await compressWallpaperFile(file);
    if (blob.size > 4 * 1024 * 1024) {
        throw new SetkaWallpaperQuotaError();
    }
    const imageId = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    try {
        await storeSetkaWallpaperImageBlob(imageId, blob);
    } catch {
        throw new SetkaWallpaperQuotaError();
    }
    return toSetkaCustomWallpaperStyle(imageId);
}
