import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { analyzePlaylist } from "@/lib/youtube/playlist";
import { extractChaptersFromDescription } from "@/lib/youtube/chapters";
import { loadServerProgress } from "@/lib/progress/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PlaylistAnalysisResponse } from "@/types/playlist";
import type { VideoStatus } from "@/types/progress";

export type ProgressUpdateEvent = {
    videoId: string;
    position: number;
    status: VideoStatus;
};

export type CreatePredAIToolsOptions = {
    playlistId: string;
    userId: string;
    initialData?: PlaylistAnalysisResponse | null;
    onProgressUpdated?: (updates: ProgressUpdateEvent[]) => void;
};

const STATUS_VALUES = ["NONE", "DONE", "REWATCH", "SKIP"] as const;

/**
 * Creates the LangGraph toolset scoped to a specific user and playlist.
 * Keeping this in a factory ensures the LLM never has to pass or spoof userId/playlistId.
 */
export function createPredAITools({
    playlistId,
    userId,
    initialData,
    onProgressUpdated,
}: CreatePredAIToolsOptions) {
    // Helper shared by tools so we only fetch playlist metadata once per turn if needed
    let cachedAnalysis: PlaylistAnalysisResponse | null = initialData ?? null;

    async function getAnalysis(): Promise<PlaylistAnalysisResponse> {
        if (!cachedAnalysis) {
            cachedAnalysis = await analyzePlaylist({ playlistUrl: playlistId });
        }
        return cachedAnalysis;
    }

    const getPlaylistVideos = tool(
        async ({ startPosition, endPosition, statusFilter }) => {
            const [analysis, progress] = await Promise.all([
                getAnalysis(),
                loadServerProgress(playlistId),
            ]);

            const enriched = analysis.videos.map((v) => ({
                position: v.position,
                videoId: v.videoId,
                title: v.title,
                duration: v.durationFormatted,
                status: (progress[v.videoId]?.status ?? "NONE") as VideoStatus,
            }));

            const doneCount = enriched.filter((v) => v.status === "DONE").length;
            const rewatchCount = enriched.filter(
                (v) => v.status === "REWATCH",
            ).length;
            const skippedCount = enriched.filter(
                (v) => v.status === "SKIP",
            ).length;
            const remainingCount = enriched.filter(
                (v) => v.status === "NONE",
            ).length;
            const nextUp = enriched.find((v) => v.status === "NONE") ?? null;

            let filtered = enriched;
            if (statusFilter && statusFilter !== "ALL") {
                filtered = filtered.filter((v) => v.status === statusFilter);
            }
            if (startPosition !== undefined) {
                filtered = filtered.filter((v) => v.position >= startPosition);
            }
            if (endPosition !== undefined) {
                filtered = filtered.filter((v) => v.position <= endPosition);
            }

            // Cap returned slice to 50 items to stay within token budget
            const sliced = filtered.slice(0, 50);

            const header = [
                `Playlist: ${analysis.playlist.title} | Channel: ${analysis.playlist.channelTitle}`,
                `Progress: ${doneCount}/${enriched.length} done, ${rewatchCount} rewatch, ${skippedCount} skipped, ${remainingCount} remaining | Total: ${analysis.summary.totalDuration} | Next: ${nextUp ? `#${nextUp.position} (${nextUp.title})` : "None"}`,
                `Showing ${sliced.length} of ${filtered.length} matching videos (position | status | duration | title):`,
            ];

            const lines = sliced.map(
                (v) => `${v.position} | ${v.status} | ${v.duration} | ${v.title}`,
            );

            if (filtered.length > sliced.length) {
                lines.push(
                    `... (${filtered.length - sliced.length} more; pass startPosition/endPosition to inspect further)`,
                );
            }

            return [...header, ...lines].join("\n");
        },
        {
            name: "get_playlist_videos",
            description:
                "Get the playlist summary, user's current progress counts, the next unwatched video, and a list of videos with their position, title, duration, and status (NONE, DONE, REWATCH, SKIP). Use startPosition/endPosition or statusFilter to inspect specific ranges.",
            schema: z.object({
                startPosition: z
                    .number()
                    .int()
                    .min(1)
                    .optional()
                    .describe("Optional 1-based start video position."),
                endPosition: z
                    .number()
                    .int()
                    .min(1)
                    .optional()
                    .describe("Optional 1-based end video position."),
                statusFilter: z
                    .enum(["ALL", "NONE", "DONE", "REWATCH", "SKIP"])
                    .optional()
                    .describe("Optional status filter. Defaults to ALL."),
            }),
        },
    );

    const getVideoDetails = tool(
        async ({ positions }) => {
            const [analysis, progress] = await Promise.all([
                getAnalysis(),
                loadServerProgress(playlistId),
            ]);

            const posSet = new Set(positions);
            const matched = analysis.videos.filter((v) =>
                posSet.has(v.position),
            );

            if (matched.length === 0) {
                return JSON.stringify({
                    error: "No videos found for the requested positions.",
                });
            }

            const details = matched.map((v) => {
                const description = v.description?.trim() ?? "";
                const chapters = description
                    ? extractChaptersFromDescription(description).slice(0, 15)
                    : [];
                const status = (progress[v.videoId]?.status ??
                    "NONE") as VideoStatus;
                const trimmedDesc =
                    description.length > 500
                        ? `${description.slice(0, 500)}...`
                        : description;

                const parts = [
                    `#${v.position} ${v.title} (${v.durationFormatted}, status: ${status})`,
                ];
                if (chapters.length > 0) {
                    const formatSec = (s: number) => {
                        const h = Math.floor(s / 3600);
                        const m = Math.floor((s % 3600) / 60);
                        const sec = s % 60;
                        return h > 0
                            ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
                            : `${m}:${String(sec).padStart(2, "0")}`;
                    };
                    parts.push(
                        `Chapters: ${chapters.map((c) => `${formatSec(c.startSeconds)} ${c.title}`).join(" | ")}`,
                    );
                }
                if (trimmedDesc) {
                    parts.push(`Description: ${trimmedDesc}`);
                }
                return parts.join("\n");
            });

            return details.join("\n---\n");
        },
        {
            name: "get_video_details",
            description:
                "Fetch detailed metadata (description, timestamped chapters, watch URL, published date, and current status) for specific video positions. Call this before explaining or referring to specific videos in depth.",
            schema: z.object({
                positions: z
                    .array(z.number().int().min(1))
                    .min(1)
                    .max(10)
                    .describe(
                        "1-based video positions to inspect (up to 10 at a time).",
                    ),
            }),
        },
    );

    const updateVideoStatus = tool(
        async ({ updates }) => {
            const analysis = await getAnalysis();
            const byPosition = new Map(
                analysis.videos.map((v) => [v.position, v]),
            );

            const resolved: ProgressUpdateEvent[] = [];
            const missingPositions: number[] = [];

            for (const item of updates) {
                const video = byPosition.get(item.position);
                if (!video) {
                    missingPositions.push(item.position);
                    continue;
                }
                resolved.push({
                    videoId: video.videoId,
                    position: item.position,
                    status: item.status,
                });
            }

            if (resolved.length === 0) {
                return JSON.stringify({
                    success: false,
                    error: `No matching videos found for positions: ${missingPositions.join(", ")}`,
                });
            }

            const supabase = await createSupabaseServerClient();
            const now = new Date().toISOString();

            const rows = resolved.map((r) => ({
                user_id: userId,
                playlist_id: playlistId,
                video_id: r.videoId,
                status: r.status,
                updated_at: now,
            }));

            const { error } = await supabase
                .from("playlist_progress")
                .upsert(rows, { onConflict: "user_id,playlist_id,video_id" });

            if (error) {
                return JSON.stringify({
                    success: false,
                    error: error.message,
                });
            }

            onProgressUpdated?.(resolved);

            return JSON.stringify({
                success: true,
                updated: resolved,
                missingPositions,
            });
        },
        {
            name: "update_video_status",
            description:
                "Update the watch status of one or more playlist videos in the database. Valid statuses: NONE (unwatched), DONE (completed), REWATCH (needs review), SKIP (skipped). Only call this when the user asks to mark, update, skip, reset, or rewatch videos.",
            schema: z.object({
                updates: z
                    .array(
                        z.object({
                            position: z
                                .number()
                                .int()
                                .min(1)
                                .describe("1-based video position in playlist."),
                            status: z
                                .enum(STATUS_VALUES)
                                .describe("New status for the video."),
                        }),
                    )
                    .min(1)
                    .max(50),
            }),
        },
    );

    const webSearch = tool(
        async ({ query }) => {
            const apiKey = process.env.TAVILY_API_KEY;
            if (!apiKey) {
                return JSON.stringify({
                    error: "TAVILY_API_KEY is not configured.",
                });
            }

            try {
                const response = await fetch("https://api.tavily.com/search", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        api_key: apiKey,
                        query,
                        max_results: 3,
                        include_answer: true,
                        search_depth: "basic",
                    }),
                });

                if (!response.ok) {
                    return JSON.stringify({
                        error: `Tavily API error: ${response.status}`,
                    });
                }

                const data = (await response.json()) as {
                    answer?: string;
                    results?: Array<{
                        title: string;
                        url: string;
                        content: string;
                    }>;
                };

                return JSON.stringify({
                    answer: data.answer ?? null,
                    results: (data.results ?? []).map((r) => ({
                        title: r.title,
                        url: r.url,
                        content: r.content.slice(0, 300),
                    })),
                });
            } catch (err) {
                return JSON.stringify({
                    error:
                        err instanceof Error
                            ? err.message
                            : "Web search failed.",
                });
            }
        },
        {
            name: "web_search",
            description:
                "Search the web with Tavily ONLY as a last resort when you are genuinely unsure or need real-time/post-training information (e.g., latest library versions, recent releases, breaking changes, or current events). Do NOT use this for standard concepts, tutorials, or questions you already know or can answer using playlist/video tools.",
            schema: z.object({
                query: z.string().min(1).describe("The search query."),
            }),
        },
    );

    return [getPlaylistVideos, getVideoDetails, updateVideoStatus, webSearch];
}
