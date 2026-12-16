import {
    Annotation,
    END,
    MessagesAnnotation,
    START,
    StateGraph,
} from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { ChatGroq } from "@langchain/groq";
import {
    AIMessage,
    BaseMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage,
} from "@langchain/core/messages";
import {
    createPredAITools,
    type CreatePredAIToolsOptions,
} from "@/lib/predai/tools";

const SYSTEM_PROMPT = `You are PredAI, a personalized AI study companion embedded in Playlist-Predator.

## How to Use Your Tools
- Always check the playlist and the user's progress with \`get_playlist_videos\` before answering questions about where they are, what is next, or what they have completed/skipped.
- Whenever you explain, summarize, or refer to specific videos in detail, call \`get_video_details\` for those video positions so you can use their actual descriptions and timestamped chapters.
- Only call \`update_video_status\` when the user explicitly asks to change video statuses (e.g., mark done, skip, rewatch, reset). Confirm the exact video positions and statuses you updated.
- Only call \`web_search\` when you are genuinely unsure or the question requires up-to-date/live information (such as recent releases, latest versions, or current events). Answer standard concepts and explanations from your own knowledge and the playlist/video tools without searching, and cite source URLs whenever you do search.

## Response Style
- When you need to call a tool, invoke it directly without announcing "Let me check..." first.
- Be concise, practical, and encouraging.
- Reference specific video positions and titles.
- Format responses cleanly in Markdown.`;

export const PredAIState = Annotation.Root({
    ...MessagesAnnotation.spec,
    playlistId: Annotation<string>(),
    userId: Annotation<string>(),
});

export type PredAIStateType = typeof PredAIState.State;

/**
 * Builds and compiles the LangGraph StateGraph for a single PredAI request.
 */
export function createPredAIGraph(options: CreatePredAIToolsOptions) {
    const tools = createPredAITools(options);

    const llm = new ChatGroq({
        apiKey: process.env.GROQ_API_KEY,
        model: process.env.GROQ_MODEL ?? "qwen/qwen3.8-27b",
        temperature: 0,
        streaming: true,
    });

    const modelWithTools = llm.bindTools(tools);

const MAX_STATE_CHARS = 14_000;

function messageCharLength(msg: BaseMessage): number {
    if (typeof msg.content === "string") return msg.content.length;
    return JSON.stringify(msg.content ?? "").length;
}

function isTokenLimitError(err: unknown): boolean {
    const msg = err instanceof Error ? err.message : String(err ?? "");
    return (
        msg.includes("413") ||
        msg.includes("rate_limit_exceeded") ||
        msg.includes("Request too large") ||
        msg.includes("tokens per minute")
    );
}

/**
 * Keeps `state.messages` within a safe character budget for Groq's ITPM limit
 * by compacting older ToolMessages first and dropping oldest history turns if needed.
 */
function compactMessagesForBudget(
    messages: BaseMessage[],
    maxChars = MAX_STATE_CHARS,
): BaseMessage[] {
    const total = messages.reduce((sum, m) => sum + messageCharLength(m), 0);
    if (total <= maxChars) return messages;

    // 1. Truncate older ToolMessages (keep the last 2 ToolMessages untouched)
    let lastToolIndices = 0;
    const result = [...messages];
    for (let i = result.length - 1; i >= 0; i--) {
        if (result[i] instanceof ToolMessage) {
            lastToolIndices++;
            if (lastToolIndices > 2) {
                const tm = result[i] as ToolMessage;
                const text =
                    typeof tm.content === "string"
                        ? tm.content
                        : JSON.stringify(tm.content);
                if (text.length > 400) {
                    result[i] = new ToolMessage({
                        content: `${text.slice(0, 400)}\n...[truncated]`,
                        tool_call_id: tm.tool_call_id,
                        name: tm.name,
                    });
                }
            }
        }
    }

    // 2. Drop oldest messages (while keeping at least the last 2 messages / latest user turn)
    let currentTotal = result.reduce((sum, m) => sum + messageCharLength(m), 0);
    let startIdx = 0;
    while (currentTotal > maxChars && startIdx < result.length - 2) {
        currentTotal -= messageCharLength(result[startIdx]);
        startIdx++;
    }
    // Ensure we don't start on an orphaned ToolMessage
    while (
        startIdx < result.length - 1 &&
        result[startIdx] instanceof ToolMessage
    ) {
        startIdx++;
    }

    return result.slice(startIdx);
}

    async function callModel(state: PredAIStateType) {
        const budgetedMessages = compactMessagesForBudget(state.messages);
        const promptMessages = [
            new SystemMessage(SYSTEM_PROMPT),
            ...budgetedMessages,
        ];

        try {
            const response = await modelWithTools.invoke(promptMessages);
            return { messages: [response] };
        } catch (err) {
            const msg = err instanceof Error ? err.message : "";
            // Groq occasionally garbles a tool name on the first try; retry once with an explicit reminder
            if (
                msg.includes("tool call validation failed") ||
                msg.includes("tool_use_failed")
            ) {
                const retryResponse = await modelWithTools.invoke([
                    ...promptMessages,
                    new SystemMessage(
                        "Your previous tool call failed because the tool name was invalid. Only call one of: get_playlist_videos, get_video_details, update_video_status, web_search.",
                    ),
                ]);
                return { messages: [retryResponse] };
            }

            // If we still hit Groq's token-per-minute limit, aggressively trim to latest turn and retry once
            if (isTokenLimitError(err)) {
                const lastHumanIdx = [...state.messages]
                    .reverse()
                    .findIndex((m) => m instanceof HumanMessage);
                const sliceFrom =
                    lastHumanIdx >= 0
                        ? state.messages.length - 1 - lastHumanIdx
                        : Math.max(0, state.messages.length - 2);
                const minimal = compactMessagesForBudget(
                    state.messages.slice(sliceFrom),
                    6_000,
                );
                try {
                    const retryResponse = await modelWithTools.invoke([
                        new SystemMessage(SYSTEM_PROMPT),
                        ...minimal,
                    ]);
                    return { messages: [retryResponse] };
                } catch (retryErr) {
                    if (isTokenLimitError(retryErr)) {
                        throw new Error(
                            "Groq's input token limit (7,000 tokens/min) was reached. Please wait a few seconds and try again.",
                        );
                    }
                    throw retryErr;
                }
            }

            throw err;
        }
    }

    function shouldContinue(state: PredAIStateType) {
        const lastMessage = state.messages[state.messages.length - 1];

        if (
            lastMessage instanceof AIMessage &&
            lastMessage.tool_calls &&
            lastMessage.tool_calls.length > 0
        ) {
            return "tools";
        }

        return END;
    }

    const toolNode = new ToolNode(tools);

    const workflow = new StateGraph(PredAIState)
        .addNode("agent", callModel)
        .addNode("tools", toolNode)
        .addEdge(START, "agent")
        .addConditionalEdges("agent", shouldContinue, {
            tools: "tools",
            [END]: END,
        })
        .addEdge("tools", "agent");

    return workflow.compile();
}
