import type { MetadataRoute } from "next";

const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://predator.raunakm.xyz"
).replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
    const disallowedPaths = [
        "/api/",
        "/admin/",
        "/auth/",
        "/join/",
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
    ];

    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                disallow: disallowedPaths,
            },
            {
                userAgent: [
                    "GPTBot",
                    "ChatGPT-User",
                    "ClaudeBot",
                    "anthropic-ai",
                    "PerplexityBot",
                    "Google-Extended",
                    "Applebot-Extended",
                    "Bytespider",
                    "CCBot",
                    "FacebookBot",
                    "Amazonbot",
                ],
                allow: "/",
                disallow: disallowedPaths,
            },
        ],
        sitemap: `${siteUrl}/sitemap.xml`,
    };
}
