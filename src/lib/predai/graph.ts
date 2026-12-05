import {
    Annotation,
    END,
    MessagesAnnotation,
    START,
    StateGraph,
} from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { ChatGroq } from "@langchain/groq";
import { AIMessage, SystemMessage } from "@langchain/core/messages";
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

    async function callModel(state: PredAIStateType) {
        const promptMessages = [
            new SystemMessage(SYSTEM_PROMPT),
            ...state.messages,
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
