"use client";

import { useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

const TOUR_STORAGE_KEY = "playlist_predator_tour_seen";

export function triggerAppTour() {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("start-app-tour"));
    }
}

export default function AppTour() {
    const pathname = usePathname();
    const driverRef = useRef<ReturnType<typeof driver> | null>(null);

    const runTour = useCallback(() => {
        // Destroy existing instance if active
        if (driverRef.current) {
            try {
                driverRef.current.destroy();
            } catch {}
        }

        const steps: DriveStep[] = [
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
                        "Switch between dark and light themes, manage your account, or relaunch this interactive walkthrough anytime from here.",
                    side: "bottom",
                    align: "end",
                },
            },
        ];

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
                    localStorage.setItem(TOUR_STORAGE_KEY, "true");
                } catch {}
                driverRef.current = null;
            },
            onCloseClick: () => {
                try {
                    localStorage.setItem(TOUR_STORAGE_KEY, "true");
                } catch {}
                driverInstance.destroy();
            },
        });

        driverRef.current = driverInstance;
        driverInstance.drive();
    }, []);

    // Listen for custom trigger event
    useEffect(() => {
        const handleStart = () => {
            // Small timeout to allow any open dropdown menus to close cleanly
            setTimeout(() => {
                runTour();
            }, 120);
        };

        window.addEventListener("start-app-tour", handleStart);
        return () => {
            window.removeEventListener("start-app-tour", handleStart);
        };
    }, [runTour]);

    // Handle initial visit or ?tour=true query param
    useEffect(() => {
        if (pathname !== "/") return;

        try {
            const params = new URLSearchParams(window.location.search);
            const hasTourParam = params.get("tour") === "true";

            if (hasTourParam) {
                // Clear the parameter from the URL cleanly
                window.history.replaceState({}, "", window.location.pathname);
                const timer = setTimeout(() => {
                    runTour();
                }, 300);
                return () => clearTimeout(timer);
            }

            // First-time user automatic launch
            const hasSeen = localStorage.getItem(TOUR_STORAGE_KEY);
            if (!hasSeen) {
                const timer = setTimeout(() => {
                    runTour();
                }, 800);
                return () => clearTimeout(timer);
            }
        } catch {}
    }, [pathname, runTour]);

    return null;
}
