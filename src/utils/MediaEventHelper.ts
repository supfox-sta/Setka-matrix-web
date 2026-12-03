/*
Copyright 2024 New Vector Ltd.
Copyright 2021 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

import { type MatrixEvent, EventType, MsgType } from "matrix-js-sdk/src/matrix";
import { type FileContent, type ImageContent, type MediaEventContent } from "matrix-js-sdk/src/types";
import { logger } from "matrix-js-sdk/src/logger";

import { LazyValue } from "./LazyValue";
import { type Media, mediaFromContent } from "../customisations/Media";
import { decryptFile } from "./DecryptFile";
import { type IDestroyable } from "./IDestroyable";
import { getBlobSafeMimeType } from "./blobs.ts";
import { readPersistentMediaBlob, writePersistentMediaBlob } from "../setka/setkaPersistentMediaCache";

// Bounded in-memory LRU cache for fetched/decrypted media blobs so scrolling or switching rooms
// does not re-download or re-decrypt the same media.
const MAX_MEDIA_BLOB_CACHE = 90;
const mediaBlobCache = new Map<string, Promise<Blob>>();
const mediaThumbBlobCache = new Map<string, Promise<Blob | null>>();

function getOrCacheBlob<T>(cache: Map<string, Promise<T>>, key: string, loader: () => Promise<T>): Promise<T> {
    const hit = cache.get(key);
    if (hit) {
        cache.delete(key);
        cache.set(key, hit);
        return hit;
    }
    const promise = loader().catch((err) => {
        cache.delete(key);
        throw err;
    });
    cache.set(key, promise);
    while (cache.size > MAX_MEDIA_BLOB_CACHE) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey === undefined) break;
        cache.delete(oldestKey);
    }
    return promise;
}

export class MediaEventHelper implements IDestroyable {
    // Either an HTTP or Object URL (when encrypted) to the media.
    public readonly sourceUrl: LazyValue<string | null>;
    public readonly thumbnailUrl: LazyValue<string | null>;

    // Either the raw or decrypted (when encrypted) contents of the file.
    public readonly sourceBlob: LazyValue<Blob>;
    public readonly thumbnailBlob: LazyValue<Blob | null>;

    public readonly media: Media;

    public constructor(private event: MatrixEvent) {
        this.sourceUrl = new LazyValue(this.prepareSourceUrl);
        this.thumbnailUrl = new LazyValue(this.prepareThumbnailUrl);
        this.sourceBlob = new LazyValue(this.fetchSource);
        this.thumbnailBlob = new LazyValue(this.fetchThumbnail);

        this.media = mediaFromContent(this.event.getContent());
    }

    public get fileName(): string {
        return (
            this.event.getContent<FileContent>().filename ||
            this.event.getContent<MediaEventContent>().body ||
            "download"
        );
    }

    public destroy(): void {
        if (this.media.isEncrypted) {
            if (this.sourceUrl.cachedValue) URL.revokeObjectURL(this.sourceUrl.cachedValue);
            if (this.thumbnailUrl.cachedValue) URL.revokeObjectURL(this.thumbnailUrl.cachedValue);
        }
    }

    private prepareSourceUrl = async (): Promise<string | null> => {
        if (this.media.isEncrypted) {
            const blob = await this.sourceBlob.value;
            return URL.createObjectURL(blob);
        } else {
            return this.media.srcHttp;
        }
    };

    private prepareThumbnailUrl = async (): Promise<string | null> => {
        if (this.media.isEncrypted) {
            const blob = await this.thumbnailBlob.value;
            if (blob === null) return null;
            return URL.createObjectURL(blob);
        } else {
            return this.media.thumbnailHttp;
        }
    };

    private fetchSource = (): Promise<Blob> => {
        const content = this.event.getContent<MediaEventContent>();
        const cacheKey = `${this.media.srcMxc}|${this.media.isEncrypted ? content.file?.url ?? "" : ""}`;
        return getOrCacheBlob(mediaBlobCache, cacheKey, async () => {
            const persistentKey = `media:${cacheKey}`;
            const cached = await readPersistentMediaBlob(persistentKey);
            if (cached) return cached;

            const blob = this.media.isEncrypted
                ? await decryptFile(content.file, content.info)
                : await this.media
                      .downloadSource()
                      .then((r: Response) => r.blob())
                      // Set the mime type from the event info on the blob
                      .then((b: Blob) => b.slice(0, b.size, getBlobSafeMimeType(content.info?.mimetype ?? b.type)));

            void writePersistentMediaBlob(persistentKey, blob);
            return blob;
        });
    };

    private fetchThumbnail = (): Promise<Blob | null> => {
        if (!this.media.hasThumbnail) return Promise.resolve(null);

        const content = this.event.getContent<ImageContent>();
        const thumbMxc = this.media.thumbnailMxc ?? "";
        const cacheKey = `${thumbMxc}|${this.media.isEncrypted ? content.info?.thumbnail_file?.url ?? "" : ""}`;
        return getOrCacheBlob(mediaThumbBlobCache, cacheKey, async () => {
            const persistentKey = `thumb:${cacheKey}`;
            const cached = await readPersistentMediaBlob(persistentKey);
            if (cached) return cached;

            let blob: Blob | null = null;
            if (this.media.isEncrypted) {
                if (content.info?.thumbnail_file) {
                    blob = await decryptFile(content.info.thumbnail_file, content.info.thumbnail_info);
                } else {
                    // "Should never happen"
                    logger.warn("Media claims to have thumbnail and is encrypted, but no thumbnail_file found");
                    return null;
                }
            } else {
                const thumbnailHttp = this.media.thumbnailHttp;
                if (!thumbnailHttp) return null;

                blob = await fetch(thumbnailHttp)
                    .then((r: Response) => r.blob())
                    // Set the mime type from the event info on the blob
                    .then((b: Blob) =>
                        b.slice(0, b.size, getBlobSafeMimeType(content.info?.thumbnail_info?.mimetype ?? b.type)),
                    );
            }

            if (blob) void writePersistentMediaBlob(persistentKey, blob);
            return blob;
        });
    };

    public static isEligible(event: MatrixEvent): boolean {
        if (!event) return false;
        if (event.isRedacted()) return false;
        if (event.getType() === EventType.Sticker) return true;
        if (event.getType() !== EventType.RoomMessage) return false;

        const content = event.getContent();
        const mediaMsgTypes: string[] = [MsgType.Video, MsgType.Audio, MsgType.Image, MsgType.File];
        if (mediaMsgTypes.includes(content.msgtype!)) return true;
        if (typeof content.url === "string") return true;

        // Finally, it's probably not media
        return false;
    }

    /**
     * Determine if the media event in question supports being hidden in the timeline.
     * @param event Any matrix event.
     * @returns `true` if the media can be hidden, otherwise `false`.
     */
    public static canHide(event: MatrixEvent): boolean {
        if (!event) return false;
        if (event.isRedacted()) return false;
        const content = event.getContent();
        const hideTypes: string[] = [MsgType.Video, MsgType.Image];
        if (hideTypes.includes(content.msgtype!)) return true;
        return false;
    }
}
