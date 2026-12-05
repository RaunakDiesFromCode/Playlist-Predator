import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { saveMessage } from "@/lib/predai/db";

export async function POST(req: NextRequest) {
    try {
        const supabase = await createSupabaseServerClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { conversationId, role, content } = await req.json();

        if (
            !conversationId ||
            (role !== "user" && role !== "assistant") ||
            typeof content !== "string"
        ) {
            return NextResponse.json(
                { error: "Invalid message payload" },
                { status: 400 },
            );
        }

        await saveMessage(conversationId, role, content);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[PredAI Message] Error:", error);
        return NextResponse.json(
            { error: "Failed to save message" },
            { status: 500 },
        );
    }
}
