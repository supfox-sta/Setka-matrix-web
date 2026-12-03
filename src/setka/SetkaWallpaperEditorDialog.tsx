/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useMemo, useRef, useState } from "react";

import BaseDialog from "../components/views/dialogs/BaseDialog";
import AccessibleButton from "../components/views/elements/AccessibleButton";
import { _t } from "../languageHandler";
import {
    getSetkaPatternDataUrl,
    importSetkaWallpaperImage,
    saveCustomWallpaperPreset,
    SETKA_WALLPAPER_ANGLES,
    SETKA_WALLPAPER_PATTERNS,
    SETKA_WALLPAPER_PRESETS,
    SetkaWallpaperQuotaError,
    toSetkaGradientWallpaperStyle,
    type SetkaWallpaperPattern,
} from "./setkaWallpaperStore";

interface Props {
    onApply: (style: string) => void;
    onFinished: () => void;
}

const EMOJI_CHOICES = ["🎨", "🌌", "❄️", "🔥", "🌿", "✨", "💜", "🌊"];

const SetkaWallpaperEditorDialog: React.FC<Props> = ({ onApply, onFinished }) => {
    const fileRef = useRef<HTMLInputElement>(null);
    const [baseColor, setBaseColor] = useState("#120e29");
    const [accentColor, setAccentColor] = useState("#7c5cff");
    const [pattern, setPattern] = useState<SetkaWallpaperPattern>("setka");
    const [angle, setAngle] = useState<number>(0);
    const [isDark, setIsDark] = useState(true);
    const [emoji, setEmoji] = useState("🎨");
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);

    const previewStyle = useMemo<React.CSSProperties>(() => {
        const patternUrl = getSetkaPatternDataUrl(pattern, isDark, angle);
        const topGradient = isDark
            ? `linear-gradient(145deg, ${accentColor}38 0%, rgba(12,9,26,0.28) 55%, rgba(56,189,248,0.14) 100%)`
            : `linear-gradient(145deg, ${accentColor}24 0%, rgba(255,255,255,0.24) 55%, rgba(56,189,248,0.12) 100%)`;
        const baseGradient = isDark
            ? `linear-gradient(160deg, ${baseColor} 0%, #191336 52%, #10192e 100%)`
            : `linear-gradient(160deg, ${baseColor} 0%, #f5f0ff 52%, #eaf4ff 100%)`;
        if (patternUrl) {
            return {
                backgroundImage: `${topGradient}, url("${patternUrl}"), ${baseGradient}`,
                backgroundSize: "cover, 160px 160px, cover",
                backgroundRepeat: "no-repeat, repeat, no-repeat",
            };
        }
        return {
            backgroundImage: `${topGradient}, ${baseGradient}`,
            backgroundSize: "cover, cover",
        };
    }, [accentColor, angle, baseColor, isDark, pattern]);

    const onSave = useCallback(() => {
        const created = saveCustomWallpaperPreset(name, baseColor, accentColor, isDark, pattern, emoji, angle);
        onApply(toSetkaGradientWallpaperStyle(created));
        onFinished();
    }, [accentColor, angle, baseColor, emoji, isDark, name, onApply, onFinished, pattern]);

    const onCustomFile = useCallback(
        async (ev: React.ChangeEvent<HTMLInputElement>) => {
            const file = ev.target.files?.[0];
            ev.target.value = "";
            if (!file) return;
            try {
                const customStyle = await importSetkaWallpaperImage(file);
                onApply(customStyle);
                onFinished();
            } catch (e) {
                setError(
                    e instanceof SetkaWallpaperQuotaError ? _t("setka|wallpaper|quota_error") : _t("common|error"),
                );
            }
        },
        [onApply, onFinished],
    );

    return (
        <BaseDialog
            className="mx_SetkaWallpaperEditorDialog"
            onFinished={onFinished}
            title="Редактор обоев"
            fixedWidth={false}
        >
            <div className="mx_SetkaWallpaperEditor">
                <div className="mx_SetkaWallpaperEditor_preview" style={previewStyle}>
                    <div className="mx_SetkaAppearancePreview_bubbleIn">Привет! Как тебе такие обои?</div>
                    <div
                        className="mx_SetkaAppearancePreview_bubbleOut"
                        style={{
                            background: `color-mix(in srgb, ${accentColor} 32%, rgb(24 18 48 / 74%))`,
                            borderColor: `color-mix(in srgb, ${accentColor} 48%, rgb(255 255 255 / 16%))`,
                        }}
                    >
                        Топ 🔥
                    </div>
                </div>

                {error && <p className="mx_SetkaWallpaperSettings_error">{error}</p>}

                <div className="mx_SetkaWallpaperEditor_section">
                    <span className="mx_SetkaWallpaperEditor_label">Узор</span>
                    <div className="mx_SetkaWallpaperEditor_chips">
                        {SETKA_WALLPAPER_PATTERNS.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                className={
                                    "mx_SetkaPreviewChip" + (pattern === p.id ? " mx_SetkaPreviewChip_active" : "")
                                }
                                onClick={() => setPattern(p.id)}
                            >
                                <span>{p.emoji}</span>
                                <span>{p.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {pattern !== "none" && (
                    <div className="mx_SetkaWallpaperEditor_section">
                        <span className="mx_SetkaWallpaperEditor_label">Наклон</span>
                        <div className="mx_SetkaWallpaperEditor_chips">
                            {SETKA_WALLPAPER_ANGLES.map((deg) => (
                                <button
                                    key={deg}
                                    type="button"
                                    className={
                                        "mx_SetkaPreviewChip" + (angle === deg ? " mx_SetkaPreviewChip_active" : "")
                                    }
                                    onClick={() => setAngle(deg)}
                                >
                                    {deg}°
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="mx_SetkaWallpaperEditor_section">
                    <span className="mx_SetkaWallpaperEditor_label">Палитра и цвета</span>
                    <div className="mx_SetkaWallpaperEditor_swatches">
                        {SETKA_WALLPAPER_PRESETS.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                className="mx_SetkaWallpaperEditor_swatch"
                                style={{ background: `linear-gradient(135deg, ${p.accentColor}, ${p.baseColor})` }}
                                title={p.name}
                                onClick={() => {
                                    setBaseColor(p.baseColor);
                                    setAccentColor(p.accentColor);
                                    setIsDark(p.isDark);
                                    if (p.pattern) setPattern(p.pattern);
                                    setAngle(p.angle ?? 0);
                                    setEmoji(p.emoji);
                                }}
                            />
                        ))}
                        <label className="mx_SetkaWallpaperEditor_colorChip" title="Цвет фона">
                            <span>Фон</span>
                            <input type="color" value={baseColor} onChange={(e) => setBaseColor(e.target.value)} />
                        </label>
                        <label className="mx_SetkaWallpaperEditor_colorChip" title="Цвет градиента">
                            <span>Градиент</span>
                            <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
                        </label>
                        <label className="mx_SetkaWallpaperEditor_toneChip">
                            <input
                                type="checkbox"
                                className="mx_SetkaAppearanceSettings_switch"
                                checked={isDark}
                                onChange={(e) => setIsDark(e.target.checked)}
                            />
                            <span>Тёмная база</span>
                        </label>
                    </div>
                </div>

                <div className="mx_SetkaWallpaperEditor_section">
                    <span className="mx_SetkaWallpaperEditor_label">Значок</span>
                    <div className="mx_SetkaWallpaperEditor_chips">
                        {EMOJI_CHOICES.map((em) => (
                            <button
                                key={em}
                                type="button"
                                className={"mx_SetkaPreviewChip" + (emoji === em ? " mx_SetkaPreviewChip_active" : "")}
                                onClick={() => setEmoji(em)}
                            >
                                {em}
                            </button>
                        ))}
                    </div>
                    <input
                        type="text"
                        className="mx_SetkaAppearanceSettings_hexInput"
                        placeholder="Название темы"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </div>

                <div className="mx_SetkaWallpaperCreator_actions">
                    <AccessibleButton kind="primary" onClick={onSave}>
                        Сохранить и применить
                    </AccessibleButton>
                    <AccessibleButton kind="secondary" onClick={() => fileRef.current?.click()}>
                        {_t("setka|wallpaper|custom")}
                    </AccessibleButton>
                </div>

                <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="mx_SetkaProfilePage_hiddenInput"
                    onChange={onCustomFile}
                />
            </div>
        </BaseDialog>
    );
};

export default SetkaWallpaperEditorDialog;
