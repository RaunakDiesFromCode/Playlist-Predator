"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2, Send, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { PlaylistAnalysisResponse } from "@/types/playlist";
import type {
    ChatMessage,
    PredAIProgressUpdate,
    PredAIStreamEvent,
} from "@/types/predai";

type PredAIProps = {
    playlistId: string;
    initialData: PlaylistAnalysisResponse | null;
    onProgressUpdated?: (updates: PredAIProgressUpdate[]) => void;
};

const TOOL_LABELS: Record<string, string> = {
    get_playlist_videos: "Checking playlist progress...",
    get_video_details: "Reading video details...",
    update_video_status: "Updating video status...",
    web_search: "Searching the web...",
};

const STARTER_PROMPTS = [
    "Where am I in this playlist?",
    "What should I watch next?",
    "Explain the next video's topics",
];

export default function PredAI({
    playlistId,
    initialData,
    onProgressUpdated,
}: PredAIProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [input, setInput] = useState("");
    const [isLoadingHistory, setIsLoadingHistory] = useState(true);
    const [isStreaming, setIsStreaming] = useState(false);
    const [activeTool, setActiveTool] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const scrollRef = useRef<HTMLDivElement>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        let cancelled = false;
        setIsLoadingHistory(true);

        fetch(`/api/predai/history?playlistId=${encodeURIComponent(playlistId)}`)
            .then(async (res) => {
                if (!res.ok) throw new Error("Failed to load chat history");
                return res.json();
            })
            .then((data) => {
                if (cancelled) return;
                setConversationId(data.conversationId ?? null);
                setMessages(data.messages ?? []);
            })
            .catch(() => {
                if (!cancelled) {
                    setError("Could not load previous messages.");
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoadingHistory(false);
                }
            });

        return () => {
            cancelled = true;
            abortRef.current?.abort();
        };
    }, [playlistId]);

    useEffect(() => {
        const el = scrollRef.current;
        if (el) {
            el.scrollTop = el.scrollHeight;
        }
    }, [messages, activeTool, isStreaming]);

    async function persistMessage(
        convId: string | null,
        role: "user" | "assistant",
        content: string,
    ) {
        if (!convId || !content.trim()) return;
        await fetch("/api/predai/message", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ conversationId: convId, role, content }),
        }).catch(() => {});
    }

    async function handleSend(text?: string) {
        const trimmed = (text ?? input).trim();
        if (!trimmed || isStreaming) return;

        setError(null);
        setInput("");

        const userMsg: ChatMessage = {
            id: crypto.randomUUID(),
            role: "user",
            content: trimmed,
            createdAt: Date.now(),
        };

        const assistantId = crypto.randomUUID();
        const assistantPlaceholder: ChatMessage = {
            id: assistantId,
            role: "assistant",
            content: "",
            createdAt: Date.now(),
        };

        const nextHistory = [...messages, userMsg];
        setMessages([...nextHistory, assistantPlaceholder]);
        setIsStreaming(true);
        setActiveTool(null);

        void persistMessage(conversationId, "user", trimmed);

        const controller = new AbortController();
        abortRef.current = controller;

        let accumulated = "";
        let resolvedConvId = conversationId;

        try {
            const response = await fetch("/api/predai", {
                method: "POST",
                signal: controller.signal,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    messages: nextHistory,
                    playlistId,
                    initialData,
                }),
            });

            if (!response.ok || !response.body) {
                const errBody = await response.json().catch(() => null);
                throw new Error(
                    errBody?.error ?? `Request failed (${response.status})`,
                );
            }

            const headerConvId = response.headers.get("X-Conversation-Id");
            if (headerConvId) {
                resolvedConvId = headerConvId;
                setConversationId(headerConvId);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n\n");
                buffer = lines.pop() ?? "";

                for (const line of lines) {
                    const trimmedLine = line.trim();
                    if (!trimmedLine.startsWith("data:")) continue;

                    const payload = trimmedLine.slice(5).trim();
                    if (!payload) continue;

                    const event = JSON.parse(payload) as PredAIStreamEvent;

                    if (event.type === "tool_start") {
                        setActiveTool(event.tool);
                    } else if (event.type === "progress_updated") {
                        onProgressUpdated?.(event.updates);
                    } else if (event.type === "token") {
                        setActiveTool(null);
                        accumulated += event.content;
                        setMessages((prev) =>
                            prev.map((m) =>
                                m.id === assistantId
                                    ? { ...m, content: accumulated }
                                    : m,
                            ),
                        );
                    } else if (event.type === "done") {
                        resolvedConvId = event.conversationId;
                        setConversationId(event.conversationId);
                    } else if (event.type === "error") {
                        throw new Error(event.error);
                    }
                }
            }

            if (accumulated.trim()) {
                void persistMessage(resolvedConvId, "assistant", accumulated);
            }
        } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") {
                if (accumulated.trim()) {
                    void persistMessage(
                        resolvedConvId,
                        "assistant",
                        accumulated,
                    );
                }
            } else {
                const msg =
                    err instanceof Error
                        ? err.message
                        : "Something went wrong.";
                setError(msg);
                setMessages((prev) =>
                    prev.filter(
                        (m) => m.id !== assistantId || m.content.trim() !== "",
                    ),
                );
            }
        } finally {
            setIsStreaming(false);
            setActiveTool(null);
            abortRef.current = null;
        }
    }

    return (
        <div className="flex h-full flex-col overflow-hidden">
            {/* Messages */}
            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-4 space-y-4"
            >
                {isLoadingHistory ? (
                    <div className="space-y-3">
                        <Skeleton className="h-10 w-3/4 rounded-none" />
                        <Skeleton className="h-16 w-full rounded-none" />
                        <Skeleton className="h-10 w-2/3 rounded-none" />
                    </div>
                ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                        <div className="flex h-12 w-12 items-center justify-center border border-border bg-muted">
                            <Sparkles className="h-6 w-6 text-muted-foreground" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-base font-semibold">PredAI</h2>
                            <p className="max-w-xs text-xs text-muted-foreground">
                                Ask about your progress, video topics, or ask me
                                to mark, skip, or rewatch videos for you.
                            </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2">
                            {STARTER_PROMPTS.map((prompt) => (
                                <Button
                                    key={prompt}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="rounded-none text-xs"
                                    onClick={() => void handleSend(prompt)}
                                >
                                    {prompt}
                                </Button>
                            ))}
                        </div>
                    </div>
                ) : (
                    messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={`flex flex-col gap-1 ${
                                msg.role === "user"
                                    ? "items-end"
                                    : "items-start"
                            }`}
                        >
                            <div
                                className={`max-w-[85%] border border-border px-3 py-2 text-sm ${
                                    msg.role === "user"
                                        ? "bg-primary text-primary-foreground"
                                        : "bg-card text-card-foreground"
                                }`}
                            >
                                {msg.role === "user" ? (
                                    <p className="whitespace-pre-wrap">
                                        {msg.content}
                                    </p>
                                ) : msg.content ? (
                                    <div className="markdown-body">
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                        >
                                            {msg.content}
                                        </ReactMarkdown>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>
                                            {activeTool
                                                ? (TOOL_LABELS[activeTool] ??
                                                  `Running ${activeTool}...`)
                                                : "Thinking..."}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                )}

                {isStreaming &&
                    activeTool &&
                    messages[messages.length - 1]?.content !== "" && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>
                                {TOOL_LABELS[activeTool] ??
                                    `Running ${activeTool}...`}
                            </span>
                        </div>
                    )}

                {error && (
                    <div className="border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                        {error}
                    </div>
                )}
            </div>

            {/* Input */}
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                }}
                className="flex items-center gap-2 border-t border-border p-3"
            >
                <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask PredAI or update video statuses..."
                    disabled={isStreaming}
                    className="rounded-none text-sm"
                />
                {isStreaming ? (
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="shrink-0 rounded-none"
                        onClick={() => abortRef.current?.abort()}
                        aria-label="Stop generating"
                    >
                        <Square className="h-4 w-4" />
                    </Button>
                ) : (
                    <Button
                        type="submit"
                        size="icon"
                        className="shrink-0 rounded-none"
                        disabled={!input.trim()}
                        aria-label="Send message"
                    >
                        <Send className="h-4 w-4" />
                    </Button>
                )}
            </form>
        </div>
    );
}
