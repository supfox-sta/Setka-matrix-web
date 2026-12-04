/*
Copyright 2026 Setka Matrix

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type MatrixClient } from "matrix-js-sdk/src/matrix";

import { useTheme } from "../hooks/useTheme";
import {
    getEffectiveSetkaWallpaper,
    getSetkaCustomWallpaperImageId,
    getSetkaPatternFromStyle,
    getSetkaRoomWallpaper,
    getSetkaDefaultWallpaper,
    subscribeSetkaWallpaper,
    type SetkaWallpaperPattern,
} from "./setkaWallpaperStore";
import { getSetkaWallpaperImageObjectUrl } from "./setkaWallpaperImageDb";
import { isSetkaHomeserver } from "./SetkaConfig";
import { applySetkaAppearanceToDocument, readSetkaAppearance, subscribeSetkaAppearance } from "./setkaAppearanceStore";
import SetkaNewYearOverlay from "./SetkaNewYearOverlay";
import SetkaOnboardingTour from "./SetkaOnboardingTour";
import SetkaInteractivePatternCanvas from "./SetkaInteractivePatternCanvas";

interface Props {
    client: MatrixClient;
    currentRoomId: string | null;
}

interface WallpaperCssSpec {
    backgroundImage: string;
    backgroundColor: string;
    backgroundSize: string;
    backgroundPosition: string;
    backgroundRepeat: string;
}

function buildWallpaperCssSpec(
    wallpaper: { backgroundImage?: string; backgroundColor?: string; accentColor?: string; isDarkOverride?: boolean } | null,
    isDarkTheme = true,
    omitSvgPattern = false,
): WallpaperCssSpec | null {
    if (!wallpaper?.backgroundImage && !wallpaper?.backgroundColor) {
        return null;
    }
    const dark = wallpaper?.isDarkOverride ?? isDarkTheme;
    const baseColor = wallpaper?.backgroundColor || (dark ? "#110d24" : "#efeaff");
    const accent = wallpaper?.accentColor || "#7c5cff";
    const topGradient = dark
        ? `linear-gradient(145deg, color-mix(in srgb, ${accent} 22%, transparent) 0%, rgba(12, 9, 26, 0.28) 55%, rgba(56, 189, 248, 0.14) 100%)`
        : `linear-gradient(145deg, color-mix(in srgb, ${accent} 14%, transparent) 0%, rgba(255, 255, 255, 0.22) 55%, rgba(56, 189, 248, 0.10) 100%)`;
    const baseGradient = dark
        ? `linear-gradient(160deg, ${baseColor} 0%, color-mix(in srgb, ${baseColor} 78%, #1e1640) 52%, color-mix(in srgb, ${baseColor} 82%, #0c1c36) 100%)`
        : `linear-gradient(160deg, ${baseColor} 0%, #f5f0ff 52%, #eaf4ff 100%)`;

    if (wallpaper.backgroundImage) {
        const isSvgPattern = wallpaper.backgroundImage.startsWith("data:image/svg+xml");
        if (isSvgPattern && omitSvgPattern) {
            return {
                backgroundColor: baseColor,
                backgroundImage: `${topGradient}, ${baseGradient}`,
                backgroundSize: "cover, cover",
                backgroundPosition: "center, center",
                backgroundRepeat: "no-repeat",
            };
        }
        return {
            backgroundColor: baseColor,
            backgroundImage: `${topGradient}, url("${wallpaper.backgroundImage}"), ${baseGradient}`,
            backgroundSize: isSvgPattern ? "cover, 180px 180px, cover" : "cover, cover, cover",
            backgroundPosition: "center, center, center",
            backgroundRepeat: isSvgPattern ? "no-repeat, repeat, no-repeat" : "no-repeat",
        };
    }

    return {
        backgroundColor: baseColor,
        backgroundImage: `${topGradient}, ${baseGradient}`,
        backgroundSize: "cover, cover",
        backgroundPosition: "center, center",
        backgroundRepeat: "no-repeat",
    };
}

function applyWallpaperStyles(
    wallpaper: { backgroundImage?: string; backgroundColor?: string; accentColor?: string; isDarkOverride?: boolean } | null,
    isDarkTheme = true,
    omitSvgPattern = false,
): WallpaperCssSpec | null {
    const root = document.documentElement;
    const body = document.body;
    const spec = buildWallpaperCssSpec(wallpaper, isDarkTheme, omitSvgPattern);

    if (spec) {
        root.style.setProperty("--setka-wallpaper-image", spec.backgroundImage);
        root.style.setProperty("--setka-wallpaper-color", spec.backgroundColor);
        root.style.setProperty("--setka-wallpaper-size", spec.backgroundSize);
        root.style.setProperty("--setka-wallpaper-repeat", spec.backgroundRepeat);
        root.style.backgroundImage = spec.backgroundImage;
        root.style.backgroundSize = spec.backgroundSize;
        root.style.backgroundPosition = spec.backgroundPosition;
        root.style.backgroundAttachment = "scroll";
        root.style.backgroundRepeat = spec.backgroundRepeat;
        root.style.backgroundColor = spec.backgroundColor;
    } else {
        root.style.removeProperty("--setka-wallpaper-image");
        root.style.removeProperty("--setka-wallpaper-color");
        root.style.removeProperty("--setka-wallpaper-size");
        root.style.removeProperty("--setka-wallpaper-repeat");
        root.style.backgroundImage = "";
        root.style.backgroundSize = "";
        root.style.backgroundPosition = "";
        root.style.backgroundAttachment = "";
        root.style.backgroundRepeat = "";
        root.style.backgroundColor = "";
    }

    root.dataset.setkaWallpaper = spec ? "on" : "off";

    if (body) {
        body.style.backgroundColor = "transparent";
        body.style.backgroundImage = "none";
    }

    return spec;
}

const GLASS_GLOW_SELECTOR = [
    ".mx_RoomHeader",
    ".mx_MessageComposer_wrapper",
    ".mx_LeftPanel_container",
    ".mx_LeftPanel",
    ".mx_SpacePanel",
    ".mx_RightPanel",
    ".mx_BaseCard",
    ".mx_EventTile[data-layout=\"bubble\"]:not(.mx_EventTile_info) .mx_EventTile_line",
    ".mx_Dialog",
    ".mx_SetkaUserMenu_container",
    ".mx_SetkaCallCollapseBtn",
    ".mx_SetkaWallpaperVCard",
    ".mx_SetkaPreviewChip",
    ".mx_SetkaCard",
    ".mx_SetkaAppearancePreview",
].join(", ");

const SetkaWallpaperHost: React.FC<Props> = ({ client, currentRoomId }) => {
    const themeState = useTheme();
    const enabled = isSetkaHomeserver(client);
    const isDarkTheme = themeState.theme.includes("dark");
    const [revision, setRevision] = useState(0);
    const [cursorGlow, setCursorGlow] = useState(() => readSetkaAppearance().cursorGlow !== false);
    const [wallpaperMouseMode, setWallpaperMouseMode] = useState(
        () => readSetkaAppearance().wallpaperMouseMode ?? "canvas",
    );
    const [customImageState, setCustomImageState] = useState<{ imageId: string | null; url: string | null }>({
        imageId: null,
        url: null,
    });

    useLayoutEffect(() => {
        document.documentElement.dataset.setkaClient = enabled ? "true" : "false";
        document.documentElement.dataset.setkaThemeTone = enabled ? (isDarkTheme ? "dark" : "light") : "";
        if (enabled) {
            applySetkaAppearanceToDocument(readSetkaAppearance());
        }
    }, [enabled, isDarkTheme]);

    useEffect(() => {
        return () => {
            delete document.documentElement.dataset.setkaClient;
            delete document.documentElement.dataset.setkaThemeTone;
            applyWallpaperStyles(null);
        };
    }, []);

    useEffect(() => {
        if (!enabled) return;
        return subscribeSetkaAppearance((next) => {
            setCursorGlow(next.cursorGlow !== false);
            setWallpaperMouseMode(next.wallpaperMouseMode ?? "canvas");
        });
    }, [enabled]);

    useEffect(() => {
        if (!enabled || !cursorGlow) return;
        let rafId = 0;
        let lastEl: HTMLElement | null = null;
        let lastX = 0;
        let lastY = 0;

        const clearGlow = (): void => {
            if (lastEl) {
                lastEl.classList.remove("mx_SetkaGlassGlow_active");
                lastEl = null;
            }
        };

        const flush = (): void => {
            rafId = 0;
            const target = document.elementFromPoint(lastX, lastY) as HTMLElement | null;
            const glass = (target?.closest(GLASS_GLOW_SELECTOR) as HTMLElement | null) ?? null;
            if (lastEl && lastEl !== glass) {
                lastEl.classList.remove("mx_SetkaGlassGlow_active");
            }
            if (glass) {
                const rect = glass.getBoundingClientRect();
                glass.style.setProperty("--setka-glow-x", `${Math.round(lastX - rect.left)}px`);
                glass.style.setProperty("--setka-glow-y", `${Math.round(lastY - rect.top)}px`);
                glass.classList.add("mx_SetkaGlassGlow_active");
            }
            lastEl = glass;
        };

        const onPointerMove = (ev: PointerEvent): void => {
            lastX = ev.clientX;
            lastY = ev.clientY;
            if (!rafId) {
                rafId = window.requestAnimationFrame(flush);
            }
        };

        document.addEventListener("pointermove", onPointerMove, { passive: true });
        document.addEventListener("pointerleave", clearGlow, { passive: true });
        return () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            document.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("pointerleave", clearGlow);
            clearGlow();
        };
    }, [enabled, cursorGlow]);

    useEffect(() => {
        if (!enabled) return;
        return subscribeSetkaWallpaper(() => setRevision((v) => v + 1));
    }, [enabled]);

    const activeStyle = useMemo(() => {
        if (!enabled) return null;
        const roomStyle = currentRoomId ? getSetkaRoomWallpaper(currentRoomId) : null;
        return roomStyle ?? getSetkaDefaultWallpaper();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, currentRoomId, revision]);

    const imageId = useMemo(() => getSetkaCustomWallpaperImageId(activeStyle), [activeStyle]);

    useEffect(() => {
        if (!enabled || !imageId) {
            setCustomImageState({ imageId: null, url: null });
            return;
        }
        let cancelled = false;
        (async () => {
            const url = await getSetkaWallpaperImageObjectUrl(imageId);
            if (!cancelled) setCustomImageState({ imageId, url });
        })();
        return () => {
            cancelled = true;
        };
    }, [enabled, imageId, revision]);

    const customImageUrl = imageId && customImageState.imageId === imageId ? customImageState.url : null;
    const isCustomImagePending = Boolean(imageId && customImageState.imageId !== imageId);

    const wallpaper = useMemo(() => {
        if (!enabled) return null;
        return getEffectiveSetkaWallpaper(currentRoomId, isDarkTheme, customImageUrl);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled, currentRoomId, isDarkTheme, customImageUrl, revision]);

    const patternKind = useMemo<SetkaWallpaperPattern>(
        () => getSetkaPatternFromStyle(activeStyle),
        [activeStyle],
    );

    const patternAnimClass = useMemo(() => {
        if (patternKind === "snow") return "mx_SetkaWallpaperLayer_animSnow";
        if (patternKind === "waves" || patternKind === "lines") return "mx_SetkaWallpaperLayer_animWaves";
        if (patternKind === "stars" || patternKind === "dots" || patternKind === "hearts") {
            return "mx_SetkaWallpaperLayer_animStars";
        }
        if (patternKind === "geo" || patternKind === "diamonds" || patternKind === "hex" || patternKind === "circuit") {
            return "mx_SetkaWallpaperLayer_animGeo";
        }
        return "mx_SetkaWallpaperLayer_animSetka";
    }, [patternKind]);

    const layerSeqRef = useRef(0);
    const [activeLayer, setActiveLayer] = useState<{ id: number; sig: string; spec: WallpaperCssSpec } | null>(null);
    const [exitingLayer, setExitingLayer] = useState<{ id: number; spec: WallpaperCssSpec } | null>(null);

    useEffect(() => {
        if (!enabled) {
            applyWallpaperStyles(null);
            setActiveLayer(null);
            setExitingLayer(null);
            return;
        }
        // Avoid flashing default remote wallpaper while an IndexedDB custom image is resolving.
        if (isCustomImagePending) {
            return;
        }
        const omitSvg = wallpaperMouseMode === "canvas" && patternKind !== "none";
        const spec = applyWallpaperStyles(wallpaper, isDarkTheme, omitSvg);
        if (!spec) {
            setActiveLayer(null);
            return;
        }
        const sig = `${spec.backgroundColor}|${spec.backgroundImage}|${omitSvg ? "canvas" : "svg"}`;
        setActiveLayer((prev) => {
            if (prev?.sig === sig) return prev;
            if (prev) {
                setExitingLayer({ id: prev.id, spec: prev.spec });
            }
            layerSeqRef.current += 1;
            return { id: layerSeqRef.current, sig, spec };
        });
    }, [enabled, wallpaper, isCustomImagePending, isDarkTheme, wallpaperMouseMode, patternKind]);

    useEffect(() => {
        if (!exitingLayer) return;
        const timer = window.setTimeout(() => setExitingLayer(null), 520);
        return () => window.clearTimeout(timer);
    }, [exitingLayer]);

    if (!enabled) return null;

    return (
        <>
            <div className="mx_SetkaWallpaperBackdrop" aria-hidden="true">
                {exitingLayer && (
                    <div
                        key={`exit-${exitingLayer.id}`}
                        className="mx_SetkaWallpaperLayer mx_SetkaWallpaperLayer_exit"
                        style={exitingLayer.spec}
                    />
                )}
                {activeLayer && (
                    <div
                        key={`active-${activeLayer.id}`}
                        className={
                            "mx_SetkaWallpaperLayer " +
                            patternAnimClass +
                            (exitingLayer ? " mx_SetkaWallpaperLayer_enter" : "")
                        }
                        style={activeLayer.spec}
                    />
                )}
                {wallpaperMouseMode === "canvas" && (
                    <SetkaInteractivePatternCanvas
                        pattern={patternKind}
                        isDark={wallpaper?.isDarkOverride ?? isDarkTheme}
                        accentColor={wallpaper?.accentColor}
                    />
                )}
            </div>
            <SetkaNewYearOverlay />
            <SetkaOnboardingTour />
        </>
    );
};

export default SetkaWallpaperHost;
