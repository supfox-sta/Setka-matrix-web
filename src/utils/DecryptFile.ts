/*
Copyright 2024 New Vector Ltd.
Copyright 2016-2018 , 2021 The Matrix.org Foundation C.I.C.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

// Pull in the encryption lib so that we can decrypt attachments.
import encrypt from "matrix-encrypt-attachment";
import { parseErrorResponse } from "matrix-js-sdk/src/matrix";
import { type EncryptedFile, type MediaEventInfo } from "matrix-js-sdk/src/types";

import { mediaFromContent } from "../customisations/Media";
import { getBlobSafeMimeType } from "./blobs";
import { withTimeout } from "./withTimeout";
import { readPersistentMediaBlob, writePersistentMediaBlob } from "../setka/setkaPersistentMediaCache";

const DECRYPT_TIMEOUT_MS = 120_000;
const MAX_DECRYPT_MEMORY_CACHE = 120;
const decryptedMemoryCache = new Map<string, Blob>();
const inFlightDecrypts = new Map<string, Promise<Blob>>();

function rememberDecryptedBlob(key: string, blob: Blob): void {
    if (decryptedMemoryCache.has(key)) {
        decryptedMemoryCache.delete(key);
    }
    decryptedMemoryCache.set(key, blob);
    while (decryptedMemoryCache.size > MAX_DECRYPT_MEMORY_CACHE) {
        const oldestKey = decryptedMemoryCache.keys().next().value;
        if (oldestKey === undefined) break;
        decryptedMemoryCache.delete(oldestKey);
    }
}

export class DownloadError extends Error {
    public constructor(e: Error) {
        super(e.message);
        this.name = "DownloadError";
        this.stack = e.stack;
    }
}

export class DecryptError extends Error {
    public constructor(e: Error) {
        super(e.message);
        this.name = "DecryptError";
        this.stack = e.stack;
    }
}

/**
 * Decrypt a file attached to a matrix event.
 * @param {EncryptedFile} file The encrypted file information taken from the matrix event.
 *   This passed to [link]{@link https://github.com/matrix-org/matrix-encrypt-attachment}
 *   as the encryption info object, so will also have the those keys in addition to
 *   the keys below.
 * @param {MediaEventInfo} info The info parameter taken from the matrix event.
 * @returns {Promise<Blob>} Resolves to a Blob of the file.
 */
export async function decryptFile(file?: EncryptedFile, info?: MediaEventInfo): Promise<Blob> {
    const cacheKey = file?.url ? `decrypt:${file.url}|${file.hashes?.sha256 ?? ""}|${info?.mimetype ?? ""}` : "";
    if (cacheKey) {
        const memHit = decryptedMemoryCache.get(cacheKey);
        if (memHit) {
            rememberDecryptedBlob(cacheKey, memHit);
            return memHit;
        }
        const pending = inFlightDecrypts.get(cacheKey);
        if (pending) return pending;
    }

    const task = (async (): Promise<Blob> => {
        if (cacheKey) {
            const diskHit = await readPersistentMediaBlob(cacheKey);
            if (diskHit) {
                rememberDecryptedBlob(cacheKey, diskHit);
                return diskHit;
            }
        }

        // throws if file is falsy
        const media = mediaFromContent({ file });

        let responseData: ArrayBuffer;
        try {
            // Download the encrypted file as an array buffer.
            const response = await withTimeout<Response>(
                media.downloadSource(),
                DECRYPT_TIMEOUT_MS,
                "Media download timed out",
            );
            if (!response.ok) {
                throw parseErrorResponse(response, await response.text());
            }
            responseData = await withTimeout(
                response.arrayBuffer(),
                DECRYPT_TIMEOUT_MS,
                "Media download timed out",
            );
        } catch (e) {
            throw new DownloadError(e as Error);
        }

        try {
            // Decrypt the array buffer using the information taken from the event content.
            const dataArray = await withTimeout(
                encrypt.decryptAttachment(responseData, file!),
                DECRYPT_TIMEOUT_MS,
                "Media decryption timed out",
            );
            // Turn the array into a Blob and give it the correct MIME-type.

            // IMPORTANT: we must not allow scriptable mime-types into Blobs otherwise
            // they introduce XSS attacks if the Blob URI is viewed directly in the
            // browser (e.g. by copying the URI into a new tab or window.)
            // See warning at top of file.
            const mimetype = getBlobSafeMimeType(info?.mimetype?.split(";")[0].trim() ?? "");
            const blob = new Blob([dataArray], { type: mimetype });
            if (cacheKey) {
                rememberDecryptedBlob(cacheKey, blob);
                void writePersistentMediaBlob(cacheKey, blob);
            }
            return blob;
        } catch (e) {
            throw new DecryptError(e as Error);
        }
    })().finally(() => {
        if (cacheKey) inFlightDecrypts.delete(cacheKey);
    });

    if (cacheKey) {
        inFlightDecrypts.set(cacheKey, task);
    }
    return task;
}
