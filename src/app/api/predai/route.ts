import { NextRequest, NextResponse } from "next/server";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOrCreateConversation } from "@/lib/predai/db";
import { createPredAIGraph } from "@/lib/predai/graph";
import type { ChatMessage, PredAIStreamEvent } from "@/types/predai";
import type { PlaylistAnalysisResponse } from "@/types/playlist";

const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_CHARS = 5_000;

function stripThinkTags(text: string): string {
    return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

function trimHistory(messages: ChatMessage[]): ChatMessage[] {
    const recent = messages.slice(-MAX_HISTORY_MESSAGES);
    const kept: ChatMessage[] = [];
    let totalChars = 0;

    for (let i = recent.length - 1; i >= 0; i--) {
        const msg = recent[i];
        const cleaned =
            msg.role === "assistant"
                ? { ...msg, content: stripThinkTags(msg.content) }
                : msg;
        const len = cleaned.content.length;

        if (kept.length > 0 && totalChars + len > MAX_HISTORY_CHARS) {
            break;
        }
        totalChars += len;
        kept.unshift(cleaned);
    }

    return kept;
}

function extractChunkParts(chunk: unknown): {
    text: string;
    thinking: string;
} {
    if (!chunk || typeof chunk !== "object") {
        return { text: "", thinking: "" };
    }

    const record = chunk as Record<string, unknown>;
    let thinking = "";
    let text = "";

    const extra = record.additional_kwargs as
        | Record<string, unknown>
        | undefined;
    if (extra) {
        if (typeof extra.reasoning_content === "string") {
            thinking += extra.reasoning_content;
        } else if (typeof extra.reasoning === "string") {
            thinking += extra.reasoning;
        }
    }

    const content = record.content;
    if (typeof content === "string") {
        text += content;
    } else if (Array.isArray(content)) {
        for (const part of content) {
            if (typeof part === "string") {
                text += part;
            } else if (part && typeof part === "object") {
                const p = part as Record<string, unknown>;
                if (
                    (p.type === "thinking" || p.type === "reasoning") &&
                    typeof p.thinking === "string"
                ) {
                    thinking += p.thinking;
                } else if (
                    (p.type === "thinking" || p.type === "reasoning") &&
                    typeof p.reasoning === "string"
                ) {
                    thinking += p.reasoning;
                } else if (p.type === "text" && typeof p.text === "string") {
                    text += p.text;
                }
            }
        }
    }

    return { text, thinking };
}

/**
 * Stateful parser that separates `<think>...</think>` blocks from regular
 * response tokens across arbitrary SSE chunk boundaries.
 */
function createThinkTagSplitter(
    onThinking: (text: string) => void,
    onToken: (text: string) => void,
) {
    let inThink = false;
    let buffer = "";

    const OPEN_TAG = "<think>";
    const CLOSE_TAG = "</think>";

    function trailingPartialMatch(str: string, tag: string): number {
        const maxCheck = Math.min(str.length, tag.length - 1);
        for (let len = maxCheck; len > 0; len--) {
            if (str.endsWith(tag.slice(0, len))) {
                return len;
            }
        }
        return 0;
    }

    function push(chunk: string) {
        if (!chunk) return;
        buffer += chunk;

        while (buffer.length > 0) {
            const tag = inThink ? CLOSE_TAG : OPEN_TAG;
            const idx = buffer.indexOf(tag);

            if (idx !== -1) {
                const before = buffer.slice(0, idx);
                if (before) {
                    if (inThink) onThinking(before);
                    else onToken(before);
                }
                buffer = buffer.slice(idx + tag.length);
                inThink = !inThink;
                continue;
            }

            const partial = trailingPartialMatch(buffer, tag);
            const safeEnd = buffer.length - partial;
            if (safeEnd > 0) {
                const safe = buffer.slice(0, safeEnd);
                if (inThink) onThinking(safe);
                else onToken(safe);
                buffer = buffer.slice(safeEnd);
            }
            break;
        }
    }

    function flush() {
        if (!buffer) return;
        if (inThink) onThinking(buffer);
        else onToken(buffer);
        buffer = "";
    }

    return { push, flush };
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

    const trimmedMessages = trimHistory(messages);
    const lcMessages = trimmedMessages.map((m) =>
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

                const splitter = createThinkTagSplitter(
                    (thinking) => sendEvent({ type: "thinking", content: thinking }),
                    (token) => sendEvent({ type: "token", content: token }),
                );

                for await (const event of eventStream) {
                    if (event.event === "on_tool_start") {
                        splitter.flush();
                        sendEvent({ type: "tool_start", tool: event.name });
                    } else if (event.event === "on_chat_model_stream") {
                        const { text, thinking } = extractChunkParts(
                            event.data?.chunk,
                        );
                        if (thinking) {
                            sendEvent({ type: "thinking", content: thinking });
                        }
                        if (text) {
                            splitter.push(text);
                        }
                    }
                }

                splitter.flush();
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
