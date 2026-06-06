import { NextRequest, NextResponse } from "next/server";
import { getGraph } from "@/lib/agents/graph";

/**
 * Derive the authenticated user ID from the request.
 *
 * TODO: Replace with real auth (NextAuth / Clerk / custom JWT) once
 * user authentication is implemented. For now we use a header that
 * the client sets after login — this is NOT secure for production.
 */
async function getAuthenticatedUserId(request: NextRequest): Promise<number | null> {
  // Placeholder: in production, extract from verified session token
  const authHeader = request.headers.get("x-user-id");
  if (authHeader) {
    const id = parseInt(authHeader, 10);
    if (!isNaN(id) && id > 0) return id;
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(request);
    if (userId === null) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const {
      sessionId,
      transcriptText,
      isFinalTranscript,
      mode,
      scenario,
      cefrLevel,
    } = body;

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }

    const graph = getGraph();

    const result = await graph.invoke(
      {
        sessionId,
        userId,
        currentMode: mode ?? "free_talk",
        scenario: scenario ?? "daily",
        cefrLevel: cefrLevel ?? "B1",
        transcriptText: transcriptText ?? "",
        isFinalTranscript: isFinalTranscript ?? false,
        conversationHistory: [],
        aiResponseText: "",
        guardPassed: true,
        guardRetryCount: 0,
        guardReason: "",
        pronunciationScores: null,
        phonemeErrors: [],
        grammarErrors: [],
        profileFacts: {},
        error: null,
        sessionComplete: false,
        messages: [],
      },
      { configurable: { thread_id: sessionId } }
    );

    return NextResponse.json({
      aiResponseText: result.aiResponseText ?? "",
      messages: result.messages ?? [],
      pronunciationScores: result.pronunciationScores ?? null,
      grammarErrors: result.grammarErrors ?? [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(request);
    if (userId === null) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("sessionId");

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
    }

    const graph = getGraph();
    await graph.invoke(
      {
        sessionComplete: true,
        sessionId,
        userId,
      },
      { configurable: { thread_id: sessionId } }
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
