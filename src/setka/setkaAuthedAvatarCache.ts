/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import { type MatrixClient } from "matrix-js-sdk/src/matrix";

import { readPersistentMediaBlob, writePersistentMediaBlob } from "./setkaPersistentMediaCache";

const MAX_CACHE_SIZE = 220;
const urlCache = new Map<string, string>();
const missCache = new Map<string, number>();
const inFlight = new Map<string, Promise<string | null>>();
const MISS_TTL_MS = 60_000;

function rememberCachedUrl(key: string, objectUrl: string): void {
    if (urlCache.has(key)) {
        urlCache.delete(key);
    }
    urlCache.set(key, objectUrl);
    while (urlCache.size > MAX_CACHE_SIZE) {
        const oldestKey = urlCache.keys().next().value;
        if (oldestKey === undefined) break;
        const oldUrl = urlCache.get(oldestKey);
        urlCache.delete(oldestKey);
        if (oldUrl && oldUrl.startsWith("blob:")) {
            URL.revokeObjectURL(oldUrl);
        }
    }
}

/**
 * Converts a legacy `/_matrix/media/(v3|r0)/...` HTTP URL to the authenticated
 * `/_matrix/client/v1/media/...` endpoint when the homeserver supports authed media.
 */
function toAuthedMediaCandidates(client: MatrixClient, failedUrl: string): string[] {
    const candidates: string[] = [];
    try {
        const parsed = new URL(failedUrl, client.baseUrl);
        const m = parsed.pathname.match(/\/_matrix\/media\/(?:v3|r0)\/(thumbnail|download)\/([^/]+)\/([^/?#]+)/);
        if (m) {
            const [, kind, serverName, mediaId] = m;
            const thumbPath = `/_matrix/client/v1/media/${kind}/${encodeURIComponent(decodeURIComponent(serverName))}/${encodeURIComponent(decodeURIComponent(mediaId))}${parsed.search}`;
            candidates.push(new URL(thumbPath, parsed.origin).toString());
            if (kind === "thumbnail") {
                const dlPath = `/_matrix/client/v1/media/download/${encodeURIComponent(decodeURIComponent(serverName))}/${encodeURIComponent(decodeURIComponent(mediaId))}`;
                candidates.push(new URL(dlPath, parsed.origin).toString());
            }
        }
        // Also try the authenticated form directly if the original URL was already v1 or custom.
        if (!candidates.includes(parsed.toString())) {
            candidates.push(parsed.toString());
        }
    } catch {
        // Ignore malformed URLs.
    }
    return candidates;
}

/**
 * Fetches an avatar image with the client's bearer token and caches an object URL
 * in memory. Used as a reliable fallback when `<img>` loads fail due to ServiceWorker
 * race conditions or authenticated-media enforcement.
 */
export async function resolveAuthedAvatarFallbackUrl(
    client: MatrixClient,
    failedUrl: string,
): Promise<string | null> {
    const token = client.getAccessToken();
    if (!token || !failedUrl) return null;

    const cached = urlCache.get(failedUrl);
    if (cached) {
        // Refresh LRU position.
        urlCache.delete(failedUrl);
        urlCache.set(failedUrl, cached);
        return cached;
    }

    const missedAt = missCache.get(failedUrl);
    if (missedAt && Date.now() - missedAt < MISS_TTL_MS) {
        return null;
    }

    const pending = inFlight.get(failedUrl);
    if (pending) return pending;

    const task = (async (): Promise<string | null> => {
        const persistentKey = `avatar:${failedUrl}`;
        const diskBlob = await readPersistentMediaBlob(persistentKey);
        if (diskBlob) {
            const objectUrl = URL.createObjectURL(diskBlob);
            missCache.delete(failedUrl);
            rememberCachedUrl(failedUrl, objectUrl);
            return objectUrl;
        }

        const candidates = toAuthedMediaCandidates(client, failedUrl);
        for (const candidate of candidates) {
            try {
                const res = await fetch(candidate, {
                    headers: { Authorization: `Bearer ${token}` },
                    credentials: "omit",
                });
                if (!res.ok) continue;
                const contentType = res.headers.get("content-type") || "";
                // Skip non-image blobs in standard <img> elements (e.g. video avatars handled elsewhere).
                if (contentType && !contentType.startsWith("image/") && !contentType.startsWith("application/octet-stream")) {
                    continue;
                }
                const blob = await res.blob();
                if (blob.size === 0) continue;
                void writePersistentMediaBlob(persistentKey, blob);
                const objectUrl = URL.createObjectURL(blob);
                missCache.delete(failedUrl);
                rememberCachedUrl(failedUrl, objectUrl);
                return objectUrl;
            } catch {
                // Try next candidate.
            }
        }
        missCache.set(failedUrl, Date.now());
        return null;
    })().finally(() => {
        inFlight.delete(failedUrl);
    });

    inFlight.set(failedUrl, task);
    return task;
}

export function getCachedAuthedAvatarUrl(url?: string | null): string | undefined {
    if (!url) return undefined;
    const hit = urlCache.get(url);
    if (hit) {
        urlCache.delete(url);
        urlCache.set(url, hit);
    }
    return hit;
}
