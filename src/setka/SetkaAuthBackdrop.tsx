/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useEffect, useMemo, useState } from "react";

import {
    getSetkaDefaultWallpaper,
    getSetkaPatternFromStyle,
    resolveSetkaWallpaperStyle,
    SETKA_WALLPAPER_AUTO,
    type SetkaWallpaperPattern,
} from "./setkaWallpaperStore";
import { applySetkaAppearanceToDocument, readSetkaAppearance } from "./setkaAppearanceStore";
import SetkaInteractivePatternCanvas from "./SetkaInteractivePatternCanvas";
import SetkaNewYearOverlay from "./SetkaNewYearOverlay";

/**
 * Live patterned backdrop for Welcome / Login / Registration screens on Setka.
 * Uses user's saved wallpaper if set, or defaults to the Setka topography pattern.
 */
const SetkaAuthBackdrop: React.FC = () => {
    const [appearance] = useState(() => readSetkaAppearance());
    const storedStyle = useMemo(() => getSetkaDefaultWallpaper(), []);

    useEffect(() => {
        document.documentElement.dataset.setkaClient = "true";
        document.documentElement.dataset.setkaThemeTone = "dark";
        applySetkaAppearanceToDocument(appearance);
    }, [appearance]);

    const { pattern, bgStyle, isDark } = useMemo(() => {
        if (storedStyle !== SETKA_WALLPAPER_AUTO) {
            const resolved = resolveSetkaWallpaperStyle(storedStyle, true);
            const pat = getSetkaPatternFromStyle(storedStyle);
            const dark = resolved.isDarkOverride ?? true;
            const base = resolved.backgroundColor || "#0e1124";
            const accent = resolved.accentColor || "#7c5cff";
            const topGradient = `linear-gradient(145deg, color-mix(in srgb, ${accent} 24%, transparent) 0%, rgba(12, 9, 26, 0.3) 55%, rgba(56, 189, 248, 0.14) 100%)`;
            const baseGradient = `linear-gradient(160deg, ${base} 0%, #141132 55%, #0b162a 100%)`;
            const isSvg = resolved.backgroundImage?.startsWith("data:image/svg+xml");
            return {
                pattern: pat,
                isDark: dark,
                bgStyle:
                    resolved.backgroundImage && !isSvg
                        ? {
                              backgroundColor: base,
                              backgroundImage: `${topGradient}, url("${resolved.backgroundImage}"), ${baseGradient}`,
                              backgroundSize: "cover, cover, cover",
                              backgroundRepeat: "no-repeat",
                              backgroundPosition: "center",
                          }
                        : {
                              backgroundColor: base,
                              backgroundImage: `${topGradient}, ${baseGradient}`,
                              backgroundSize: "cover, cover",
                          },
            };
        }

        const pat: SetkaWallpaperPattern = "topo";
        const accent = appearance.accentColor || "#7c5cff";
        return {
            pattern: pat,
            isDark: true,
            bgStyle: {
                backgroundColor: "#0d0b1e",
                backgroundImage:
                    `radial-gradient(60% 55% at 18% 20%, color-mix(in srgb, ${accent} 28%, transparent), transparent 70%), ` +
                    `radial-gradient(50% 50% at 82% 80%, rgb(56 189 248 / 18%), transparent 70%), ` +
                    `linear-gradient(155deg, #0d0b1e 0%, #161133 52%, #0b182c 100%)`,
                backgroundSize: "cover, cover, cover",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "center",
            },
        };
    }, [appearance.accentColor, storedStyle]);

    return (
        <div className="mx_SetkaAuthBackdrop" aria-hidden="true">
            <div className="mx_SetkaWallpaperLayer mx_SetkaAuthBackdrop_layer" style={bgStyle} />
            <SetkaInteractivePatternCanvas pattern={pattern} isDark={isDark} />
            <SetkaNewYearOverlay />
        </div>
    );
};

export default SetkaAuthBackdrop;
