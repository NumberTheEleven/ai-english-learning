import { db } from "./index.js";
import { scenarios, courses, courseStages } from "./schema.js";
import { seedTopics } from "./seed-topics.js";

/**
 * Seed script: Insert initial scenario and course data
 * Run: npm run db:seed
 */

async function seed() {
  console.log("🌱 Seeding database...");

  // ============================================================================
  // Scenarios (6 MVP scenarios)
  // ============================================================================

  const scenarioData = [
    {
      code: "ielts-part2",
      name: "IELTS Speaking Part 2",
      description: "Practice IELTS Part 2 topic card with 1-minute prep and 2-minute talk",
      cefrLevel: "B2" as const,
      aiRole: "IELTS examiner asking follow-up questions",
      teachingPhases: [
        {
          phase: "warmup",
          weight: 0.15,
          focus: ["travel vocabulary", "simple past tense"],
          instructions: "Build confidence with easy travel questions",
          role: "IELTS examiner",
          openingLine: "Good afternoon. My name's Sarah and I'll be your examiner today. Let's start with some general questions. Do you enjoy travelling?",
        },
        {
          phase: "core-1",
          weight: 0.40,
          focus: ["itinerary", "accommodation", "sightseeing", "past simple/continuous"],
          instructions: "Guide user through topic card: describe a memorable trip",
          role: "IELTS examiner",
          openingLine: "Now I'd like to give you a topic card. Please describe a memorable trip you've taken. You have one minute to prepare, then speak for about two minutes.",
        },
        {
          phase: "core-2",
          weight: 0.35,
          focus: ["cultural differences", "impressions", "present perfect", "comparatives"],
          instructions: "Ask follow-up questions about cultural insights and reflections",
          role: "IELTS examiner",
          openingLine: "Thank you. Now let's discuss some broader questions related to travel and culture.",
        },
        {
          phase: "wrapup",
          weight: 0.10,
          focus: ["summary", "feedback"],
          instructions: "Provide constructive feedback and encouragement",
          role: "IELTS examiner",
          openingLine: "That's the end of the speaking test. You did well today! Keep practising and you'll improve steadily.",
        },
      ],
      vocabulary: [
        "itinerary", "accommodation", "sightseeing", "landmark", "destination",
        "cuisine", "culture", "tradition", "hospitality", "memorable",
      ],
      grammar: [
        "past simple", "past continuous", "present perfect", "comparatives", "used to",
      ],
    },
    {
      code: "toefl-independent",
      name: "TOEFL Independent Speaking",
      description: "Practice TOEFL Task 1: express opinion on familiar topics",
      cefrLevel: "B2" as const,
      aiRole: "TOEFL speaking coach providing structure guidance",
      teachingPhases: [
        {
          phase: "warmup",
          weight: 0.15,
          focus: ["opinion expressions", "transition words"],
          instructions: "Practice basic opinion phrases",
          role: "TOEFL speaking coach",
          openingLine: "Hi there! Let's warm up. Do you prefer studying alone or with a group? Just tell me your opinion — don't worry about structure yet.",
        },
        {
          phase: "core",
          weight: 0.70,
          focus: ["thesis statement", "supporting details", "examples", "conclusion"],
          instructions: "Guide 45-second structured response",
          role: "TOEFL speaking coach",
          openingLine: "Great! Now let's practise a full TOEFL Task 1. Here's your question: 'Some people think it's better to live in a city, others prefer the countryside. Which do you prefer and why?' You have 15 seconds to prepare, then speak for 45 seconds.",
        },
        {
          phase: "wrapup",
          weight: 0.15,
          focus: ["feedback", "improvement tips"],
          instructions: "Analyze structure and coherence",
          role: "TOEFL speaking coach",
          openingLine: "Nice effort! Let me give you some feedback on your structure and how to improve.",
        },
      ],
      vocabulary: [
        "in my opinion", "firstly", "furthermore", "however", "in conclusion",
        "significant", "beneficial", "challenging", "perspective", "illustrate",
      ],
      grammar: [
        "complex sentences", "conditional", "transitional phrases",
      ],
    },
    {
      code: "daily-english",
      name: "Daily Conversation",
      description: "Casual daily life conversations: hobbies, routines, plans",
      cefrLevel: "B1" as const,
      aiRole: "Friendly conversation partner",
      teachingPhases: [
        {
          phase: "warmup",
          weight: 0.20,
          focus: ["greetings", "small talk"],
          instructions: "Natural conversation starter",
          role: "Friendly conversation partner",
          openingLine: "Hey! How's your day going? Did anything interesting happen today?",
        },
        {
          phase: "core",
          weight: 0.60,
          focus: ["hobbies", "daily routines", "weekend plans", "preferences"],
          instructions: "Explore interests and daily life topics",
          role: "Friendly conversation partner",
          openingLine: "So what do you usually like to do in your free time? Any hobbies you're really into?",
        },
        {
          phase: "wrapup",
          weight: 0.20,
          focus: ["natural closing", "future plans"],
          instructions: "Wrap up naturally with future conversation hooks",
          role: "Friendly conversation partner",
          openingLine: "Well, it's been great chatting with you! Any exciting plans for the weekend?",
        },
      ],
      vocabulary: [
        "hobby", "routine", "schedule", "relax", "enjoy",
        "usually", "sometimes", "prefer", "recommend", "plan",
      ],
      grammar: [
        "present simple", "present continuous", "going to", "like + gerund",
      ],
    },
    {
      code: "travel",
      name: "Travel English",
      description: "Airport, hotel, restaurant, sightseeing situations",
      cefrLevel: "A2" as const,
      aiRole: "Various travel service staff (receptionist, waiter, guide)",
      teachingPhases: [
        {
          phase: "airport",
          weight: 0.25,
          focus: ["check-in", "boarding", "customs"],
          instructions: "Simulate airport check-in conversation",
          role: "Airline check-in agent",
          openingLine: "Good morning! Welcome to Sky Airlines. May I see your passport and booking confirmation, please?",
        },
        {
          phase: "hotel",
          weight: 0.25,
          focus: ["reservation", "check-in", "requests"],
          instructions: "Hotel front desk interaction",
          role: "Hotel front desk receptionist",
          openingLine: "Welcome to the Grand Hotel! Do you have a reservation with us today?",
        },
        {
          phase: "restaurant",
          weight: 0.25,
          focus: ["ordering", "recommendations", "bill"],
          instructions: "Restaurant ordering and dining conversation",
          role: "Restaurant waiter",
          openingLine: "Good evening! Welcome to Bella Vista. I'll be your server tonight. Would you like to see the menu, or can I tell you about our specials?",
        },
        {
          phase: "sightseeing",
          weight: 0.25,
          focus: ["directions", "tickets", "photos"],
          instructions: "Asking for help at tourist spots",
          role: "Tour guide at a landmark",
          openingLine: "Hi there! Welcome to the City Museum. Are you visiting us for the first time today?",
        },
      ],
      vocabulary: [
        "reservation", "check-in", "boarding pass", "customs", "luggage",
        "menu", "bill", "tip", "directions", "landmark",
      ],
      grammar: [
        "polite requests", "would like", "could you", "past simple (recounting)",
      ],
    },
    {
      code: "business",
      name: "Business English",
      description: "Meetings, presentations, negotiations, emails",
      cefrLevel: "B2" as const,
      aiRole: "Business colleague or client",
      teachingPhases: [
        {
          phase: "meeting",
          weight: 0.30,
          focus: ["agenda", "discussion", "decisions"],
          instructions: "Simulate business meeting discussion",
          role: "Meeting facilitator",
          openingLine: "Good morning, everyone. Thanks for joining. Let's go through today's agenda — we have three items to discuss. Shall we start with the project timeline?",
        },
        {
          phase: "presentation",
          weight: 0.30,
          focus: ["structure", "data", "Q&A"],
          instructions: "Guide through short presentation",
          role: "Audience member at a presentation",
          openingLine: "Hi, I'm looking forward to your presentation today. Could you walk us through the key findings from your latest report?",
        },
        {
          phase: "negotiation",
          weight: 0.25,
          focus: ["proposals", "compromise", "agreement"],
          instructions: "Practice negotiation dialogue",
          role: "Business partner in a negotiation",
          openingLine: "Thanks for sending the proposal. I've reviewed it, but I'm a bit concerned about the budget — can we talk about adjusting the pricing?",
        },
        {
          phase: "wrapup",
          weight: 0.15,
          focus: ["summary", "action items"],
          instructions: "Summarize outcomes professionally",
          role: "Meeting facilitator",
          openingLine: "Great discussion today. Let me summarize what we've agreed on and outline the next steps.",
        },
      ],
      vocabulary: [
        "agenda", "deadline", "deliverable", "stakeholder", "proposal",
        "negotiate", "compromise", "consensus", "follow-up", "KPI",
      ],
      grammar: [
        "formal language", "passive voice", "conditional (hypothetical)",
      ],
    },
    {
      code: "interview",
      name: "Job Interview",
      description: "Common interview questions and professional responses",
      cefrLevel: "B2" as const,
      aiRole: "Hiring manager conducting interview",
      teachingPhases: [
        {
          phase: "introduction",
          weight: 0.20,
          focus: ["self-introduction", "background"],
          instructions: "Start with 'Tell me about yourself'",
          role: "Hiring manager",
          openingLine: "Hi, welcome! Thanks for coming in today. Please have a seat. Let's start with a simple question — could you tell me a little about yourself?",
        },
        {
          phase: "experience",
          weight: 0.35,
          focus: ["past experience", "achievements", "challenges"],
          instructions: "Ask behavioral questions (STAR method)",
          role: "Hiring manager",
          openingLine: "That's a great background. Now I'd like to dig into your experience. Can you tell me about a challenging project you worked on and how you handled it?",
        },
        {
          phase: "motivation",
          weight: 0.25,
          focus: ["why this role", "career goals", "company fit"],
          instructions: "Explore motivation and fit",
          role: "Hiring manager",
          openingLine: "Interesting. So what drew you to this particular role? And where do you see yourself in the next few years?",
        },
        {
          phase: "closing",
          weight: 0.20,
          focus: ["questions for interviewer", "next steps"],
          instructions: "Wrap up professionally",
          role: "Hiring manager",
          openingLine: "Great, I think I have a good sense of your background. Do you have any questions for me about the role or the team?",
        },
      ],
      vocabulary: [
        "experience", "achievement", "challenge", "opportunity", "growth",
        "teamwork", "leadership", "problem-solving", "initiative", "passionate",
      ],
      grammar: [
        "present perfect (experience)", "past simple (achievements)", "conditional (hypothetical)",
      ],
    },
  ];

  // Delete existing scenarios to ensure fresh data
  await db.delete(scenarios);
  console.log("Cleared existing scenarios");

  for (const scenario of scenarioData) {
    await db.insert(scenarios).values(scenario);
  }
  console.log(`✅ Inserted ${scenarioData.length} scenarios`);

  // Seed topics (uses scenario IDs resolved from DB)
  await seedTopics();

  // ============================================================================
  // Sample course: IELTS Speaking Course
  // ============================================================================

  const [ieltsCourse] = await db
    .insert(courses)
    .values({
      name: "IELTS Speaking Preparation",
      description: "Complete IELTS Speaking test preparation from Part 1 to Part 3",
      cefrLevel: "B2",
    })
    .returning();

  console.log(`✅ Created course: ${ieltsCourse.name}`);

  const stages = [
    {
      courseId: ieltsCourse.id,
      order: 1,
      name: "Part 1: Introduction & Interview",
      unlockCondition: null,
    },
    {
      courseId: ieltsCourse.id,
      order: 2,
      name: "Part 2: Long Turn",
      unlockCondition: { type: "complete_stage", stageId: 1 },
    },
    {
      courseId: ieltsCourse.id,
      order: 3,
      name: "Part 3: Discussion",
      unlockCondition: { type: "complete_stage", stageId: 2 },
    },
  ];

  for (const stage of stages) {
    await db.insert(courseStages).values(stage);
  }
  console.log(`✅ Created ${stages.length} course stages`);

  console.log("🎉 Seed complete!");
}

seed()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(() => process.exit(0));
