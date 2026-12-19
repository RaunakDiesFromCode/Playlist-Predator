import type { Metadata } from "next";

import ComparisonClient from "@/components/comparison/comparison-client";
import { parseComparisonSlug } from "@/lib/comparison/comparison-slug";

type ComparePlaylistPageProps = {
    params: Promise<{
        ids: string;
    }>;
};

export async function generateMetadata({
    params,
}: ComparePlaylistPageProps): Promise<Metadata> {
    const { ids } = await params;

    return {
        title: "Compare Playlists",
        description:
            "Compare multiple YouTube playlists side by side before choosing what to study.",
        alternates: {
            canonical: `/compare/${ids}`,
        },
        robots: {
            index: false,
            follow: true,
        },
        openGraph: {
            title: "Compare Playlists | Playlist Predator",
            description:
                "Compare multiple YouTube playlists side by side before choosing what to study.",
            url: `/compare/${ids}`,
        },
        twitter: {
            title: "Compare Playlists | Playlist Predator",
            description:
                "Compare multiple YouTube playlists side by side before choosing what to study.",
        },
    };
}

export default async function ComparePlaylistPage({
    params,
}: ComparePlaylistPageProps) {
    const { ids } = await params;

    return <ComparisonClient initialInputs={parseComparisonSlug(ids)} />;
}
