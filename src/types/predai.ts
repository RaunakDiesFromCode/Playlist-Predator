import type { VideoStatus } from "@/types/progress";

export interface ChatMessage {
    id: string;
    role: "user" | "assistant";
    content: string;
    thinking?: string;
    createdAt: number;
}

export type PredAIProgressUpdate = {
    videoId: string;
    position: number;
    status: VideoStatus;
};

export type PredAIStreamEvent =
    | { type: "token"; content: string }
    | { type: "thinking"; content: string }
    | { type: "tool_start"; tool: string }
    | { type: "progress_updated"; updates: PredAIProgressUpdate[] }
    | { type: "done"; conversationId: string }
    | { type: "error"; error: string };
