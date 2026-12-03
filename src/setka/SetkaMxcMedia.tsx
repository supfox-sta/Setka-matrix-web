/*
Copyright 2026 Setka Matrix
SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only
*/

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { type MatrixClient } from "matrix-js-sdk/src/matrix";

import {
    isSetkaMxcVideo,
    markSetkaMxcAsVideo,
    mxcToDownloadUrl,
    mxcToThumbnailUrl,
} from "./setkaMxcMediaUtils";
import { getCachedAuthedAvatarUrl, resolveAuthedAvatarFallbackUrl } from "./setkaAuthedAvatarCache";

export function useAuthedSetkaMediaUrl(client: MatrixClient, url: string | null | undefined): string | undefined {
    const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(() =>
        url ? getCachedAuthedAvatarUrl(url) : undefined,
    );

    useEffect(() => {
        if (!url) {
            setResolvedUrl(undefined);
            return;
        }
        const cached = getCachedAuthedAvatarUrl(url);
        if (cached) {
            setResolvedUrl(cached);
            return;
        }
        let cancelled = false;
        void resolveAuthedAvatarFallbackUrl(client, url).then((authed: string | null) => {
            if (!cancelled) {
                setResolvedUrl(authed ?? url);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [client, url]);

    return resolvedUrl;
}

interface BackgroundProps {
    client: MatrixClient;
    mxc: string;
    className?: string;
    /** When true, render as looping video (from profile API or upload). */
    forceVideo?: boolean;
    width?: number;
    height?: number;
    method?: string;
}

/** Renders image, animated GIF, or looping video for Setka profile/cover MXC URLs with auth support. */
export const SetkaMxcBackground: React.FC<BackgroundProps> = ({
    client,
    mxc,
    className,
    forceVideo = false,
}) => {
    const downloadUrl = useMemo(() => mxcToDownloadUrl(client, mxc), [client, mxc]);
    const authedUrl = useAuthedSetkaMediaUrl(client, downloadUrl);
    const [preferVideo, setPreferVideo] = useState(() => forceVideo || isSetkaMxcVideo(mxc));

    useEffect(() => {
        if (forceVideo) setPreferVideo(true);
    }, [forceVideo]);

    const onImageError = useCallback(() => {
        markSetkaMxcAsVideo(mxc);
        setPreferVideo(true);
    }, [mxc]);

    if (!authedUrl) return null;

    if (preferVideo) {
        return (
            <video
                className={className}
                src={authedUrl}
                autoPlay
                loop
                muted
                playsInline
                aria-hidden
            />
        );
    }

    return <img className={className} src={authedUrl} alt="" aria-hidden onError={onImageError} />;
};

interface AvatarProps {
    client: MatrixClient;
    mxc: string;
    className?: string;
    size?: number;
    forceVideo?: boolean;
}

/** Round video or image avatar for Setka Plus profiles. */
export const SetkaMxcAvatar: React.FC<AvatarProps> = ({
    client,
    mxc,
    className,
    size = 96,
    forceVideo = false,
}) => {
    const thumbnailUrl = useMemo(() => mxcToThumbnailUrl(client, mxc, size, size, "crop"), [client, mxc, size]);
    const downloadUrl = useMemo(() => mxcToDownloadUrl(client, mxc), [client, mxc]);
    const [preferVideo, setPreferVideo] = useState(() => forceVideo || isSetkaMxcVideo(mxc));
    const authedThumbUrl = useAuthedSetkaMediaUrl(client, !preferVideo ? thumbnailUrl : undefined);
    const authedVideoUrl = useAuthedSetkaMediaUrl(client, preferVideo ? downloadUrl : undefined);

    const onImageError = useCallback(() => {
        markSetkaMxcAsVideo(mxc);
        setPreferVideo(true);
    }, [mxc]);

    if (!thumbnailUrl && !downloadUrl) return null;

    if (preferVideo) {
        if (!authedVideoUrl) return null;
        return (
            <video
                className={className}
                src={authedVideoUrl}
                autoPlay
                loop
                muted
                playsInline
                aria-hidden
            />
        );
    }

    if (!authedThumbUrl) return null;

    return <img className={className} src={authedThumbUrl} alt="" aria-hidden onError={onImageError} />;
};
