import { NextRequest, NextResponse } from "next/server";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOrCreateConversation } from "@/lib/predai/db";
import { createPredAIGraph } from "@/lib/predai/graph";
import type { ChatMessage, PredAIStreamEvent } from "@/types/predai";
import type { PlaylistAnalysisResponse } from "@/types/playlist";

function extractTextContent(content: unknown): string {
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
        return content
            .map((part) => {
                if (typeof part === "string") return part;
                if (
                    part &&
                    typeof part === "object" &&
                    "type" in part &&
                    part.type === "text" &&
                    "text" in part &&
                    typeof part.text === "string"
                ) {
                    return part.text;
                }
                return "";
            })
            .join("");
    }
    return "";
}

export async function POST(req: NextRequest) {
    const supabase = await createSupabaseServerClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!process.env.GROQ_API_KEY) {
        return NextResponse.json(
            { error: "GROQ_API_KEY is not configured." },
            { status: 500 },
        );
    }

    const body = await req.json();
    const messages: ChatMessage[] = body.messages ?? [];
    const playlistId: string | undefined = body.playlistId;
    const initialData: PlaylistAnalysisResponse | null | undefined =
        body.initialData;

    if (!playlistId) {
        return NextResponse.json(
            { error: "playlistId is required" },
            { status: 400 },
        );
    }

    const conversationId = await getOrCreateConversation(playlistId, user.id);

    const lcMessages = messages.map((m) =>
        m.role === "user"
            ? new HumanMessage(m.content)
            : new AIMessage(m.content),
    );

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
        async start(controller) {
            const sendEvent = (event: PredAIStreamEvent) => {
                controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
                );
            };

            try {
                const graph = createPredAIGraph({
                    playlistId,
                    userId: user.id,
                    initialData,
                    onProgressUpdated: (updates) => {
                        sendEvent({ type: "progress_updated", updates });
                    },
                });

                const eventStream = graph.streamEvents(
                    {
                        messages: lcMessages,
                        playlistId,
                        userId: user.id,
                    },
                    {
                        version: "v2",
                        signal: req.signal,
                    },
                );

                for await (const event of eventStream) {
                    if (event.event === "on_tool_start") {
                        sendEvent({ type: "tool_start", tool: event.name });
                    } else if (event.event === "on_chat_model_stream") {
                        const chunkText = extractTextContent(
                            event.data?.chunk?.content,
                        );
                        if (chunkText) {
                            sendEvent({ type: "token", content: chunkText });
                        }
                    }
                }

                sendEvent({ type: "done", conversationId });
            } catch (err) {
                console.error("[PredAI] Stream error:", err);
                sendEvent({
                    type: "error",
                    error:
                        err instanceof Error
                            ? err.message
                            : "Failed to generate response.",
                });
            } finally {
                controller.close();
            }
        },
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Conversation-Id": conversationId,
        },
    });
}
