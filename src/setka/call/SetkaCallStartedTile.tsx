/*
Setka: timeline content for m.rtc.notification events. Never throws. It renders inside the normal
message bubble (sender, time, checkmarks and bubble come from the timeline), styled after Telegram call bubbles.
*/

import React, { type JSX, useEffect, useState } from "react";
import { type MatrixEvent } from "matrix-js-sdk/src/matrix";

import defaultDispatcher from "../../dispatcher/dispatcher";
import { Action } from "../../dispatcher/actions";
import { type ViewRoomPayload } from "../../dispatcher/payloads/ViewRoomPayload";
import { MatrixClientPeg } from "../../MatrixClientPeg";
import { useSetkaCallSession } from "./SetkaCallStore";
import { CameraIcon, MicIcon } from "./SetkaCallIcons";

interface Live {
    count: number;
    startedTs: number;
}

function formatParticipantCount(count: number): string {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return `${count} участник`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} участника`;
    return `${count} участников`;
}

/** Reads who is in the room's call right now; refreshed on a timer, never throws. */
function useLiveCall(roomId: string | undefined): Live {
    const [live, setLive] = useState<Live>({ count: 0, startedTs: 0 });
    useEffect(() => {
        if (!roomId) return;
        const read = (): void => {
            try {
                const client = MatrixClientPeg.get();
                const room = client?.getRoom(roomId);
                if (!client || !room) return;
                const ms = client.matrixRTC.getRoomSession(room).memberships;
                const startedTs = ms.length ? Math.min(...ms.map((m) => m.createdTs?.() ?? Date.now())) : 0;
                setLive((p) => (p.count === ms.length && p.startedTs === startedTs ? p : { count: ms.length, startedTs }));
            } catch {
                // ignore
            }
        };
        read();
        const id = window.setInterval(read, 2000);
        return () => window.clearInterval(id);
    }, [roomId]);
    return live;
}

function CallDirectionArrow({ outgoing }: { outgoing: boolean }): JSX.Element {
    return (
        <svg
            className="mx_SetkaCallTile_arrow"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden="true"
        >
            {outgoing ? (
                <path
                    d="M3 9L9 3M9 3H4.5M9 3V7.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            ) : (
                <path
                    d="M9 3L3 9M3 9H7.5M3 9V4.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            )}
        </svg>
    );
}

export function SetkaCallStartedTile({ mxEvent }: { mxEvent: MatrixEvent }): JSX.Element | null {
    const session = useSetkaCallSession();
    const roomId = mxEvent.getRoomId();
    const live = useLiveCall(roomId);
    if (!roomId) return null;

    const client = MatrixClientPeg.get();
    const room = client?.getRoom(roomId);
    const isOwnEvent = mxEvent.getSender() === client?.getUserId();
    const isGroup = (room?.getJoinedMemberCount() ?? 0) > 2;

    const content = (mxEvent.getContent() ?? {}) as Record<string, unknown>;
    const voice = content["m.call.intent"] === "audio";
    const inThisCall = !!session && session.room.roomId === roomId;
    // The event belongs to the call that is running now if it was sent around/after that call started.
    const isLive = live.count > 0 && mxEvent.getTs() >= live.startedTs - 120_000;

    let title: string;
    if (isGroup) {
        title = voice ? "Групповой звонок" : "Групповой видеозвонок";
    } else if (isOwnEvent) {
        title = voice ? "Исходящий звонок" : "Исходящий видеозвонок";
    } else {
        title = voice ? "Входящий звонок" : "Входящий видеозвонок";
    }

    const join = (): void => {
        defaultDispatcher.dispatch<ViewRoomPayload>({
            action: Action.ViewRoom,
            room_id: roomId,
            view_call: true,
            voiceOnly: voice,
            skipLobby: true,
            metricsTrigger: undefined,
        });
    };

    return (
        <div
            className="mx_SetkaCallTile"
            data-live={isLive || undefined}
            data-self={isOwnEvent || undefined}
        >
            <span className="mx_SetkaCallTile_icon">
                {voice ? <MicIcon width={20} height={20} /> : <CameraIcon width={20} height={20} />}
            </span>
            <div className="mx_SetkaCallTile_body">
                <div className="mx_SetkaCallTile_title">{title}</div>
                <div className="mx_SetkaCallTile_sub">
                    {isLive ? (
                        <>
                            <span className="mx_SetkaCallTile_liveDot" aria-hidden="true" />
                            <span>{formatParticipantCount(live.count)}</span>
                        </>
                    ) : (
                        <>
                            <CallDirectionArrow outgoing={isOwnEvent} />
                            <span>Завершён</span>
                        </>
                    )}
                </div>
            </div>
            {isLive && (
                <button type="button" className="mx_SetkaCallTile_join" onClick={join}>
                    {inThisCall ? "Открыть" : "Войти"}
                </button>
            )}
        </div>
    );
}
