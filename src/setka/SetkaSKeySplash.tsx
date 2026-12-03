/*
Copyright 2026 Setka Matrix

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useEffect, useMemo, useState } from "react";
import { ClientEvent, SyncState, type MatrixClient } from "matrix-js-sdk/src/matrix";

import { _t, getCurrentLanguage } from "../languageHandler";
import Spinner from "../components/views/elements/Spinner";
import BaseAvatar from "../components/views/avatars/BaseAvatar";
import { MatrixClientPeg } from "../MatrixClientPeg";
import { pickSetkaStartupGreeting } from "./setkaStartupGreeting";
import { readCachedSetkaAvatar, writeCachedSetkaAvatar } from "./setkaAvatarCache";
import { markSetkaAppEnterPending } from "./setkaAppEnter";
import { setkaGreetingName } from "./setkaUsername";
import { promptSetkaOtherSessions } from "./setkaOtherSessionsPrompt";
import { resolveAuthedAvatarFallbackUrl } from "./setkaAuthedAvatarCache";
import { fetchSetkaProfile } from "./SetkaProfileApi";
import { mxcToDownloadUrl } from "./setkaMxcMediaUtils";
import SetkaNewYearOverlay, { isWinterSeason } from "./SetkaNewYearOverlay";

/** Brand intro (transparent GIF, 4.2 s) plays once per page load, before the greeting. */
const INTRO_SRC = "themes/setka/img/cetka_matrix_intro.gif";
const INTRO_MS = 4300;
// The intro is now shown by a static overlay in index.html (instantly on open); React skips it.
let introPlayed = true;

export type SetkaSKeyPhase = "avatar" | "identity" | "split" | "ready" | "done";

interface StartupTip {
    label: string;
    href?: string;
    linkText?: string;
}

const STARTUP_TIPS: StartupTip[] = [
    {
        label: "У нас есть Telegram-канал",
        href: "https://t.me/vsetke_fun",
        linkText: "t.me/vsetke_fun",
    },
    {
        label: "Быстрый поиск по чатам и контактам — Ctrl + K",
    },
    {
        label: "Медиа, стикеры и аватарки кешируются для плавного скролла без лагов",
    },
    {
        label: "Настройте обои, степень размытия стекла и акценты во «Внешнем виде»",
    },
    {
        label: "Сообщения и ключи шифрования надёжно защищены E2EE",
    },
];

const STARTUP_STAGES = [
    { id: "connect", text: "Подключение к серверу Сетка" },
    { id: "crypto", text: "Инициализация шифрования и ключей" },
    { id: "sync", text: "Синхронизация чатов и профилей" },
    { id: "ui", text: "Подготовка интерфейса" },
] as const;

interface Props {
    client?: MatrixClient | null;
    /** When true, transition to the ready animation and call onFinished. */
    complete?: boolean;
    /** Keep showing the working spinner without waiting for `complete`. */
    indeterminate?: boolean;
    /** Called after the ready animation finishes. */
    onFinished?: () => void;
    /** Optional logout control for sync splash. */
    footer?: React.ReactNode;
}

function resolveStageIndex(client: MatrixClient | null | undefined, complete: boolean): number {
    if (complete) return 3;
    if (!client) return 0;
    const syncState = client.getSyncState();
    const hasCrypto = Boolean(client.getCrypto());
    if (syncState === SyncState.Prepared || syncState === SyncState.Syncing || syncState === SyncState.Catchup) {
        return 3;
    }
    if (client.getRooms().length > 0) {
        return 2;
    }
    if (hasCrypto) {
        return 2;
    }
    return 1;
}

/**
 * Setka startup splash — bounced avatar reveal -> greeting/tips fly-in ->
 * Discord-style two-column split with live bouncing loading stages.
 */
const SetkaSKeySplash: React.FC<Props> = ({
    client,
    complete = false,
    indeterminate = false,
    onFinished,
    footer,
}) => {
    const matrixClient = client ?? MatrixClientPeg.get();
    const userId = matrixClient?.getUserId() ?? matrixClient?.getSafeUserId();
    const displayName = useMemo(() => {
        if (!matrixClient || !userId) return _t("setka|startup|guest_name");
        return setkaGreetingName(matrixClient, userId);
    }, [matrixClient, userId]);

    const [i18nRevision, setI18nRevision] = useState(0);
    const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * STARTUP_TIPS.length));
    const [stageIndex, setStageIndex] = useState(() => resolveStageIndex(matrixClient, complete));

    useEffect(() => {
        // Re-render greetings once async locale bundles finish loading.
        const timers = [0, 120, 400].map((delay) => window.setTimeout(() => setI18nRevision((v) => v + 1), delay));
        return () => timers.forEach((id) => window.clearTimeout(id));
    }, []);

    useEffect(() => {
        const id = window.setInterval(() => {
            setTipIndex((i) => (i + 1) % STARTUP_TIPS.length);
        }, 3800);
        return () => window.clearInterval(id);
    }, []);

    useEffect(() => {
        const refreshStage = (): void => {
            const target = resolveStageIndex(matrixClient, complete);
            setStageIndex((prev) => Math.max(prev, target));
        };
        refreshStage();
        if (matrixClient) {
            matrixClient.on(ClientEvent.Sync, refreshStage);
        }
        // Advance gently if local crypto finishes before first sync event
        const pollId = window.setInterval(refreshStage, 450);
        return () => {
            if (matrixClient) {
                matrixClient.removeListener(ClientEvent.Sync, refreshStage);
            }
            window.clearInterval(pollId);
        };
    }, [matrixClient, complete]);

    const greeting = useMemo(
        () => pickSetkaStartupGreeting(displayName),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [displayName, getCurrentLanguage(), i18nRevision],
    );
    const cachedAvatar = userId ? readCachedSetkaAvatar(userId) : null;
    const liveAvatarUrl = userId ? matrixClient?.getUser(userId)?.avatarUrl : undefined;
    const avatarMxc = liveAvatarUrl ?? cachedAvatar?.mxcUrl;
    const avatarUrl =
        avatarMxc && matrixClient
            ? (matrixClient.mxcUrlToHttp(avatarMxc, 96, 96, "crop") ?? undefined)
            : undefined;

    useEffect(() => {
        if (userId && liveAvatarUrl) {
            writeCachedSetkaAvatar(userId, liveAvatarUrl, displayName);
        }
    }, [userId, liveAvatarUrl, displayName]);

    const [phase, setPhase] = useState<SetkaSKeyPhase>("split");
    const [intro, setIntro] = useState<boolean>(() => !introPlayed);
    const [introFading, setIntroFading] = useState(false);

    useEffect(() => {
        const bootIntro = document.getElementById("setka_boot_intro");
        if (bootIntro) {
            bootIntro.classList.add("setka_boot_intro_hidden");
        }
    }, []);

    useEffect(() => {
        if (!intro) return;
        introPlayed = true;
        const fade = window.setTimeout(() => setIntroFading(true), INTRO_MS - 350);
        const end = window.setTimeout(() => setIntro(false), INTRO_MS);
        return () => {
            window.clearTimeout(fade);
            window.clearTimeout(end);
        };
    }, [intro]);

    useEffect(() => {
        if (!matrixClient) return;
        const collectWarmupUrls = (): string[] => {
            if (!matrixClient) return [];
            const rooms = matrixClient.getVisibleRooms?.() ?? matrixClient.getRooms();
            const hsUrl = matrixClient.getHomeserverUrl();
            const urls = new Set<string>();
            for (const room of rooms.slice(0, 28)) {
                for (const sz of [32, 36]) {
                    const roomUrl = room.getAvatarUrl(hsUrl, sz, sz, "crop");
                    if (roomUrl) urls.add(roomUrl);
                    const dmMember = room.getAvatarFallbackMember?.();
                    const dmUrl = dmMember?.getAvatarUrl(hsUrl, sz, sz, "crop", false, false);
                    if (dmUrl) urls.add(dmUrl);
                }
            }
            return Array.from(urls);
        };

        const warmupSelfBackground = async (): Promise<void> => {
            if (!matrixClient || !userId) return;
            try {
                const profile = await fetchSetkaProfile(matrixClient, userId);
                if (profile.background_mxc) {
                    const bgUrl = mxcToDownloadUrl(matrixClient, profile.background_mxc);
                    if (bgUrl) {
                        await resolveAuthedAvatarFallbackUrl(matrixClient, bgUrl);
                    }
                }
            } catch {
                // Ignore preload errors.
            }
        };

        const urls = collectWarmupUrls();
        if (urls.length > 0) {
            void Promise.allSettled(urls.map((u) => resolveAuthedAvatarFallbackUrl(matrixClient, u)));
        }
        void warmupSelfBackground();
    }, [matrixClient, stageIndex, userId]);

    useEffect(() => {
        if (indeterminate || !complete || phase === "ready" || phase === "done") return;
        if (phase !== "split") return;

        let cancelled = false;
        const timers: number[] = [];

        const warmupAvatars = async (): Promise<void> => {
            if (!matrixClient) return;
            const rooms = matrixClient.getVisibleRooms?.() ?? matrixClient.getRooms();
            const hsUrl = matrixClient.getHomeserverUrl();
            const urls = new Set<string>();
            for (const room of rooms.slice(0, 28)) {
                for (const sz of [32, 36]) {
                    const roomUrl = room.getAvatarUrl(hsUrl, sz, sz, "crop");
                    if (roomUrl) urls.add(roomUrl);
                    const dmMember = room.getAvatarFallbackMember?.();
                    const dmUrl = dmMember?.getAvatarUrl(hsUrl, sz, sz, "crop", false, false);
                    if (dmUrl) urls.add(dmUrl);
                }
            }
            const tasks: Promise<unknown>[] = Array.from(urls).map((u) =>
                resolveAuthedAvatarFallbackUrl(matrixClient, u),
            );
            if (userId) {
                tasks.push(
                    fetchSetkaProfile(matrixClient, userId).then((profile) => {
                        if (profile.background_mxc) {
                            const bgUrl = mxcToDownloadUrl(matrixClient, profile.background_mxc);
                            if (bgUrl) return resolveAuthedAvatarFallbackUrl(matrixClient, bgUrl);
                        }
                        return undefined;
                    }),
                );
            }
            if (tasks.length === 0) return;
            await Promise.race([
                Promise.allSettled(tasks),
                new Promise<void>((resolve) => {
                    timers.push(window.setTimeout(resolve, 1100));
                }),
            ]);
        };

        void warmupAvatars().then(() => {
            if (cancelled) return;
            setStageIndex(STARTUP_STAGES.length - 1);
            setPhase("ready");
            timers.push(window.setTimeout(() => setPhase("done"), 260));
            timers.push(
                window.setTimeout(() => {
                    markSetkaAppEnterPending();
                    onFinished?.();
                    if (matrixClient) void promptSetkaOtherSessions(matrixClient);
                }, 400),
            );
        });

        return () => {
            cancelled = true;
            timers.forEach((id) => window.clearTimeout(id));
        };
    }, [complete, indeterminate, onFinished, phase, matrixClient]);

    if (intro) {
        return (
            <div
                className={
                    "mx_SetkaSKeySplash mx_SetkaSKeySplash_intro" +
                    (introFading ? " mx_SetkaSKeySplash_intro_fade" : "")
                }
            >
                <img className="mx_SetkaSKeySplash_introImg" src={`${INTRO_SRC}?v=${INTRO_MS}`} alt="" draggable={false} />
            </div>
        );
    }

    const showIdentity = phase !== "avatar";
    const isSplit = phase === "split" || phase === "ready" || phase === "done";
    const activeTip = STARTUP_TIPS[tipIndex];
    const prevStage = stageIndex > 0 ? STARTUP_STAGES[stageIndex - 1] : null;
    const currentStage = STARTUP_STAGES[stageIndex];
    const nextStage = stageIndex + 1 < STARTUP_STAGES.length ? STARTUP_STAGES[stageIndex + 1] : null;

    return (
        <div className={"mx_SetkaSKeySplash" + (phase === "done" ? " mx_SetkaSKeySplash_exiting" : "")}>
            <SetkaNewYearOverlay />
            {isWinterSeason() && (
                <svg className="mx_SetkaSKeySplash_garland" viewBox="0 0 1200 58" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0,6 Q150,36 300,8 T600,10 T900,8 T1200,10" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="90" cy="20" r="5" fill="#fb7185" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="210" cy="22" r="5" fill="#38bdf8" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="330" cy="14" r="5" fill="#fbbf24" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="450" cy="23" r="5" fill="#34d399" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="570" cy="14" r="5" fill="#a78bfa" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="690" cy="22" r="5" fill="#fb7185" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="810" cy="15" r="5" fill="#38bdf8" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="930" cy="21" r="5" fill="#fbbf24" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="1050" cy="16" r="5" fill="#34d399" />
                    <circle className="mx_SetkaSKeySplash_bulb" cx="1140" cy="18" r="5" fill="#a78bfa" />
                </svg>
            )}
            <div
                className={
                    "mx_SetkaSKeySplash_stage" +
                    (isSplit ? " mx_SetkaSKeySplash_stage_split" : "") +
                    (phase === "ready" || phase === "done" ? " mx_SetkaSKeySplash_stage_ready" : "")
                }
            >
                <div className="mx_SetkaSKeySplash_leftCol">
                    <div className="mx_SetkaSKeySplash_avatarRing">
                        {userId ? (
                            <BaseAvatar idName={userId} name={displayName} url={avatarUrl} size="88px" />
                        ) : (
                            <div className="mx_SetkaSKeySplash_avatarPlaceholder" aria-hidden />
                        )}
                    </div>

                    {showIdentity && (
                        <div className="mx_SetkaSKeySplash_identity">
                            <div className="mx_SetkaSKeySplash_nick">{displayName}</div>
                            <p className="mx_SetkaSKeySplash_greeting" key={greeting}>
                                {greeting}
                            </p>
                            <div className="mx_SetkaSKeySplash_tipBox" key={tipIndex}>
                                <span className="mx_SetkaSKeySplash_tipBadge">Сетка</span>
                                <span className="mx_SetkaSKeySplash_tipText">
                                    {activeTip.label}
                                    {activeTip.href && (
                                        <>
                                            {" — "}
                                            <a
                                                className="mx_SetkaSKeySplash_tipLink"
                                                href={activeTip.href}
                                                target="_blank"
                                                rel="noreferrer noopener"
                                            >
                                                {activeTip.linkText ?? activeTip.href}
                                            </a>
                                        </>
                                    )}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {isSplit && (
                    <div className="mx_SetkaSKeySplash_rightCol" aria-live="polite">
                        <div className="mx_SetkaSKeySplash_divider" aria-hidden />
                        <div className="mx_SetkaSKeySplash_steps">
                            {prevStage && (
                                <div className="mx_SetkaSKeySplash_step mx_SetkaSKeySplash_step_done" key={`done-${prevStage.id}`}>
                                    <span className="mx_SetkaSKeySplash_stepCheck" aria-hidden>
                                        ✓
                                    </span>
                                    <span>{prevStage.text}</span>
                                </div>
                            )}
                            <div
                                className="mx_SetkaSKeySplash_step mx_SetkaSKeySplash_step_active"
                                key={`active-${currentStage.id}`}
                            >
                                <span className="mx_SetkaSKeySplash_stepSpinner" aria-hidden>
                                    <Spinner size={18} />
                                </span>
                                <span>{currentStage.text}</span>
                            </div>
                            {nextStage && (
                                <div className="mx_SetkaSKeySplash_step mx_SetkaSKeySplash_step_next" key={`next-${nextStage.id}`}>
                                    <span className="mx_SetkaSKeySplash_stepDot" aria-hidden />
                                    <span>{nextStage.text}</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
            {footer && <div className="mx_SetkaSKeySplash_footer">{footer}</div>}
        </div>
    );
};

export default SetkaSKeySplash;
