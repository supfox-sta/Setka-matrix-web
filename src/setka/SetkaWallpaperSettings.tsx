/*
Copyright 2026 Setka Matrix

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useEffect, useRef, useState } from "react";
import ImageIcon from "@vector-im/compound-design-tokens/assets/web/icons/image";

import Modal from "../Modal";
import SetkaWallpaperEditorDialog from "./SetkaWallpaperEditorDialog";
import {
    deleteCustomWallpaperPreset,
    getSavedWallpaperPresets,
    getSetkaDefaultWallpaper,
    getSetkaPatternDataUrl,
    importSetkaWallpaperImage,
    setSetkaDefaultWallpaper,
    SETKA_WALLPAPER_AUTO,
    SETKA_WALLPAPER_PRESETS,
    subscribeSetkaWallpaper,
    toSetkaGradientWallpaperStyle,
    type SetkaWallpaperPreset,
} from "./setkaWallpaperStore";

function presetCardStyle(preset: SetkaWallpaperPreset): React.CSSProperties {
    const patternUrl = getSetkaPatternDataUrl(preset.pattern ?? "setka", preset.isDark, preset.angle ?? 0);
    const top = `linear-gradient(145deg, ${preset.accentColor}44 0%, ${preset.baseColor} 78%)`;
    if (patternUrl) {
        return {
            backgroundImage: `url("${patternUrl}"), ${top}`,
            backgroundSize: "120px 120px, cover",
            backgroundRepeat: "repeat, no-repeat",
        };
    }
    return { background: top };
}

const SetkaWallpaperSettings: React.FC = () => {
    const fileRef = useRef<HTMLInputElement>(null);
    const [style, setStyle] = useState(() => getSetkaDefaultWallpaper());
    const [savedPresets, setSavedPresets] = useState(() => getSavedWallpaperPresets());

    useEffect(() => {
        return subscribeSetkaWallpaper(() => {
            setStyle(getSetkaDefaultWallpaper());
            setSavedPresets(getSavedWallpaperPresets());
        });
    }, []);

    const onSelect = useCallback((next: string) => {
        setSetkaDefaultWallpaper(next);
        setStyle(next);
    }, []);

    const onPhotoPicked = useCallback(
        async (ev: React.ChangeEvent<HTMLInputElement>) => {
            const file = ev.target.files?.[0];
            ev.target.value = "";
            if (!file) return;
            try {
                const customStyle = await importSetkaWallpaperImage(file);
                onSelect(customStyle);
            } catch {
                // ignore quota/invalid image errors
            }
        },
        [onSelect],
    );

    const openEditor = useCallback(() => {
        Modal.createDialog(
            SetkaWallpaperEditorDialog,
            { onApply: onSelect },
            "mx_SetkaWallpaperEditorDialog_modal",
        );
    }, [onSelect]);

    const allPresets = [...savedPresets, ...SETKA_WALLPAPER_PRESETS];

    return (
        <div className="mx_SetkaWallpaperSettings">
            <div className="mx_SetkaWallpaperRow">
                <button
                    type="button"
                    title="По умолчанию"
                    className={
                        "mx_SetkaWallpaperVCard" +
                        (style === SETKA_WALLPAPER_AUTO ? " mx_SetkaWallpaperVCard_active" : "")
                    }
                    style={{ background: "linear-gradient(145deg, #7c5cff44 0%, #110d24 75%)" }}
                    onClick={() => onSelect(SETKA_WALLPAPER_AUTO)}
                >
                    <span className="mx_SetkaWallpaperVCard_emoji">✨</span>
                </button>

                {allPresets.map((preset) => {
                    const presetStyle = toSetkaGradientWallpaperStyle(preset);
                    const active = style === presetStyle;
                    return (
                        <div key={preset.id} className="mx_SetkaWallpaperVCardWrap">
                            <button
                                type="button"
                                title={preset.name}
                                className={
                                    "mx_SetkaWallpaperVCard" + (active ? " mx_SetkaWallpaperVCard_active" : "")
                                }
                                style={presetCardStyle(preset)}
                                onClick={() => onSelect(presetStyle)}
                            >
                                <span className="mx_SetkaWallpaperVCard_emoji">{preset.emoji || "🎨"}</span>
                            </button>
                            {preset.custom && (
                                <button
                                    type="button"
                                    className="mx_SetkaWallpaperCard_delete"
                                    onClick={() => deleteCustomWallpaperPreset(preset.id)}
                                    aria-label="Удалить тему"
                                    title="Удалить тему"
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    );
                })}

                <button
                    type="button"
                    title="Создать обои"
                    className="mx_SetkaWallpaperVCard mx_SetkaWallpaperVCard_add"
                    onClick={openEditor}
                >
                    <span className="mx_SetkaWallpaperVCard_plus">+</span>
                </button>

                <button
                    type="button"
                    title="Поставить фото"
                    aria-label="Поставить фото"
                    className="mx_SetkaWallpaperVCard mx_SetkaWallpaperVCard_photo"
                    onClick={() => fileRef.current?.click()}
                >
                    <ImageIcon width={24} height={24} aria-hidden="true" />
                </button>

                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="mx_SetkaProfilePage_hiddenInput"
                    onChange={onPhotoPicked}
                />
            </div>
        </div>
    );
};

export default SetkaWallpaperSettings;
