/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

const CACHE_NAME = "setka-media-cache-v1";
const MAX_PERSISTENT_ENTRIES = 350;
const CACHE_ORIGIN = "https://setka-cache.local";

function toCacheRequest(key: string): Request {
    return new Request(`${CACHE_ORIGIN}/entry/${encodeURIComponent(key)}`);
}

async function openMediaCache(): Promise<Cache | null> {
    if (typeof window === "undefined" || !("caches" in window)) return null;
    try {
        return await window.caches.open(CACHE_NAME);
    } catch {
        return null;
    }
}

export async function readPersistentMediaBlob(key: string): Promise<Blob | null> {
    if (!key) return null;
    const cache = await openMediaCache();
    if (!cache) return null;
    try {
        const res = await cache.match(toCacheRequest(key));
        if (!res || !res.ok) return null;
        const blob = await res.blob();
        return blob.size > 0 ? blob : null;
    } catch {
        return null;
    }
}

export async function writePersistentMediaBlob(key: string, blob: Blob): Promise<void> {
    if (!key || !blob || blob.size === 0) return;
    // Skip very large payloads (>15 MB) to keep browser cache responsive.
    if (blob.size > 15 * 1024 * 1024) return;
    const cache = await openMediaCache();
    if (!cache) return;
    try {
        const req = toCacheRequest(key);
        const headers = new Headers();
        if (blob.type) headers.set("Content-Type", blob.type);
        await cache.put(req, new Response(blob, { status: 200, headers }));

        const keys = await cache.keys();
        if (keys.length > MAX_PERSISTENT_ENTRIES) {
            const overflow = keys.length - MAX_PERSISTENT_ENTRIES;
            for (let i = 0; i < overflow; i++) {
                await cache.delete(keys[i]);
            }
        }
    } catch {
        // Ignore quota or private-browsing cache failures.
    }
}
