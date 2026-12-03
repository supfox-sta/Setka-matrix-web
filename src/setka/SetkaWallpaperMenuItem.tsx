/*
Copyright 2026 Setka Matrix

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useRef, useState } from "react";
import { MenuItem } from "@vector-im/compound-web";
import ImageIcon from "@vector-im/compound-design-tokens/assets/web/icons/image";

import { _t } from "../languageHandler";
import SetkaWallpaperEditorDialog from "./SetkaWallpaperEditorDialog";
import {
    getSavedWallpaperPresets,
    getSetkaRoomWallpaper,
    importSetkaWallpaperImage,
    setSetkaRoomWallpaper,
    SETKA_WALLPAPER_AUTO,
    SETKA_WALLPAPER_PRESETS,
    toSetkaGradientWallpaperStyle,
} from "./setkaWallpaperStore";
import Modal from "../Modal";
import BaseDialog from "../components/views/dialogs/BaseDialog";

interface WallpaperDialogProps {
    roomId: string;
    onFinished: () => void;
}

const SetkaRoomWallpaperDialog: React.FC<WallpaperDialogProps> = ({ roomId, onFinished }) => {
    const fileRef = useRef<HTMLInputElement>(null);
    const [style, setStyle] = useState(() => getSetkaRoomWallpaper(roomId) ?? SETKA_WALLPAPER_AUTO);

    const onSelect = useCallback(
        (next: string) => {
            if (next === SETKA_WALLPAPER_AUTO) {
                setSetkaRoomWallpaper(roomId, null);
            } else {
                setSetkaRoomWallpaper(roomId, next);
            }
            setStyle(next);
            onFinished();
        },
        [onFinished, roomId],
    );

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

    const allPresets = [...getSavedWallpaperPresets(), ...SETKA_WALLPAPER_PRESETS];

    return (
        <BaseDialog
            className="mx_SetkaWallpaperDialog"
            onFinished={onFinished}
            title={_t("setka|wallpaper|room_title")}
            contentId="mx_SetkaWallpaperDialog_content"
        >
            <div className="mx_Dialog_content" id="mx_SetkaWallpaperDialog_content">
                <div className="mx_SetkaWallpaperRow">
                    <button
                        type="button"
                        title="Общие обои"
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
                        return (
                            <button
                                key={preset.id}
                                type="button"
                                title={preset.name}
                                className={
                                    "mx_SetkaWallpaperVCard" +
                                    (style === presetStyle ? " mx_SetkaWallpaperVCard_active" : "")
                                }
                                style={{
                                    background: `linear-gradient(145deg, ${preset.accentColor}44 0%, ${preset.baseColor} 75%)`,
                                }}
                                onClick={() => onSelect(presetStyle)}
                            >
                                <span className="mx_SetkaWallpaperVCard_emoji">{preset.emoji || "🎨"}</span>
                            </button>
                        );
                    })}

                    <button
                        type="button"
                        title="Создать обои"
                        className="mx_SetkaWallpaperVCard mx_SetkaWallpaperVCard_add"
                        onClick={() => {
                            Modal.createDialog(
                                SetkaWallpaperEditorDialog,
                                {
                                    onApply: (nextStyle: string) => onSelect(nextStyle),
                                },
                                "mx_SetkaWallpaperEditorDialog_modal",
                            );
                        }}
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
        </BaseDialog>
    );
};

interface Props {
    roomId: string;
}

export const openSetkaRoomWallpaperDialog = (roomId: string): void => {
    Modal.createDialog(SetkaRoomWallpaperDialog, { roomId }, "mx_SetkaWallpaperDialog");
};

const SetkaWallpaperMenuItem: React.FC<Props> = ({ roomId }) => {
    const onSelect = useCallback(() => openSetkaRoomWallpaperDialog(roomId), [roomId]);

    return <MenuItem Icon={ImageIcon} label={_t("setka|wallpaper|room_title")} onSelect={onSelect} />;
};

export default SetkaWallpaperMenuItem;
