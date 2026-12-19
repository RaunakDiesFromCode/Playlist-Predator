import { Suspense } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { analyzePlaylist } from "@/lib/youtube/playlist";
import { loadServerProgress } from "@/lib/progress/server";
import type { PlaylistAnalysisResponse } from "@/types/playlist";
import type { PlaylistProgress } from "@/types/progress";
import PlaylistClient from "./PlaylistClient";

type RouteParams = {
    playlistId: string;
};

const FILE_PATH_PATTERN = /\.[a-z0-9]{1,8}$/i;

export async function generateMetadata({
    params,
}: {
    params: Promise<RouteParams>;
}): Promise<Metadata> {
    const { playlistId } = await params;

    if (FILE_PATH_PATTERN.test(playlistId)) {
        return {
            title: "Not Found",
            robots: { index: false, follow: false },
        };
    }

    const playlist = await analyzeFromIdentifier(playlistId)
        .then((result) => result?.playlist ?? null)
        .catch(() => null);

    if (!playlist) {
        return {
            title: "Playlist Not Found",
            robots: { index: false, follow: false },
        };
    }

    const title = playlist.title || "Playlist Overview";
    const description = playlist.channelTitle
        ? `Analyze and track progress for ${playlist.title} from ${playlist.channelTitle}.`
        : "Analyze and track progress across a YouTube playlist or video chapters.";

    return {
        title,
        description,
        alternates: {
            canonical: `/${playlistId}`,
        },
        openGraph: {
            title: `${title} | Playlist Predator`,
            description,
            url: `/${playlistId}`,
        },
        twitter: {
            title: `${title} | Playlist Predator`,
            description,
        },
    };
}

export default async function Page(props: { params: Promise<RouteParams> }) {
    const { playlistId } = await props.params;

    if (FILE_PATH_PATTERN.test(playlistId)) {
        notFound();
    }

    const userAgent = (await headers()).get("user-agent") ?? "";
    const isMobile = /Mobi|Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(
        userAgent,
    );

    let initialData: PlaylistAnalysisResponse | null = null;
    const initialError: string | null = null;

    try {
        initialData = await analyzeFromIdentifier(playlistId);
    } catch {
        notFound();
    }

    if (!initialData) {
        notFound();
    }

    const initialProgress: PlaylistProgress =
        await loadServerProgress(playlistId);

    return (
        <Suspense fallback={null}>
            <PlaylistClient
                key={playlistId}
                playlistId={playlistId}
                isMobile={isMobile}
                initialData={initialData}
                initialError={initialError}
                initialProgress={initialProgress}
            />
        </Suspense>
    );
}

async function analyzeFromIdentifier(playlistId: string) {
    const playlistUrl = `https://youtube.com/playlist?list=${playlistId}`;
    const videoUrl = `https://youtube.com/watch?v=${playlistId}`;

    try {
        return await analyzePlaylist({ playlistUrl });
    } catch {
        return analyzePlaylist({ playlistUrl: videoUrl });
    }
}
