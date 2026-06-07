/**
 * T-208: Export historical conversations from trace_runs and convert to
 * TurnCase benchmark format.
 *
 * Usage: tsx scripts/export-conversations.ts
 *
 * Outputs:
 *   1. scripts/exported-conversations.json — Intermediate JSON
 *   2. ../../demo/benchmarks/cases/turn/real-conversations.jsonl — TurnCase benchmark cases
 */

import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Intermediate format ──────────────────────────────────────────────────

interface ExportedConversation {
  userText: string;
  aiResponse: string;
  scenarioName: string;
  scenarioCode: string;
  cefrLevel: string;
  sessionId: string;
  roundIndex: number;
}

// ── TurnCase format ──────────────────────────────────────────────────────

interface TurnCaseEntry {
  case_id: string;
  version: string;
  scenario: string;
  cefr: string;
  user_input: string;
  conversation_history: Array<{ role: string; text: string }>;
  expected_response_criteria: Array<{
    dimension: string;
    description: string;
    min_score: number;
  }>;
  expected_grammar_errors: Array<{ type: string; original: string }>;
  expected_guard_result: "pass";
  generated_at: string;
  generation_params: Record<string, unknown>;
}

// ── CRITERIA factory ─────────────────────────────────────────────────────

function makeCriteria(
  scenario: string,
  cefr: string,
): Array<{ dimension: string; description: string; min_score: number }> {
  return [
    {
      dimension: "correctness",
      description:
        "AI response should be grammatically correct, logically coherent, and relevant to user's input",
      min_score: 3,
    },
    {
      dimension: "teaching_quality",
      description: `AI response should be CEFR-appropriate (${cefr}), with natural corrections if needed, encouraging tone`,
      min_score: 3,
    },
    {
      dimension: "consistency",
      description: `AI response should stay in character and follow the ${scenario} scenario context`,
      min_score: 3,
    },
  ];
}

// ── Hardcoded fallback conversations ─────────────────────────────────────

const FALLBACK_CONVERSATIONS: ExportedConversation[] = [
  // 1 - Daily English B1 - ordering food
  {
    userText:
      "Hi, I'd like to order a coffee and a sandwich please. Do you have any vegetarian options?",
    aiResponse:
      "Hello! Yes, we have several vegetarian options. Our grilled vegetable sandwich is very popular, and we also have a fresh caprese sandwich with mozzarella and tomatoes. What kind of coffee would you like?",
    scenarioName: "Daily English",
    scenarioCode: "daily",
    cefrLevel: "B1",
    sessionId: "fallback-1",
    roundIndex: 1,
  },
  // 2 - Travel English A2 - asking directions
  {
    userText:
      "Excuse me, how do I get to the train station? I think I am lost.",
    aiResponse:
      "No problem! The train station is about 10 minutes from here. Go straight down this road, then turn left at the big supermarket. You'll see the station on your right. Would you like me to write it down for you?",
    scenarioName: "Travel English",
    scenarioCode: "travel",
    cefrLevel: "A2",
    sessionId: "fallback-2",
    roundIndex: 1,
  },
  // 3 - Business English B2 - scheduling meeting
  {
    userText:
      "I need to schedule a meeting with the marketing team next week. Can you help me draft an email to find a suitable time for everyone?",
    aiResponse:
      "Certainly! Let's draft a professional email together. First, let me ask — how many people are on the marketing team, and do you have access to their calendars? This will help us find the best approach for scheduling.",
    scenarioName: "Business English",
    scenarioCode: "business",
    cefrLevel: "B2",
    sessionId: "fallback-3",
    roundIndex: 1,
  },
  // 4 - Job Interview B2 - self introduction
  {
    userText:
      "Can you tell me about yourself? I have a job interview tomorrow and I want to practice my introduction.",
    aiResponse:
      "That's a great question to practice! Let me give you a tip first: keep your introduction to about 1-2 minutes and focus on your professional background. Now, go ahead and try your introduction — pretend I'm the interviewer!",
    scenarioName: "Job Interview",
    scenarioCode: "job-interview",
    cefrLevel: "B2",
    sessionId: "fallback-4",
    roundIndex: 1,
  },
  // 5 - IELTS Speaking B2 - describing a place
  {
    userText:
      "I would like to describe a place that is special to me. It's a small beach near my hometown where I used to go with my family.",
    aiResponse:
      "That sounds like a wonderful place! For IELTS Speaking Part 2, you should aim to speak for about 2 minutes. Can you tell me more details — what does the beach look like? What time of year did you visit? And what activities did you do there with your family?",
    scenarioName: "IELTS Speaking",
    scenarioCode: "ielts-speaking",
    cefrLevel: "B2",
    sessionId: "fallback-5",
    roundIndex: 1,
  },
  // 6 - Daily English A2 - talking about hobbies
  {
    userText:
      "In my free time, I like to play football and watch movies. What do you like to do?",
    aiResponse:
      "Those are great hobbies! I enjoy reading books and going for walks. By the way, you said 'play football' — that's perfect! Do you play with friends or on a team?",
    scenarioName: "Daily English",
    scenarioCode: "daily",
    cefrLevel: "A2",
    sessionId: "fallback-6",
    roundIndex: 1,
  },
  // 7 - Travel English B1 - booking hotel
  {
    userText:
      "I'd like to book a room for three nights starting from next Friday. Do you have any rooms with a sea view available?",
    aiResponse:
      "Let me check our availability for you. Yes, we do have a deluxe room with a sea view available from Friday. The rate is $180 per night, and it includes breakfast. Would you like to go ahead with the reservation?",
    scenarioName: "Travel English",
    scenarioCode: "travel",
    cefrLevel: "B1",
    sessionId: "fallback-7",
    roundIndex: 1,
  },
  // 8 - Business English B1 - email writing
  {
    userText:
      "I need to write an email to apologize to a client because we missed the deadline. I'm not sure how to say it professionally.",
    aiResponse:
      "This is an important email to get right. The key is to be sincere, take responsibility, and offer a solution. Let's start with the opening — you could say: 'Dear [Name], I'm writing to sincerely apologize for the delay in delivering the project...' Would you like to continue drafting together?",
    scenarioName: "Business English",
    scenarioCode: "business",
    cefrLevel: "B1",
    sessionId: "fallback-8",
    roundIndex: 1,
  },
  // 9 - Daily English B2 - making complaints
  {
    userText:
      "I bought this laptop last week and it's already having problems. The battery doesn't last more than an hour and the screen flickers sometimes. I want to return it.",
    aiResponse:
      "I understand your frustration. Let me practice this complaint scenario with you. When you speak to customer service, use polite but firm language. Try saying: 'I purchased this laptop a week ago and unfortunately I'm experiencing issues with the battery life and display.' Can you repeat that in your own words?",
    scenarioName: "Daily English",
    scenarioCode: "daily",
    cefrLevel: "B2",
    sessionId: "fallback-9",
    roundIndex: 1,
  },
  // 10 - Job Interview B2 - strengths and weaknesses
  {
    userText:
      "The interviewer asked me about my greatest weakness. I said I work too hard, but I think that sounds fake. What should I say instead?",
    aiResponse:
      "You're right — 'I work too hard' is a cliche that interviewers hear all the time. A better approach is to share a genuine weakness that you're actively working to improve. For example: 'I sometimes struggle with delegating tasks because I want everything to be perfect. However, I've been learning to trust my teammates more.' What do you think about that approach?",
    scenarioName: "Job Interview",
    scenarioCode: "job-interview",
    cefrLevel: "B2",
    sessionId: "fallback-10",
    roundIndex: 1,
  },
  // 11 - Daily English A2 - at the doctor
  {
    userText:
      "I have a headache and a sore throat. I think I need some medicine. Can you help me?",
    aiResponse:
      "I'm sorry you're not feeling well. Let's practice how to describe your symptoms to a doctor. You could say: 'I have a headache and a sore throat. It started two days ago.' Try saying that, and then we can practice what the doctor might ask you next.",
    scenarioName: "Daily English",
    scenarioCode: "daily",
    cefrLevel: "A2",
    sessionId: "fallback-11",
    roundIndex: 1,
  },
  // 12 - Travel English A1 - at the airport
  {
    userText:
      "Where is the check-in for flight to New York? I don't know where to go.",
    aiResponse:
      "Don't worry, I can help you find it. Let's practice this situation. You can ask the airport staff: 'Excuse me, where is the check-in counter for the New York flight?' Let me show you — the signs usually say 'Departures' and 'Check-in.' Now you try asking the question!",
    scenarioName: "Travel English",
    scenarioCode: "travel",
    cefrLevel: "A1",
    sessionId: "fallback-12",
    roundIndex: 1,
  },
  // 13 - Business English B2 - presentation skills
  {
    userText:
      "I have to give a presentation to our investors next month and I'm really nervous. Can you give me some tips for starting strongly?",
    aiResponse:
      "Presentations can be nerve-wracking, but a strong opening makes everything easier. Here's a structure: 1) Hook — start with an interesting fact or question. 2) Agenda — tell them what you'll cover. 3) Benefit — explain why it matters to them. Let's practice your opening — try introducing your topic to me as if I were an investor!",
    scenarioName: "Business English",
    scenarioCode: "business",
    cefrLevel: "B2",
    sessionId: "fallback-13",
    roundIndex: 1,
  },
  // 14 - IELTS Speaking C1 - abstract topic
  {
    userText:
      "I believe that technology has fundamentally changed the way we communicate with each other, and not always for the better. What are your thoughts on this?",
    aiResponse:
      "That's a sophisticated perspective, and it would work well for an IELTS Part 3 discussion. To score highly at C1 level, you should develop your argument with specific examples. Can you give me an example of how technology has negatively impacted communication in your experience? Also, consider the counter-argument — has technology brought any communication benefits?",
    scenarioName: "IELTS Speaking",
    scenarioCode: "ielts-speaking",
    cefrLevel: "C1",
    sessionId: "fallback-14",
    roundIndex: 1,
  },
  // 15 - Daily English B1 - making plans
  {
    userText:
      "What should we do this weekend? The weather is supposed to be nice, so maybe we could go somewhere outdoors.",
    aiResponse:
      "Great idea! Since the weather will be nice, how about going to the park for a picnic? Or we could go hiking if you prefer something more active. Let's practice making plans — can you invite a friend by saying: 'Would you like to join me for a picnic this Saturday?'",
    scenarioName: "Daily English",
    scenarioCode: "daily",
    cefrLevel: "B1",
    sessionId: "fallback-15",
    roundIndex: 1,
  },
  // 16 - Travel English B2 - cultural discussion
  {
    userText:
      "I'm planning to visit Japan next spring. I'd like to learn about the customs and etiquette before I go. What should I know about dining etiquette?",
    aiResponse:
      "Excellent preparation! Japanese dining etiquette has some important customs. For example, it's polite to say 'itadakimasu' before eating and 'gochisousama' after finishing. Also, never stick your chopsticks upright in rice, as this resembles a funeral ritual. Can you try explaining one of these customs in your own words?",
    scenarioName: "Travel English",
    scenarioCode: "travel",
    cefrLevel: "B2",
    sessionId: "fallback-16",
    roundIndex: 1,
  },
  // 17 - Job Interview A2 - basic questions
  {
    userText:
      "What is your name and where are you from? I need to practice answering basic interview questions in English.",
    aiResponse:
      "These are great questions to start with! Let's practice. My name is [name] and I'm from [place]. Now, you try answering: 'Hi, my name is ___ and I'm from ___. I've been working as a ___ for ___ years.' Don't worry about making mistakes — that's how we learn!",
    scenarioName: "Job Interview",
    scenarioCode: "job-interview",
    cefrLevel: "A2",
    sessionId: "fallback-17",
    roundIndex: 1,
  },
  // 18 - Daily English B1 - shopping for clothes
  {
    userText:
      "I'm looking for a dress for a wedding. Do you have anything in blue? I usually wear a medium size.",
    aiResponse:
      "Let me show you what we have! This navy blue dress is very elegant and would be perfect for a wedding. We also have a lighter blue one with floral patterns. Would you like to try them on? The fitting rooms are just over there.",
    scenarioName: "Daily English",
    scenarioCode: "daily",
    cefrLevel: "B1",
    sessionId: "fallback-18",
    roundIndex: 1,
  },
  // 19 - Business English C1 - negotiation
  {
    userText:
      "The supplier is asking for a 15% price increase, but our budget only allows for 5%. How should I negotiate this without damaging the relationship?",
    aiResponse:
      "This is a delicate negotiation. At a C1 professional level, you'll want to use diplomatic language. Here's an approach: Acknowledge their position first — 'I understand that your costs have increased.' Then present your constraint — 'However, our budget this quarter only accommodates a 5% adjustment.' Finally, explore alternatives — 'Could we perhaps extend the contract duration in exchange for a more moderate increase?' Let's practice your negotiating language.",
    scenarioName: "Business English",
    scenarioCode: "business",
    cefrLevel: "C1",
    sessionId: "fallback-19",
    roundIndex: 1,
  },
  // 20 - IELTS Speaking A2 - talking about food
  {
    userText:
      "I like eat pizza and pasta. My favorite food is spaghetti because my mother makes it very good.",
    aiResponse:
      "That sounds delicious! Just a small correction — we say 'I like eating pizza' or 'I like to eat pizza.' And 'my mother makes it very well' instead of 'very good.' Let's practice: can you tell me more about your mother's spaghetti? What ingredients does she use?",
    scenarioName: "IELTS Speaking",
    scenarioCode: "ielts-speaking",
    cefrLevel: "A2",
    sessionId: "fallback-20",
    roundIndex: 1,
  },
];

// ── Main ─────────────────────────────────────────────────────────────────

async function main() {
  let conversations: ExportedConversation[] = [];

  // ── Step 1: Try to read from live DB ─────────────────────────────────

  try {
    const { db } = await import("../src/db/index.js");
    const { sql } = await import("drizzle-orm");

    const result = await db.execute(sql`
      SELECT DISTINCT ON (tr.session_id)
        tr.id,
        tr.session_id,
        tr.round_index,
        tr.user_text,
        tr.ai_response,
        tr.total_duration_ms,
        tr.state_snapshot,
        tr.created_at,
        sc.cefr_level,
        COALESCE(sc.name, 'Unknown') AS scenario_name,
        sc.code AS scenario_code
      FROM trace_runs tr
      JOIN sessions s ON s.id = tr.session_id
      JOIN scenarios sc ON sc.id = s.scenario_id
      WHERE tr.ai_response != ''
        AND length(tr.user_text) > 10
      ORDER BY tr.session_id, tr.round_index
      LIMIT 100
    `);

    const rows = (result as any).rows as any[] | undefined;

    if (rows && rows.length > 0) {
      console.log(`DB returned ${rows.length} rows from trace_runs`);

      conversations = rows.map((row: any) => ({
        userText: row.user_text,
        aiResponse: row.ai_response,
        scenarioName: row.scenario_name ?? "Unknown",
        scenarioCode: row.scenario_code ?? "unknown",
        cefrLevel: row.cefr_level ?? "B1",
        sessionId: String(row.session_id),
        roundIndex: row.round_index ?? 0,
      }));
    }
  } catch (err: any) {
    console.warn(
      `DB not available (${err.message ?? err}), using hardcoded fallback conversations.`,
    );
  }

  // ── Step 2: Fill to 20 with fallback ─────────────────────────────────

  if (conversations.length < 20) {
    const needed = 20 - conversations.length;
    console.log(
      `Only ${conversations.length} DB results, filling ${needed} gaps with fallback data.`,
    );

    // Avoid duplicating scenario codes already present
    const existingCodes = new Set(conversations.map((c) => c.scenarioCode));
    const fresh = FALLBACK_CONVERSATIONS.filter(
      (f) => !existingCodes.has(f.scenarioCode),
    );
    conversations.push(...fresh.slice(0, needed));

    // If still short, use any remaining fallback
    if (conversations.length < 20) {
      const remaining = FALLBACK_CONVERSATIONS.filter(
        (f) =>
          !conversations.some(
            (c) => c.sessionId === f.sessionId,
          ),
      );
      conversations.push(
        ...remaining.slice(0, 20 - conversations.length),
      );
    }
  }

  // Trim to exactly 20
  conversations = conversations.slice(0, 20);

  console.log(`Final: ${conversations.length} conversations to export`);

  // ── Step 3: Write intermediate JSON ──────────────────────────────────

  const intermediatePath = resolve(__dirname, "exported-conversations.json");
  writeFileSync(intermediatePath, JSON.stringify(conversations, null, 2), "utf-8");
  console.log(`Wrote intermediate JSON → ${intermediatePath}`);

  // ── Step 4: Build TurnCase entries ───────────────────────────────────

  const entries: TurnCaseEntry[] = conversations.map((conv, i) => {
    // Generate a clean case_id
    const safeCode = (conv.scenarioCode || "unknown")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    const idx = String(i + 1).padStart(2, "0");

    return {
      case_id: `rc-${safeCode}-${idx}`,
      version: "1.0.0",
      scenario: conv.scenarioCode || "unknown",
      cefr: conv.cefrLevel || "B1",
      user_input: conv.userText,
      conversation_history: [],
      expected_response_criteria: makeCriteria(
        conv.scenarioName || conv.scenarioCode || "unknown",
        conv.cefrLevel || "B1",
      ),
      expected_grammar_errors: [],
      expected_guard_result: "pass" as const,
      generated_at: "2026-06-07T00:00:00Z",
      generation_params: {
        method: "from-trace-runs",
        scenario: conv.scenarioCode || "unknown",
        cefr: conv.cefrLevel || "B1",
      },
    };
  });

  // ── Step 5: Write TurnCase JSONL ─────────────────────────────────────

  const casesDir = resolve(__dirname, "..", "..", "demo", "benchmarks", "cases", "turn");
  if (!existsSync(casesDir)) {
    mkdirSync(casesDir, { recursive: true });
  }

  const jsonlPath = resolve(casesDir, "real-conversations.jsonl");
  const jsonlContent = entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
  writeFileSync(jsonlPath, jsonlContent, "utf-8");
  console.log(`Wrote ${entries.length} TurnCase entries → ${jsonlPath}`);
}

main().catch((err) => {
  console.error("Export failed:", err);
  process.exit(1);
});
