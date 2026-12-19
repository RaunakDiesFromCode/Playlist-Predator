import type { Metadata } from "next";

import ComparisonClient from "@/components/comparison/comparison-client";

export const metadata: Metadata = {
    title: "Compare Playlists",
    description:
        "Compare multiple YouTube playlists side by side before choosing what to study.",
    alternates: {
        canonical: "/compare",
    },
    openGraph: {
        title: "Compare Playlists | Playlist Predator",
        description:
            "Compare multiple YouTube playlists side by side before choosing what to study.",
        url: "/compare",
    },
    twitter: {
        title: "Compare Playlists | Playlist Predator",
        description:
            "Compare multiple YouTube playlists side by side before choosing what to study.",
    },
};

const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://predator.raunakm.xyz"
).replace(/\/$/, "");

export default function ComparePage() {
    const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: siteUrl,
            },
            {
                "@type": "ListItem",
                position: 2,
                name: "Compare Playlists",
                item: `${siteUrl}/compare`,
            },
        ],
    };

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(breadcrumbJsonLd),
                }}
            />
            <ComparisonClient />
        </>
    );
}
