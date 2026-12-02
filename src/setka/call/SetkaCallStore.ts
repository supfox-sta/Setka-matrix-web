/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

// oxlint-disable-next-line no-restricted-imports
import EventEmitter from "events";
import { useSyncExternalStore } from "react";
import { ClientEvent, type MatrixClient, type MatrixEvent, type Room } from "matrix-js-sdk/src/matrix";

import type { Call } from "../../models/Call";
import DMRoomMap from "../../utils/DMRoomMap";
import { SetkaCallSession, type SetkaCallOptions } from "./SetkaCallSession";
import { playCallSound } from "./SetkaCallSounds";
import { SetkaCallAudio } from "./SetkaCallAudio";

const UPDATE = "update";
const DM_RING_TIMEOUT_MS = 60_000;
const GROUP_EMPTY_TIMEOUT_MS = 5 * 60_000;
const DM_PEER_LEFT_GRACE_MS = 1_200;
const DECLINE_TYPES = new Set(["org.matrix.msc4310.rtc.decline", "m.rtc.decline", "m.call.reject"]);

/**
 * Owns the one active native call. It lives outside React so the call survives navigation:
 * the stage (SetkaCallView) and the dock (SetkaCallDock: audio + mini bar) only render it.
 */
export class SetkaCallStore extends EventEmitter {
    public static readonly instance = new SetkaCallStore();

    private _session: SetkaCallSession | null = null;
    private _call: Call | null = null;
    private stateSub: { unsubscribe(): void } | null = null;
    private remotesSub: { unsubscribe(): void } | null = null;
    private eventClient: MatrixClient | null = null;
    private eventListener: ((ev: MatrixEvent) => void) | null = null;
    private timeoutTimer: number | null = null;

    public get session(): SetkaCallSession | null {
        return this._session;
    }

    public get roomId(): string | null {
        return this._session?.room.roomId ?? null;
    }

    private clearTimeoutTimer(): void {
        if (this.timeoutTimer !== null) {
            window.clearTimeout(this.timeoutTimer);
            this.timeoutTimer = null;
        }
    }

    private scheduleAutoEnd(session: SetkaCallSession, delayMs: number): void {
        this.clearTimeoutTimer();
        this.timeoutTimer = window.setTimeout(() => {
            this.timeoutTimer = null;
            if (this._session !== session) return;
            this.end();
        }, delayMs);
    }

    /** Starts (or returns) the call for a room. Any call in another room is ended first. */
    public start(client: MatrixClient, room: Room, options: SetkaCallOptions, call: Call): SetkaCallSession {
        if (this._session && this._session.room.roomId === room.roomId) {
            this.bindCall(call);
            return this._session;
        }
        this.end();

        const session = new SetkaCallSession(client, room, options);
        this._session = session;
        this.bindCall(call);

        const isDm = Boolean(DMRoomMap.shared().getUserIdForRoomId(room.roomId));
        let wasConnected = false;
        let sawRemoteMember = false;
        let currentStateKind: string | undefined;
        let currentRemotesCount = 0;

        const evaluateTimeout = (): void => {
            if (this._session !== session) return;

            if (currentRemotesCount > 0) {
                sawRemoteMember = true;
                this.clearTimeoutTimer();
                return;
            }

            if (isDm) {
                if (sawRemoteMember) {
                    // Peer in 1:1 DM left the call -> end call smoothly
                    this.scheduleAutoEnd(session, DM_PEER_LEFT_GRACE_MS);
                } else if (options.notify === "ring") {
                    // Outgoing 1:1 ring waits at most 1 minute
                    if (this.timeoutTimer === null) {
                        this.scheduleAutoEnd(session, DM_RING_TIMEOUT_MS);
                    }
                } else if (currentStateKind === "connected") {
                    // Fallback if alone in DM without ring
                    if (this.timeoutTimer === null) {
                        this.scheduleAutoEnd(session, GROUP_EMPTY_TIMEOUT_MS);
                    }
                }
                return;
            }

            // Group call: kick user out after 5 minutes of sitting alone
            if (currentStateKind === "connected") {
                if (this.timeoutTimer === null) {
                    this.scheduleAutoEnd(session, GROUP_EMPTY_TIMEOUT_MS);
                }
            } else {
                this.clearTimeoutTimer();
            }
        };

        try {
            const participation = session.join();
            this.stateSub = participation.state$.subscribe((state) => {
                if (this._session !== session) return;
                currentStateKind = state.kind;
                if (state.kind === "connected" && !wasConnected) {
                    wasConnected = true;
                    playCallSound("join");
                    this._call?.setConnected();
                } else if (state.kind === "failed") {
                    playCallSound("error");
                } else if (state.kind === "left") {
                    this.end();
                    return;
                }
                evaluateTimeout();
                this.emit(UPDATE);
            });

            this.remotesSub = participation.remoteMembers$.subscribe((remotes) => {
                if (this._session !== session) return;
                currentRemotesCount = remotes.length;
                evaluateTimeout();
            });

            if (isDm) {
                const selfUserId = client.getUserId();
                this.eventClient = client;
                this.eventListener = (ev: MatrixEvent): void => {
                    if (this._session !== session) return;
                    if (ev.getRoomId() !== room.roomId) return;
                    if (!DECLINE_TYPES.has(ev.getType())) return;
                    if (ev.getSender() === selfUserId) return;
                    this.end();
                };
                client.on(ClientEvent.Event, this.eventListener);
            }

            evaluateTimeout();
        } catch (e) {
            // Keep the session object so the stage can show the error; the user can close it.
            session.error = e instanceof Error ? e.message : String(e);
        }
        this.emit(UPDATE);
        return session;
    }

    private bindCall(call: Call): void {
        if (this._call && this._call !== call) delete (this._call as { nativeDisconnect?: () => void }).nativeDisconnect;
        this._call = call;
        (call as { nativeDisconnect?: () => void }).nativeDisconnect = () => this.end();
    }

    /** Leaves the call and tells the Call model, so the rest of the client (header, PiP, tiles) updates. */
    public end(): void {
        const session = this._session;
        const call = this._call;
        this.clearTimeoutTimer();
        this.stateSub?.unsubscribe();
        this.stateSub = null;
        this.remotesSub?.unsubscribe();
        this.remotesSub = null;
        if (this.eventClient && this.eventListener) {
            this.eventClient.removeListener(ClientEvent.Event, this.eventListener);
        }
        this.eventClient = null;
        this.eventListener = null;
        this._session = null;
        this._call = null;
        if (session) {
            session.leave();
            SetkaCallAudio.resetSession();
            playCallSound("leave");
        }
        if (call) {
            delete (call as { nativeDisconnect?: () => void }).nativeDisconnect;
            if (call.connected) call.setDisconnected();
            call.close();
        }
        this.emit(UPDATE);
    }

    public subscribe = (listener: () => void): (() => void) => {
        this.on(UPDATE, listener);
        return () => {
            this.off(UPDATE, listener);
        };
    };
}

/** The active native call session (re-renders when it starts or ends). */
export function useSetkaCallSession(): SetkaCallSession | null {
    return useSyncExternalStore(SetkaCallStore.instance.subscribe, () => SetkaCallStore.instance.session);
}
