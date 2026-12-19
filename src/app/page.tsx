import type { Metadata } from "next";

import HomeClient from "./HomeClient";

export const metadata: Metadata = {
    title: {
        absolute:
            "Playlist Predator — YouTube Playlist Analyzer & Progress Tracker",
    },
    description:
        "Analyze YouTube playlist duration, calculate watch time at any playback speed, track video progress, and compare playlists side by side.",
    alternates: {
        canonical: "/",
    },
    openGraph: {
        title: "Playlist Predator — YouTube Playlist Analyzer & Progress Tracker",
        description:
            "Analyze YouTube playlist duration, calculate watch time at any playback speed, track video progress, and compare playlists side by side.",
        url: "/",
    },
    twitter: {
        title: "Playlist Predator — YouTube Playlist Analyzer & Progress Tracker",
        description:
            "Analyze YouTube playlist duration, calculate watch time at any playback speed, track video progress, and compare playlists side by side.",
    },
};

export default function HomePage() {
    return <HomeClient />;
}
