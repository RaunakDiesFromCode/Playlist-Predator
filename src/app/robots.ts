import type { MetadataRoute } from "next";

const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://predator.raunakm.xyz"
).replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                disallow: [
                    "/api/",
                    "/admin/",
                    "/auth/",
                    "/join/",
                    "/login",
                    "/register",
                    "/forgot-password",
                    "/reset-password",
                ],
            },
        ],
        sitemap: `${siteUrl}/sitemap.xml`,
    };
}
