import { JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Body from "./Body";
import TopLoader from "@/components/TopLoader";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { isAnniversaryActive } from "@/lib/time/anniversary";

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    variable: "--font-jetbrains-mono",
});

const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://predator.raunakm.xyz"
).replace(/\/$/, "");

export const metadata: Metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: "Playlist Predator",
        template: "%s | Playlist Predator",
    },
    description: "An app to manage and enhance your YouTube playlists.",
    applicationName: "Playlist Predator",
    keywords: [
        "Playlist Predator",
        "YouTube playlist manager",
        "YouTube playlist progress tracker",
        "YouTube playlist analyzer",
        "compare YouTube playlists",
    ],
    alternates: {
        canonical: "./",
    },
    robots: {
        index: true,
        follow: true,
    },
    openGraph: {
        type: "website",
        url: siteUrl,
        siteName: "Playlist Predator",
        title: "Playlist Predator",
        description:
            "Analyze, organize, and track progress across YouTube playlists and videos.",
        images: [
            {
                url: "/preview.png",
                width: 1200,
                height: 630,
                alt: "Playlist Predator",
            },
        ],
    },
    twitter: {
        card: "summary_large_image",
        title: "Playlist Predator",
        description:
            "Analyze, organize, and track progress across YouTube playlists and videos.",
        images: ["/preview.png"],
    },
    manifest: "/manifest.webmanifest",
    icons: {
        icon: ["/favicon.ico"],
        apple: "/apple-touch-icon.png",
    },
    appleWebApp: {
        capable: true,
        title: "Playlist Predator",
        statusBarStyle: "default",
    },
    formatDetection: {
        telephone: false,
    },
};

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#ffffff" },
        { media: "(prefers-color-scheme: dark)", color: "#09090b" },
    ],
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const anniversary = isAnniversaryActive();
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Playlist Predator",
        alternateName: "Predator",
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web",
        url: siteUrl,
        screenshot: `${siteUrl}/preview.png`,
        description:
            "Analyze, organize, and track progress across YouTube playlists and videos.",
        author: {
            "@type": "Person",
            name: "Raunak Manna",
            url: "https://github.com/RaunakDiesFromCode",
        },
        featureList: [
            "YouTube playlist duration and watch-time analysis",
            "Playback speed time calculator (1x to 2x)",
            "Video and chapter progress tracking",
            "Side-by-side YouTube playlist comparison",
        ],
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
    };

    return (
        <html
            lang="en"
            suppressHydrationWarning
            data-anniversary={anniversary ? "true" : undefined}
            className={`${jetbrainsMono.variable} font-sans antialiased${anniversary ? " anniversary" : ""}`}
        >
            <Body>
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
                <TopLoader />
                {children}
                <Analytics />
            </Body>
        </html>
    );
}
