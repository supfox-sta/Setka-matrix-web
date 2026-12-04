/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useState } from "react";
import { Button, Text } from "@vector-im/compound-web";

import { _t } from "../languageHandler";
import BaseDialog from "../components/views/dialogs/BaseDialog";
import DialogButtons from "../components/views/elements/DialogButtons";
import QRCode from "../components/views/elements/QRCode";

interface Props {
    onFinished: () => void;
    initialPlatform?: "ios" | "android" | "desktop";
}

const STEPS = ["download", "install", "done"] as const;
const APP_STORE_URL = "https://apps.apple.com/ru/app/%D1%81%D0%B5%D1%82%D0%BA%D0%B0-matrix/id6792517062";
const DESKTOP_WIN_X64_URL = "https://setka-matrix.ru/desktop/x64/SMD.exe";

const SetkaAndroidDownloadDialog: React.FC<Props> = ({ onFinished, initialPlatform = "ios" }) => {
    const [platform, setPlatform] = useState<"ios" | "android" | "desktop">(initialPlatform);
    const [stepIndex, setStepIndex] = useState(0);
    const step = STEPS[stepIndex];

    const onNext = useCallback(() => {
        if (stepIndex >= STEPS.length - 1) {
            onFinished();
            return;
        }
        setStepIndex((value) => value + 1);
    }, [onFinished, stepIndex]);

    const onBack = useCallback(() => {
        if (stepIndex <= 0) return;
        setStepIndex((value) => value - 1);
    }, [stepIndex]);

    const imageSrc = `media/setka/android-install-${stepIndex + 1}.png`;

    return (
        <BaseDialog
            className="mx_SetkaAndroidDownloadDialog"
            onFinished={onFinished}
            title={_t("setka|menu|download")}
            fixedWidth={false}
        >
            <div className="mx_SetkaDownloadDialog_tabs" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={platform === "ios"}
                    className={"mx_SetkaDownloadDialog_tab" + (platform === "ios" ? " mx_SetkaDownloadDialog_tab_active" : "")}
                    onClick={() => setPlatform("ios")}
                >
                    iPhone (App Store)
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={platform === "android"}
                    className={"mx_SetkaDownloadDialog_tab" + (platform === "android" ? " mx_SetkaDownloadDialog_tab_active" : "")}
                    onClick={() => setPlatform("android")}
                >
                    Android (APK)
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={platform === "desktop"}
                    className={"mx_SetkaDownloadDialog_tab" + (platform === "desktop" ? " mx_SetkaDownloadDialog_tab_active" : "")}
                    onClick={() => setPlatform("desktop")}
                >
                    Настольный клиент
                </button>
            </div>

            {platform === "desktop" ? (
                <div className="mx_SetkaDownloadDialog_desktop">
                    <img
                        className="mx_SetkaDownloadDialog_desktopImg"
                        src="themes/setka/img/setka-desktop-preview.png"
                        alt="Настольный клиент Сетки"
                    />
                    <Text size="lg" weight="semibold">
                        Настольный клиент Сетки
                    </Text>
                    <div className="mx_SetkaDownloadDialog_actions">
                        <Button
                            kind="primary"
                            onClick={() => window.open(DESKTOP_WIN_X64_URL, "_blank", "noopener,noreferrer")}
                        >
                            Windows x64
                        </Button>
                        <Button kind="secondary" onClick={onFinished}>
                            {_t("action|close")}
                        </Button>
                    </div>
                </div>
            ) : platform === "ios" ? (
                <div className="mx_SetkaDownloadDialog_ios">
                    <div className="mx_SetkaDownloadDialog_qrWrap">
                        <QRCode data={APP_STORE_URL} width={200} />
                    </div>
                    <Text size="lg" weight="semibold">
                        Сетка для iPhone и iPad
                    </Text>
                    <Text size="md">
                        Наведите камеру телефона на QR-код или откройте страницу приложения в App Store.
                    </Text>
                    <div className="mx_SetkaDownloadDialog_actions">
                        <Button
                            kind="primary"
                            onClick={() => window.open(APP_STORE_URL, "_blank", "noopener,noreferrer")}
                        >
                            Открыть в App Store
                        </Button>
                        <Button kind="secondary" onClick={onFinished}>
                            {_t("action|close")}
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="mx_SetkaAndroidDownloadDialog_body">
                    <div className="mx_SetkaAndroidDownloadDialog_copy">
                        <Text size="lg" weight="semibold">
                            {_t(`setka|download|android_step_${step}_title`)}
                        </Text>
                        <Text size="md">{_t(`setka|download|android_step_${step}_body`)}</Text>
                        {step === "download" && (
                            <Button
                                kind="primary"
                                onClick={() => window.open("https://setka-matrix.ru", "_blank", "noopener,noreferrer")}
                            >
                                {_t("setka|download|android_open_site")}
                            </Button>
                        )}
                        <DialogButtons
                            primaryButton={_t(stepIndex === STEPS.length - 1 ? "action|ok" : "action|next")}
                            onPrimaryButtonClick={onNext}
                            hasCancel={stepIndex > 0}
                            cancelButton={_t("action|back")}
                            onCancel={onBack}
                        />
                    </div>
                    <div className="mx_SetkaAndroidDownloadDialog_preview">
                        <img src={imageSrc} alt="" />
                    </div>
                </div>
            )}
        </BaseDialog>
    );
};

export default SetkaAndroidDownloadDialog;
