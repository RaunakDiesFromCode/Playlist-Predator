"use client";

import { useEffect, useRef, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

const TOUR_KEYS = {
    home: "playlist_predator_tour_home",
    playlist: "playlist_predator_tour_playlist",
    compare: "playlist_predator_tour_compare",
};

export function triggerAppTour() {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("start-app-tour"));
    }
}

export default function AppTour() {
    const pathname = usePathname();
    const router = useRouter();
    const driverRef = useRef<ReturnType<typeof driver> | null>(null);

    const getTourType = useCallback((path: string): "home" | "compare" | "playlist" | "other" => {
        if (path === "/") return "home";
        if (path.startsWith("/compare")) return "compare";
        if (
            !path.startsWith("/insights") &&
            !path.startsWith("/admin") &&
            !path.startsWith("/login") &&
            !path.startsWith("/auth") &&
            path.length > 1
        ) {
            return "playlist";
        }
        return "other";
    }, []);

    const runTour = useCallback((explicitType?: "home" | "compare" | "playlist") => {
        const currentType = explicitType ?? getTourType(pathname);

        // If on an unsupported page (like /insights or /admin), redirect to home with ?tour=true
        if (currentType === "other") {
            router.push("/?tour=true");
            return;
        }

        // Destroy existing instance if active
        if (driverRef.current) {
            try {
                driverRef.current.destroy();
            } catch {}
        }

        let steps: DriveStep[] = [];
        let storageKey = TOUR_KEYS.home;

        if (currentType === "home") {
            storageKey = TOUR_KEYS.home;
            steps = [
                {
                    element: "#tour-brand",
                    popover: {
                        title: "Welcome to Playlist Predator",
                        description:
                            "Calculate watch times at different playback speeds, track video completions, and organize YouTube playlists without distraction.",
                        side: "bottom",
                        align: "start",
                    },
                },
                {
                    element: "#home-playlist-input",
                    popover: {
                        title: "Analyze Playlists & Videos",
                        description:
                            "Paste any YouTube playlist URL, mix, or video link here and press Enter. You'll get instant duration stats, speed adjustments, and progress tracking.",
                        side: "bottom",
                        align: "center",
                    },
                },
                {
                    element: () => {
                        const sidebar = document.getElementById("tour-sidebar");
                        if (sidebar && sidebar.clientWidth > 0 && sidebar.clientHeight > 0) {
                            return sidebar;
                        }
                        return (
                            document.getElementById("tour-sidebar-toggle") ||
                            document.getElementById("tour-brand") ||
                            document.body
                        );
                    },
                    popover: {
                        title: "Your Library & History",
                        description:
                            "Access your saved playlists, search your library, and switch between playlists anytime from the sidebar.",
                        side: "right",
                        align: "start",
                    },
                },
                {
                    element: "#tour-compare-btn",
                    popover: {
                        title: "Compare Playlists",
                        description:
                            "Deciding between tutorials or courses? Compare lengths, speed estimates, and video counts side-by-side.",
                        side: "top",
                        align: "center",
                    },
                },
                {
                    element: "#tour-profile-menu",
                    popover: {
                        title: "Profile & Tour Restart",
                        description:
                            "Switch between dark and light themes, manage your account, or relaunch this walkthrough anytime from here.",
                        side: "bottom",
                        align: "end",
                    },
                },
            ];
        } else if (currentType === "playlist") {
            storageKey = TOUR_KEYS.playlist;
            steps = [
                {
                    element: () =>
                        document.getElementById("tour-playlist-overview") ||
                        document.getElementById("tour-brand") ||
                        document.body,
                    popover: {
                        title: "Playlist Reality Check",
                        description:
                            "See total duration, remaining watch time at 1x-2x speeds, and your completion percentage at a glance.",
                        side: "bottom",
                        align: "start",
                    },
                },
                {
                    element: () =>
                        document.getElementById("tour-playlist-speeds") ||
                        document.getElementById("tour-playlist-overview") ||
                        document.body,
                    popover: {
                        title: "Playback Speed Estimator",
                        description:
                            "Select your preferred playback speed to calculate the realistic time you'll need to complete this playlist.",
                        side: "top",
                        align: "center",
                    },
                },
                {
                    element: () =>
                        document.getElementById("tour-video-search") ||
                        document.getElementById("tour-video-filter") ||
                        document.body,
                    popover: {
                        title: "Search & Filter Videos",
                        description:
                            "Quickly find videos by title, channel name, or sequence number, or filter videos by completion state (Done, Rewatch, Skip).",
                        side: "top",
                        align: "center",
                    },
                },
                {
                    element: () =>
                        document.getElementById("tour-first-video-card") ||
                        document.querySelector(".playlist-video-card-item") ||
                        document.body,
                    popover: {
                        title: "Track Your Video Progress",
                        description:
                            "Mark videos as Done, Rewatch, or Skip. Your progress updates your stats and syncs automatically across your devices.",
                        side: "top",
                        align: "center",
                    },
                },
                {
                    element: "#tour-profile-menu",
                    popover: {
                        title: "Relaunch Anytime",
                        description:
                            "You can restart this playlist tour or switch app themes anytime from the profile menu.",
                        side: "bottom",
                        align: "end",
                    },
                },
            ];
        } else if (currentType === "compare") {
            storageKey = TOUR_KEYS.compare;
            steps = [
                {
                    element: () =>
                        document.getElementById("tour-compare-card") ||
                        document.getElementById("tour-brand") ||
                        document.body,
                    popover: {
                        title: "Compare Playlists Side by Side",
                        description:
                            "Compare durations, video counts, and speed adjustments across multiple playlists before starting.",
                        side: "bottom",
                        align: "start",
                    },
                },
                {
                    element: () =>
                        document.getElementById("tour-compare-inputs") ||
                        document.getElementById("tour-compare-card") ||
                        document.body,
                    popover: {
                        title: "Add Playlist URLs or IDs",
                        description:
                            "Paste 2 to 4 YouTube playlist links or IDs to compare their length and pacing.",
                        side: "bottom",
                        align: "center",
                    },
                },
                {
                    element: () =>
                        document.getElementById("tour-compare-add-btn") ||
                        document.body,
                    popover: {
                        title: "Add More Playlists",
                        description:
                            "Add additional inputs to compare up to 4 playlists simultaneously.",
                        side: "top",
                        align: "start",
                    },
                },
                {
                    element: () =>
                        document.getElementById("tour-compare-submit-btn") ||
                        document.body,
                    popover: {
                        title: "Run Comparison",
                        description:
                            "Click Compare to view side-by-side tables, shortest vs longest highlights, and speed breakdowns.",
                        side: "top",
                        align: "center",
                    },
                },
                {
                    element: "#tour-profile-menu",
                    popover: {
                        title: "Help & Profile",
                        description:
                            "Restart the compare walkthrough or toggle themes anytime from the profile menu.",
                        side: "bottom",
                        align: "end",
                    },
                },
            ];
        }

        const driverInstance = driver({
            steps,
            animate: true,
            overlayOpacity: 0.65,
            stagePadding: 6,
            stageRadius: 0,
            popoverClass: "pp-tour-popover",
            showProgress: true,
            progressText: "{{current}} of {{total}}",
            nextBtnText: "Next",
            prevBtnText: "Back",
            doneBtnText: "Got it",
            allowClose: true,
            onDestroyed: () => {
                try {
                    localStorage.setItem(storageKey, "true");
                    // Also mark old general key for backwards compatibility
                    localStorage.setItem("playlist_predator_tour_seen", "true");
                } catch {}
                driverRef.current = null;
            },
            onCloseClick: () => {
                try {
                    localStorage.setItem(storageKey, "true");
                    localStorage.setItem("playlist_predator_tour_seen", "true");
                } catch {}
                driverInstance.destroy();
            },
        });

        driverRef.current = driverInstance;
        driverInstance.drive();
    }, [pathname, getTourType, router]);

    // Listen for custom trigger event (e.g. from Profile menu or Tour button)
    useEffect(() => {
        const handleStart = () => {
            setTimeout(() => {
                runTour();
            }, 120);
        };

        window.addEventListener("start-app-tour", handleStart);
        return () => {
            window.removeEventListener("start-app-tour", handleStart);
        };
    }, [runTour]);

    // Handle initial visit or ?tour=true query param for each page type
    useEffect(() => {
        const tourType = getTourType(pathname);
        if (tourType === "other") return;

        try {
            const params = new URLSearchParams(window.location.search);
            const hasTourParam = params.get("tour") === "true";

            if (hasTourParam) {
                window.history.replaceState({}, "", window.location.pathname);
                const timer = setTimeout(() => {
                    runTour(tourType);
                }, 350);
                return () => clearTimeout(timer);
            }

            const storageKey = TOUR_KEYS[tourType];
            const hasSeen = localStorage.getItem(storageKey);
            if (!hasSeen) {
                const timer = setTimeout(() => {
                    runTour(tourType);
                }, tourType === "playlist" ? 850 : 700);
                return () => clearTimeout(timer);
            }
        } catch {}
    }, [pathname, getTourType, runTour]);

    return null;
}
