/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useEffect, useState } from "react";

import { _t } from "../languageHandler";
import AccessibleButton from "../components/views/elements/AccessibleButton";
import {
    readSetkaAppearance,
    SETKA_APPEARANCE_DEFAULTS,
    SETKA_INTERFACE_PRESETS,
    setkaAppearanceStore,
    SETKA_APPEARANCE_CHANGED,
    type SetkaAppearanceSettings as SetkaAppearanceState,
    type SetkaWallpaperMouseMode,
} from "./setkaAppearanceStore";
import { isSetkaSnowEnabled, setSetkaSnowEnabled } from "./SetkaNewYearOverlay";

const ACCENT_PRESETS = ["#e53935", "#7c5cff", "#ff6b9d", "#00bcd4", "#ffb300", "#ffffff"];

interface ColorPickerRowProps {
    label: string;
    hexLabel: string;
    value: string;
    presets: readonly string[];
    onChange: (color: string) => void;
}

const ColorPickerRow: React.FC<ColorPickerRowProps> = ({ label, hexLabel, value, presets, onChange }) => (
    <div className="mx_SetkaAppearanceSettings_colorRow">
        <span className="mx_SetkaAppearanceSettings_colorLabel">{label}</span>
        <div className="mx_SetkaAppearanceSettings_presets">
            {presets.map((color) => (
                <AccessibleButton
                    key={color}
                    className={
                        "mx_SetkaAppearanceSettings_swatch" +
                        (value.toLowerCase() === color ? " mx_SetkaAppearanceSettings_swatch_active" : "")
                    }
                    style={{ backgroundColor: color }}
                    onClick={() => onChange(color)}
                    aria-label={color}
                />
            ))}
            <label className="mx_SetkaAppearanceSettings_colorPlus" title={hexLabel} aria-label={hexLabel}>
                <span aria-hidden="true">+</span>
                <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#7c5cff"}
                    onChange={(e) => onChange(e.target.value)}
                />
            </label>
        </div>
    </div>
);

const SetkaAppearanceSettings: React.FC = () => {
    const [settings, setSettings] = useState<SetkaAppearanceState>(() => readSetkaAppearance());
    const [snowEnabled, setSnowEnabled] = useState<boolean>(() => isSetkaSnowEnabled());

    useEffect(() => {
        const onChange = (): void => setSettings(readSetkaAppearance());
        setkaAppearanceStore.on(SETKA_APPEARANCE_CHANGED, onChange);
        return () => setkaAppearanceStore.off(SETKA_APPEARANCE_CHANGED, onChange);
    }, []);

    const persist = useCallback((next: SetkaAppearanceState) => {
        setSettings(next);
        setkaAppearanceStore.setSettings(next);
    }, []);

    const onGlassOpacity = useCallback(
        (event: React.ChangeEvent<HTMLInputElement>) => {
            persist({ ...settings, glassOpacity: Number(event.target.value) });
        },
        [persist, settings],
    );

    const onBlurPx = useCallback(
        (event: React.ChangeEvent<HTMLInputElement>) => {
            persist({ ...settings, blurPx: Number(event.target.value) });
        },
        [persist, settings],
    );

    const onInterfaceColor = useCallback(
        (color: string) => {
            persist({ ...settings, interfaceColor: color });
        },
        [persist, settings],
    );

    const onAccentColor = useCallback(
        (color: string) => {
            persist({ ...settings, accentColor: color });
        },
        [persist, settings],
    );

    const onReset = useCallback(() => {
        persist({ ...SETKA_APPEARANCE_DEFAULTS });
    }, [persist]);

    const onGlassEnabled = useCallback(
        (enabled: boolean) => {
            persist({ ...settings, glassEnabled: enabled });
        },
        [persist, settings],
    );

    const onCursorGlow = useCallback(
        (enabled: boolean) => {
            persist({ ...settings, cursorGlow: enabled });
        },
        [persist, settings],
    );

    const onWallpaperMouseMode = useCallback(
        (mode: SetkaWallpaperMouseMode) => {
            persist({ ...settings, wallpaperMouseMode: mode });
        },
        [persist, settings],
    );

    return (
        <div className="mx_SetkaAppearanceSettings">
            <p className="mx_SetkaAppearanceSettings_hint">{_t("setka|appearance|hint")}</p>

            <div className="mx_SetkaAppearancePreview">
                <div className="mx_SetkaAppearancePreview_bubbles">
                    <div className="mx_SetkaAppearancePreview_bubbleIn">
                        Привет! Как тебе новые обои и стекло?
                    </div>
                    <div
                        className="mx_SetkaAppearancePreview_bubbleOut"
                        style={{
                            background: `color-mix(in srgb, ${settings.accentColor} 28%, rgb(30 24 58 / 72%))`,
                            borderColor: `color-mix(in srgb, ${settings.accentColor} 45%, rgb(255 255 255 / 16%))`,
                        }}
                    >
                        Выглядит супер ✨
                    </div>
                    <div
                        className="mx_SetkaAppearancePreview_voice"
                        style={{
                            background: `color-mix(in srgb, ${settings.accentColor} 24%, rgb(30 24 58 / 72%))`,
                            borderColor: `color-mix(in srgb, ${settings.accentColor} 42%, rgb(255 255 255 / 16%))`,
                        }}
                    >
                        <span
                            className="mx_SetkaAppearancePreview_voicePlay"
                            style={{ backgroundColor: settings.accentColor }}
                            aria-hidden="true"
                        >
                            ▶
                        </span>
                        <span className="mx_SetkaAppearancePreview_voiceWave" aria-hidden="true">
                            {[40, 80, 55, 95, 70, 45, 88, 60, 100, 65, 50, 78, 42].map((h, i) => (
                                <i key={i} style={{ height: `${h}%` }} />
                            ))}
                        </span>
                        <span className="mx_SetkaAppearancePreview_voiceTime">0:14</span>
                    </div>
                </div>
            </div>

            <section className="mx_SetkaAppearanceSettings_section">
                <h3 className="mx_SetkaAppearanceSettings_sectionTitle">{_t("setka|appearance|section_colors")}</h3>
                <ColorPickerRow
                    label={_t("setka|appearance|interface_color")}
                    hexLabel={_t("setka|appearance|interface_hex")}
                    value={settings.interfaceColor}
                    presets={SETKA_INTERFACE_PRESETS}
                    onChange={onInterfaceColor}
                />
                <ColorPickerRow
                    label={_t("setka|appearance|accent_color")}
                    hexLabel={_t("setka|appearance|accent_hex")}
                    value={settings.accentColor}
                    presets={ACCENT_PRESETS}
                    onChange={onAccentColor}
                />
            </section>

            <section className="mx_SetkaAppearanceSettings_section">
                <h3 className="mx_SetkaAppearanceSettings_sectionTitle">{_t("setka|appearance|section_glass")}</h3>

                <label className="mx_SetkaAppearanceSettings_field mx_SetkaAppearanceSettings_toggle">
                    <span>{_t("setka|appearance|glass_enabled")}</span>
                    <input
                        type="checkbox"
                        checked={settings.glassEnabled}
                        onChange={(event) => onGlassEnabled(event.target.checked)}
                    />
                </label>

                <label className="mx_SetkaAppearanceSettings_field mx_SetkaAppearanceSettings_toggle">
                    <span>Подсветка стекла под курсором</span>
                    <input
                        type="checkbox"
                        checked={settings.cursorGlow !== false}
                        onChange={(event) => onCursorGlow(event.target.checked)}
                    />
                </label>

                <div className="mx_SetkaAppearanceSettings_field mx_SetkaAppearanceSettings_mouseRow">
                    <span>Шевеление узора от мыши</span>
                    <div className="mx_SetkaPreviewChips">
                        {(
                            [
                                { id: "off", label: "Выкл" },
                                { id: "canvas", label: "Живой (Canvas)" },
                            ] as const
                        ).map((opt) => (
                            <button
                                key={opt.id}
                                type="button"
                                className={
                                    "mx_SetkaPreviewChip" +
                                    ((settings.wallpaperMouseMode ?? "canvas") === opt.id ? " mx_SetkaPreviewChip_active" : "")
                                }
                                onClick={() => onWallpaperMouseMode(opt.id)}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

                <label className="mx_SetkaAppearanceSettings_field">
                    <span>{_t("setka|appearance|glass_opacity")}</span>
                    <input
                        type="range"
                        min={12}
                        max={48}
                        step={1}
                        value={settings.glassOpacity}
                        onChange={onGlassOpacity}
                        disabled={!settings.glassEnabled}
                    />
                    <span className="mx_SetkaAppearanceSettings_value">{settings.glassOpacity}%</span>
                </label>

                <label className="mx_SetkaAppearanceSettings_field">
                    <span>{_t("setka|appearance|blur")}</span>
                    <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={settings.blurPx}
                        onChange={onBlurPx}
                        disabled={!settings.glassEnabled}
                    />
                    <span className="mx_SetkaAppearanceSettings_value">{settings.blurPx}px</span>
                </label>
            </section>

            <section className="mx_SetkaAppearanceSettings_section">
                <h3 className="mx_SetkaAppearanceSettings_sectionTitle">❄️ Зимняя атмосфера</h3>
                <label className="mx_SetkaAppearanceSettings_field mx_SetkaAppearanceSettings_toggle">
                    <span>Снег и новогоднее оформление (1 дек — 27 фев)</span>
                    <input
                        type="checkbox"
                        className="mx_SetkaAppearanceSettings_switch"
                        checked={snowEnabled}
                        onChange={(event) => {
                            const next = event.target.checked;
                            setSnowEnabled(next);
                            setSetkaSnowEnabled(next);
                        }}
                    />
                </label>
            </section>

            <AccessibleButton kind="link_inline" onClick={onReset}>
                {_t("setka|appearance|reset")}
            </AccessibleButton>
        </div>
    );
};

export default SetkaAppearanceSettings;
