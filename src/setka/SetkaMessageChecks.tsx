/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { type JSX } from "react";
import { EventStatus, type RoomMember } from "matrix-js-sdk/src/matrix";
import { Tooltip } from "@vector-im/compound-web";

interface ReadReceiptSummary {
    userId: string;
    roomMember: RoomMember | null;
}

interface SetkaMessageChecksProps {
    /** Whether the message was sent by the current user. */
    isOwnEvent: boolean;
    /** Matrix send status of the local echo / event. */
    eventSendStatus?: EventStatus;
    /** True when at least one other user has read this message (or a newer one). */
    isReadByOthers?: boolean;
    /** Optional read receipts directly on this event for hover tooltip in groups. */
    readReceipts?: ReadReceiptSummary[];
}

function buildReadTooltip(readReceipts?: ReadReceiptSummary[]): string {
    if (!readReceipts?.length) return "Прочитано";
    const names = readReceipts.slice(0, 4).map((r) => r.roomMember?.name ?? r.userId);
    const extra = readReceipts.length > 4 ? ` +${readReceipts.length - 4}` : "";
    return `Прочитали: ${names.join(", ")}${extra}`;
}

/**
 * Telegram-style inline delivery/read status indicator placed inside outgoing message bubbles.
 */
export function SetkaMessageChecks({
    isOwnEvent,
    eventSendStatus,
    isReadByOthers,
    readReceipts,
}: Readonly<SetkaMessageChecksProps>): JSX.Element | null {
    if (!isOwnEvent) return null;

    if (eventSendStatus === EventStatus.NOT_SENT) {
        return (
            <Tooltip description="Не отправлено">
                <span className="mx_SetkaChecks mx_SetkaChecks_failed" role="status" aria-label="Не отправлено">
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.5" />
                        <path d="M8 4.6v4.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                        <circle cx="8" cy="11.3" r="0.9" fill="currentColor" />
                    </svg>
                </span>
            </Tooltip>
        );
    }

    const isSending =
        eventSendStatus === EventStatus.SENDING ||
        eventSendStatus === EventStatus.QUEUED ||
        eventSendStatus === EventStatus.ENCRYPTING;

    if (isSending) {
        return (
            <Tooltip description="Отправка…">
                <span className="mx_SetkaChecks mx_SetkaChecks_sending" role="status" aria-label="Отправка">
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
                        <path
                            d="M8 4.8V8.2L10.3 9.7"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
            </Tooltip>
        );
    }

    if (isReadByOthers) {
        const label = buildReadTooltip(readReceipts);
        return (
            <Tooltip description={label}>
                <span className="mx_SetkaChecks mx_SetkaChecks_read" role="status" aria-label={label}>
                    <svg width="17" height="13" viewBox="0 0 18 14" fill="none" aria-hidden="true">
                        <path
                            d="M1.4 7.5L4.6 10.6L11.2 3.4"
                            stroke="currentColor"
                            strokeWidth="1.65"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <path
                            d="M8.3 9.3L9.7 10.6L16.3 3.4"
                            stroke="currentColor"
                            strokeWidth="1.65"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
            </Tooltip>
        );
    }

    return (
        <Tooltip description="Отправлено">
            <span className="mx_SetkaChecks mx_SetkaChecks_sent" role="status" aria-label="Отправлено">
                <svg width="14" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path
                        d="M2.2 7.4L5.5 10.6L12 3.4"
                        stroke="currentColor"
                        strokeWidth="1.65"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </span>
        </Tooltip>
    );
}
