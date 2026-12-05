import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOrCreateConversation, loadMessages } from "@/lib/predai/db";

export async function GET(req: NextRequest) {
    try {
        const supabase = await createSupabaseServerClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const playlistId = req.nextUrl.searchParams.get("playlistId");
        if (!playlistId) {
            return NextResponse.json(
                { error: "playlistId is required" },
                { status: 400 },
            );
        }

        const conversationId = await getOrCreateConversation(playlistId, user.id);
        const messages = await loadMessages(conversationId);

        return NextResponse.json({ conversationId, messages });
    } catch (error) {
        console.error("[PredAI History] Error:", error);
        return NextResponse.json(
            { error: "Failed to load conversation history" },
            { status: 500 },
        );
    }
}
