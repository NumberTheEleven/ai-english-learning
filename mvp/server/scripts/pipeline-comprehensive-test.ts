/**
 * Comprehensive Pipeline Test with Mock ASR Data
 *
 * Tests all 6 scenarios with 5-10 rounds each, using realistic ASR confidence data.
 * Generates an HTML report showing agent input/output for each round.
 */

import { writeFileSync } from 'fs';

const BASE_URL = 'http://localhost:8787';

interface MockWord {
  word: string;
  confidence: number;
}

interface MockRound {
  text: string;
  words?: MockWord[];
  description: string;
}

interface ScenarioTest {
  code: string;
  name: string;
  phases: string[];
  rounds: MockRound[];
}

// Helper to create EnrichedTranscript from mock data
function createEnrichedTranscript(text: string, words?: MockWord[]) {
  if (!words) {
    // Default: all high confidence
    words = text.split(/\s+/).map(w => ({ word: w, confidence: 0.95 }));
  }

  const totalWeight = words.reduce((sum, w) => sum + Math.max(w.word.length, 1), 0);
  const weightedSum = words.reduce((sum, w) => sum + w.confidence * Math.max(w.word.length, 1), 0);
  const overallConfidence = totalWeight > 0 ? weightedSum / totalWeight : 1.0;

  const mediumConfidenceWords = words
    .filter(w => w.confidence >= 0.3 && w.confidence < 0.7)
    .map(w => ({ word: w.word, confidence: w.confidence }));

  return {
    text,
    words: words.map(w => ({ word: w.word, confidence: w.confidence })),
    overallConfidence,
    mediumConfidenceWords,
    isFinal: true,
    timestamp: Date.now(),
  };
}

// ============================================================================
// Scenario Definitions
// ============================================================================

const scenarios: ScenarioTest[] = [
  {
    code: 'ielts-part2',
    name: 'IELTS 口语 Part 2',
    phases: ['warmup', 'core-1'],
    rounds: [
      {
        description: '简单回复，含语法错误',
        text: 'Yes I enjoy travelling very much',
        words: [
          { word: 'Yes', confidence: 0.98 },
          { word: 'I', confidence: 0.99 },
          { word: 'enjoy', confidence: 0.95 },
          { word: 'travelling', confidence: 0.92 },
          { word: 'very', confidence: 0.96 },
          { word: 'much', confidence: 0.97 },
        ],
      },
      {
        description: '过去时错误 + 低置信度地名',
        text: 'Last year I go to 北京 for vacation',
        words: [
          { word: 'Last', confidence: 0.95 },
          { word: 'year', confidence: 0.96 },
          { word: 'I', confidence: 0.99 },
          { word: 'go', confidence: 0.88 },
          { word: 'to', confidence: 0.97 },
          { word: '北京', confidence: 0.22 },
          { word: 'for', confidence: 0.95 },
          { word: 'vacation', confidence: 0.93 },
        ],
      },
      {
        description: '复杂句，多处错误',
        text: 'The food was very delicious and I eat many local dishes',
        words: [
          { word: 'The', confidence: 0.98 },
          { word: 'food', confidence: 0.94 },
          { word: 'was', confidence: 0.92 },
          { word: 'very', confidence: 0.96 },
          { word: 'delicious', confidence: 0.89 },
          { word: 'and', confidence: 0.97 },
          { word: 'I', confidence: 0.99 },
          { word: 'eat', confidence: 0.85 },
          { word: 'many', confidence: 0.93 },
          { word: 'local', confidence: 0.91 },
          { word: 'dishes', confidence: 0.88 },
        ],
      },
      {
        description: '中英切换，中置信度词汇',
        text: 'I think Chinese culture is very interesting',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'think', confidence: 0.95 },
          { word: 'Chinese', confidence: 0.92 },
          { word: 'culture', confidence: 0.65 },
          { word: 'is', confidence: 0.97 },
          { word: 'very', confidence: 0.96 },
          { word: 'interesting', confidence: 0.88 },
        ],
      },
      {
        description: '低置信度词应标记为不确定',
        text: 'I visited the Great Wall and it was amazing',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'visited', confidence: 0.91 },
          { word: 'the', confidence: 0.98 },
          { word: 'Great', confidence: 0.94 },
          { word: 'Wall', confidence: 0.93 },
          { word: 'and', confidence: 0.97 },
          { word: 'it', confidence: 0.96 },
          { word: 'was', confidence: 0.95 },
          { word: 'amazing', confidence: 0.25 },
        ],
      },
      {
        description: '良好回复，有小错误',
        text: 'I stayed there for one weeks',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'stayed', confidence: 0.92 },
          { word: 'there', confidence: 0.94 },
          { word: 'for', confidence: 0.96 },
          { word: 'one', confidence: 0.97 },
          { word: 'weeks', confidence: 0.89 },
        ],
      },
    ],
  },
  {
    code: 'toefl-independent',
    name: 'TOEFL 独立口语',
    phases: ['warmup', 'core'],
    rounds: [
      {
        description: '观点表达，含比较错误',
        text: 'I prefer study alone because I can concentrate more better',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'prefer', confidence: 0.93 },
          { word: 'study', confidence: 0.88 },
          { word: 'alone', confidence: 0.91 },
          { word: 'because', confidence: 0.95 },
          { word: 'I', confidence: 0.99 },
          { word: 'can', confidence: 0.96 },
          { word: 'concentrate', confidence: 0.87 },
          { word: 'more', confidence: 0.94 },
          { word: 'better', confidence: 0.92 },
        ],
      },
      {
        description: '复杂论述，含条件句错误',
        text: 'If I will have more time I would learn a new language',
        words: [
          { word: 'If', confidence: 0.97 },
          { word: 'I', confidence: 0.99 },
          { word: 'will', confidence: 0.85 },
          { word: 'have', confidence: 0.93 },
          { word: 'more', confidence: 0.96 },
          { word: 'time', confidence: 0.95 },
          { word: 'I', confidence: 0.99 },
          { word: 'would', confidence: 0.91 },
          { word: 'learn', confidence: 0.94 },
          { word: 'a', confidence: 0.98 },
          { word: 'new', confidence: 0.96 },
          { word: 'language', confidence: 0.89 },
        ],
      },
      {
        description: '举例说明，低置信度专业术语',
        text: 'For example quantum physics is very difficult',
        words: [
          { word: 'For', confidence: 0.97 },
          { word: 'example', confidence: 0.94 },
          { word: 'quantum', confidence: 0.28 },
          { word: 'physics', confidence: 0.31 },
          { word: 'is', confidence: 0.98 },
          { word: 'very', confidence: 0.96 },
          { word: 'difficult', confidence: 0.91 },
        ],
      },
      {
        description: '总结，含冠词错误',
        text: 'In the conclusion I think city life is more convenient',
        words: [
          { word: 'In', confidence: 0.98 },
          { word: 'the', confidence: 0.85 },
          { word: 'conclusion', confidence: 0.92 },
          { word: 'I', confidence: 0.99 },
          { word: 'think', confidence: 0.95 },
          { word: 'city', confidence: 0.93 },
          { word: 'life', confidence: 0.94 },
          { word: 'is', confidence: 0.97 },
          { word: 'more', confidence: 0.96 },
          { word: 'convenient', confidence: 0.88 },
        ],
      },
      {
        description: '中置信度学术词汇',
        text: 'The government should invest in education',
        words: [
          { word: 'The', confidence: 0.98 },
          { word: 'government', confidence: 0.62 },
          { word: 'should', confidence: 0.94 },
          { word: 'invest', confidence: 0.89 },
          { word: 'in', confidence: 0.97 },
          { word: 'education', confidence: 0.91 },
        ],
      },
    ],
  },
  {
    code: 'daily-english',
    name: '日常对话',
    phases: ['warmup', 'core'],
    rounds: [
      {
        description: '随意寒暄，主谓一致错误',
        text: 'My day is good I just go to the gym',
        words: [
          { word: 'My', confidence: 0.98 },
          { word: 'day', confidence: 0.95 },
          { word: 'is', confidence: 0.97 },
          { word: 'good', confidence: 0.94 },
          { word: 'I', confidence: 0.99 },
          { word: 'just', confidence: 0.93 },
          { word: 'go', confidence: 0.86 },
          { word: 'to', confidence: 0.97 },
          { word: 'the', confidence: 0.98 },
          { word: 'gym', confidence: 0.91 },
        ],
      },
      {
        description: '爱好描述，含时态错误',
        text: 'I like playing basketball and I play it every weekends',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'like', confidence: 0.95 },
          { word: 'playing', confidence: 0.92 },
          { word: 'basketball', confidence: 0.88 },
          { word: 'and', confidence: 0.97 },
          { word: 'I', confidence: 0.99 },
          { word: 'play', confidence: 0.91 },
          { word: 'it', confidence: 0.96 },
          { word: 'every', confidence: 0.94 },
          { word: 'weekends', confidence: 0.87 },
        ],
      },
      {
        description: '低置信度食物名（中英切换）',
        text: 'I had 火锅 for dinner last night',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'had', confidence: 0.93 },
          { word: '火锅', confidence: 0.19 },
          { word: 'for', confidence: 0.96 },
          { word: 'dinner', confidence: 0.94 },
          { word: 'last', confidence: 0.95 },
          { word: 'night', confidence: 0.93 },
        ],
      },
      {
        description: '周末计划，含将来时错误',
        text: 'I will going to visit my parents this weekend',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'will', confidence: 0.88 },
          { word: 'going', confidence: 0.85 },
          { word: 'to', confidence: 0.97 },
          { word: 'visit', confidence: 0.92 },
          { word: 'my', confidence: 0.96 },
          { word: 'parents', confidence: 0.91 },
          { word: 'this', confidence: 0.95 },
          { word: 'weekend', confidence: 0.93 },
        ],
      },
      {
        description: '中置信度爱好好词',
        text: 'I enjoy watching anime and reading manga',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'enjoy', confidence: 0.94 },
          { word: 'watching', confidence: 0.91 },
          { word: 'anime', confidence: 0.58 },
          { word: 'and', confidence: 0.97 },
          { word: 'reading', confidence: 0.93 },
          { word: 'manga', confidence: 0.61 },
        ],
      },
      {
        description: '简单良好回复',
        text: 'That sounds great thanks for asking',
        words: [
          { word: 'That', confidence: 0.97 },
          { word: 'sounds', confidence: 0.94 },
          { word: 'great', confidence: 0.95 },
          { word: 'thanks', confidence: 0.93 },
          { word: 'for', confidence: 0.96 },
          { word: 'asking', confidence: 0.92 },
        ],
      },
    ],
  },
  {
    code: 'travel',
    name: '旅行英语',
    phases: ['airport', 'hotel'],
    rounds: [
      {
        description: '机场值机，含专有名词错误',
        text: 'I want to check in for flight to 上海',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'want', confidence: 0.94 },
          { word: 'to', confidence: 0.97 },
          { word: 'check', confidence: 0.92 },
          { word: 'in', confidence: 0.96 },
          { word: 'for', confidence: 0.95 },
          { word: 'flight', confidence: 0.91 },
          { word: 'to', confidence: 0.97 },
          { word: '上海', confidence: 0.24 },
        ],
      },
      {
        description: '酒店请求，含时态错误',
        text: 'I book a room for three nights',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'book', confidence: 0.87 },
          { word: 'a', confidence: 0.98 },
          { word: 'room', confidence: 0.94 },
          { word: 'for', confidence: 0.96 },
          { word: 'three', confidence: 0.93 },
          { word: 'nights', confidence: 0.91 },
        ],
      },
      {
        description: '餐厅点单，低置信度菜名',
        text: 'I would like to order the 宫保鸡丁 please',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'would', confidence: 0.94 },
          { word: 'like', confidence: 0.95 },
          { word: 'to', confidence: 0.97 },
          { word: 'order', confidence: 0.92 },
          { word: 'the', confidence: 0.98 },
          { word: '宫保鸡丁', confidence: 0.18 },
          { word: 'please', confidence: 0.96 },
        ],
      },
      {
        description: '问路，含介词错误',
        text: 'How can I go to the museum from here',
        words: [
          { word: 'How', confidence: 0.97 },
          { word: 'can', confidence: 0.95 },
          { word: 'I', confidence: 0.99 },
          { word: 'go', confidence: 0.89 },
          { word: 'to', confidence: 0.96 },
          { word: 'the', confidence: 0.98 },
          { word: 'museum', confidence: 0.91 },
          { word: 'from', confidence: 0.94 },
          { word: 'here', confidence: 0.93 },
        ],
      },
      {
        description: '观光，中置信度地标名',
        text: 'We visited the Eiffel Tower yesterday',
        words: [
          { word: 'We', confidence: 0.98 },
          { word: 'visited', confidence: 0.92 },
          { word: 'the', confidence: 0.97 },
          { word: 'Eiffel', confidence: 0.52 },
          { word: 'Tower', confidence: 0.54 },
          { word: 'yesterday', confidence: 0.91 },
        ],
      },
    ],
  },
  {
    code: 'business',
    name: '商务英语',
    phases: ['meeting', 'presentation'],
    rounds: [
      {
        description: '会议开场，含介词错误',
        text: 'I want to discuss about the project timeline',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'want', confidence: 0.94 },
          { word: 'to', confidence: 0.97 },
          { word: 'discuss', confidence: 0.91 },
          { word: 'about', confidence: 0.88 },
          { word: 'the', confidence: 0.98 },
          { word: 'project', confidence: 0.93 },
          { word: 'timeline', confidence: 0.89 },
        ],
      },
      {
        description: '进度更新，主谓一致错误',
        text: 'The team have completed the first milestone',
        words: [
          { word: 'The', confidence: 0.98 },
          { word: 'team', confidence: 0.94 },
          { word: 'have', confidence: 0.86 },
          { word: 'completed', confidence: 0.91 },
          { word: 'the', confidence: 0.97 },
          { word: 'first', confidence: 0.95 },
          { word: 'milestone', confidence: 0.88 },
        ],
      },
      {
        description: '中置信度商务术语',
        text: 'We need to analyze the ROI of this investment',
        words: [
          { word: 'We', confidence: 0.98 },
          { word: 'need', confidence: 0.94 },
          { word: 'to', confidence: 0.97 },
          { word: 'analyze', confidence: 0.89 },
          { word: 'the', confidence: 0.98 },
          { word: 'ROI', confidence: 0.63 },
          { word: 'of', confidence: 0.96 },
          { word: 'this', confidence: 0.95 },
          { word: 'investment', confidence: 0.91 },
        ],
      },
      {
        description: '低置信度公司名称',
        text: 'Our client 华为 wants to expand the partnership',
        words: [
          { word: 'Our', confidence: 0.97 },
          { word: 'client', confidence: 0.93 },
          { word: '华为', confidence: 0.21 },
          { word: 'wants', confidence: 0.92 },
          { word: 'to', confidence: 0.96 },
          { word: 'expand', confidence: 0.91 },
          { word: 'the', confidence: 0.97 },
          { word: 'partnership', confidence: 0.89 },
        ],
      },
      {
        description: '谈判，含条件句错误',
        text: 'If we will reduce the price we can close the deal',
        words: [
          { word: 'If', confidence: 0.97 },
          { word: 'we', confidence: 0.96 },
          { word: 'will', confidence: 0.84 },
          { word: 'reduce', confidence: 0.91 },
          { word: 'the', confidence: 0.97 },
          { word: 'price', confidence: 0.93 },
          { word: 'we', confidence: 0.96 },
          { word: 'can', confidence: 0.94 },
          { word: 'close', confidence: 0.92 },
          { word: 'the', confidence: 0.97 },
          { word: 'deal', confidence: 0.91 },
        ],
      },
      {
        description: '专业结束语',
        text: 'Thank you for your time I look forward to our next meeting',
        words: [
          { word: 'Thank', confidence: 0.97 },
          { word: 'you', confidence: 0.96 },
          { word: 'for', confidence: 0.95 },
          { word: 'your', confidence: 0.94 },
          { word: 'time', confidence: 0.93 },
          { word: 'I', confidence: 0.99 },
          { word: 'look', confidence: 0.92 },
          { word: 'forward', confidence: 0.91 },
          { word: 'to', confidence: 0.96 },
          { word: 'our', confidence: 0.95 },
          { word: 'next', confidence: 0.94 },
          { word: 'meeting', confidence: 0.92 },
        ],
      },
    ],
  },
  {
    code: 'interview',
    name: '求职面试',
    phases: ['introduction', 'experience'],
    rounds: [
      {
        description: '自我介绍，含时态错误',
        text: 'I work as a software engineer for three years',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'work', confidence: 0.87 },
          { word: 'as', confidence: 0.96 },
          { word: 'a', confidence: 0.98 },
          { word: 'software', confidence: 0.92 },
          { word: 'engineer', confidence: 0.91 },
          { word: 'for', confidence: 0.95 },
          { word: 'three', confidence: 0.94 },
          { word: 'years', confidence: 0.93 },
        ],
      },
      {
        description: '成就描述，含最高级错误',
        text: 'I was the most hardworking employee in my team',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'was', confidence: 0.93 },
          { word: 'the', confidence: 0.97 },
          { word: 'most', confidence: 0.88 },
          { word: 'hardworking', confidence: 0.85 },
          { word: 'employee', confidence: 0.91 },
          { word: 'in', confidence: 0.96 },
          { word: 'my', confidence: 0.95 },
          { word: 'team', confidence: 0.94 },
        ],
      },
      {
        description: '挑战描述，含低置信度术语',
        text: 'The biggest challenge was the legacy codebase',
        words: [
          { word: 'The', confidence: 0.98 },
          { word: 'biggest', confidence: 0.92 },
          { word: 'challenge', confidence: 0.89 },
          { word: 'was', confidence: 0.94 },
          { word: 'the', confidence: 0.97 },
          { word: 'legacy', confidence: 0.58 },
          { word: 'codebase', confidence: 0.61 },
        ],
      },
      {
        description: '中置信度技能术语',
        text: 'I am proficient in React and TypeScript',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'am', confidence: 0.96 },
          { word: 'proficient', confidence: 0.64 },
          { word: 'in', confidence: 0.97 },
          { word: 'React', confidence: 0.89 },
          { word: 'and', confidence: 0.95 },
          { word: 'TypeScript', confidence: 0.87 },
        ],
      },
      {
        description: '动机描述，含介词错误',
        text: 'I am passionate about build innovative products',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'am', confidence: 0.96 },
          { word: 'passionate', confidence: 0.91 },
          { word: 'about', confidence: 0.94 },
          { word: 'build', confidence: 0.86 },
          { word: 'innovative', confidence: 0.88 },
          { word: 'products', confidence: 0.92 },
        ],
      },
      {
        description: '结束语，含语法错误',
        text: 'I think I am a good fit for this position',
        words: [
          { word: 'I', confidence: 0.99 },
          { word: 'think', confidence: 0.95 },
          { word: 'I', confidence: 0.99 },
          { word: 'am', confidence: 0.94 },
          { word: 'a', confidence: 0.97 },
          { word: 'good', confidence: 0.93 },
          { word: 'fit', confidence: 0.92 },
          { word: 'for', confidence: 0.95 },
          { word: 'this', confidence: 0.96 },
          { word: 'position', confidence: 0.91 },
        ],
      },
    ],
  },
];

// ============================================================================
// Test Runner
// ============================================================================

interface TestResult {
  scenarioCode: string;
  scenarioName: string;
  roundIndex: number;
  description: string;
  enrichedTranscript: any;
  response: any;
  duration_ms: number;
}

async function runScenarioTest(scenario: ScenarioTest): Promise<TestResult[]> {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`测试场景：${scenario.name} (${scenario.code})`);
  console.log('='.repeat(80));

  // Reset test session
  await fetch(`${BASE_URL}/test/reset`, { method: 'POST' });

  // Create session for first phase
  const sessionRes = await fetch(`${BASE_URL}/test/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenarioCode: scenario.code, startPhase: scenario.phases[0] }),
  });
  await sessionRes.json();

  const results: TestResult[] = [];

  for (let i = 0; i < scenario.rounds.length; i++) {
    const round = scenario.rounds[i];
    const enriched = createEnrichedTranscript(round.text, round.words);

    console.log(`\n[第 ${i + 1}/${scenario.rounds.length} 轮] ${round.description}`);
    console.log(`  输入："${round.text}"`);
    console.log(`  置信度：${enriched.overallConfidence.toFixed(2)}`);
    console.log(`  中置信度词数：${enriched.mediumConfidenceWords.length}`);

    const startTime = Date.now();
    const res = await fetch(`${BASE_URL}/test/text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enrichedTranscript: enriched }),
    });
    const response = await res.json();
    const duration = Date.now() - startTime;

    console.log(`  回复："${response.response?.slice(0, 60)}..."`);
    console.log(`  耗时：${duration}ms`);

    if (response.corrections?.length > 0) {
      console.log(`  纠正数：${response.corrections.length}`);
      response.corrections.forEach((c: any) => {
        console.log(`    - "${c.original}" → "${c.correction}" (${c.type})`);
      });
    }

    results.push({
      scenarioCode: scenario.code,
      scenarioName: scenario.name,
      roundIndex: i + 1,
      description: round.description,
      enrichedTranscript: enriched,
      response,
      duration_ms: duration,
    });

    // Small delay to avoid overwhelming the server
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return results;
}

// ============================================================================
// HTML Report Generator
// ============================================================================

function generateHTMLReport(allResults: TestResult[]): string {
  // Analyze traces
  const nodeStats: Record<string, { count: number; totalMs: number; errors: number }> = {};
  const lowConfidenceTests: TestResult[] = [];
  const mediumConfidenceTests: TestResult[] = [];
  const highConfidenceTests: TestResult[] = [];

  allResults.forEach(result => {
    const conf = result.enrichedTranscript.overallConfidence;
    if (conf < 0.3) lowConfidenceTests.push(result);
    else if (conf < 0.7) mediumConfidenceTests.push(result);
    else highConfidenceTests.push(result);

    result.response.trace?.forEach((node: any) => {
      if (!nodeStats[node.node]) {
        nodeStats[node.node] = { count: 0, totalMs: 0, errors: 0 };
      }
      nodeStats[node.node].count++;
      nodeStats[node.node].totalMs += node.durationMs;
      if (node.output?.pipelineError) {
        nodeStats[node.node].errors++;
      }
    });
  });

  // Group results by scenario
  const resultsByScenario: Record<string, TestResult[]> = {};
  allResults.forEach(result => {
    if (!resultsByScenario[result.scenarioCode]) {
      resultsByScenario[result.scenarioCode] = [];
    }
    resultsByScenario[result.scenarioCode].push(result);
  });

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Pipeline 测试报告</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Microsoft YaHei', sans-serif;
    background: #f5f5f5;
    color: #333;
    line-height: 1.6;
    padding: 20px;
  }
  .container { max-width: 1400px; margin: 0 auto; }
  h1 {
    font-size: 28px;
    margin-bottom: 8px;
    color: #1a1a1a;
  }
  .meta {
    color: #666;
    font-size: 14px;
    margin-bottom: 30px;
  }
  .summary {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
    margin-bottom: 40px;
  }
  .stat-card {
    background: #fff;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 16px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  }
  .stat-card h3 {
    font-size: 12px;
    color: #666;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 8px;
  }
  .stat-card .value {
    font-size: 32px;
    font-weight: 600;
    color: #1a1a1a;
  }
  .stat-card .detail {
    font-size: 13px;
    color: #999;
    margin-top: 4px;
  }
  .scenario-tabs {
    display: flex;
    gap: 8px;
    margin-bottom: 20px;
    flex-wrap: wrap;
  }
  .scenario-tab {
    padding: 8px 16px;
    background: #fff;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.2s;
    font-size: 14px;
    color: #333;
  }
  .scenario-tab:hover { background: #f0f0f0; border-color: #999; }
  .scenario-tab.active { background: #2563eb; border-color: #2563eb; color: #fff; }
  .scenario-content { display: none; }
  .scenario-content.active { display: block; }
  .round {
    background: #fff;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    margin-bottom: 16px;
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  }
  .round-header {
    padding: 12px 16px;
    background: #f9f9f9;
    border-bottom: 1px solid #e0e0e0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    cursor: pointer;
  }
  .round-header:hover { background: #f0f0f0; }
  .round-title { font-weight: 500; color: #1a1a1a; }
  .round-meta { font-size: 13px; color: #666; }
  .round-body { padding: 16px; display: none; }
  .round-body.open { display: block; }
  .section { margin-bottom: 16px; }
  .section h4 {
    font-size: 12px;
    color: #666;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 8px;
  }
  .confidence-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .confidence-track {
    flex: 1;
    height: 8px;
    background: #e0e0e0;
    border-radius: 4px;
    overflow: hidden;
  }
  .confidence-fill {
    height: 100%;
    border-radius: 4px;
    transition: width 0.3s;
  }
  .confidence-fill.high { background: #22c55e; }
  .confidence-fill.medium { background: #f59e0b; }
  .confidence-fill.low { background: #ef4444; }
  .confidence-value {
    font-size: 14px;
    font-weight: 600;
    min-width: 40px;
    text-align: right;
    color: #1a1a1a;
  }
  .words {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-bottom: 8px;
  }
  .word {
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 13px;
  }
  .word.high { background: #d1fae5; color: #065f46; border: 1px solid #6ee7b7; }
  .word.medium { background: #fef3c7; color: #92400e; border: 1px solid #fbbf24; }
  .word.low { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
  .ai-response {
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 12px;
    font-size: 14px;
    line-height: 1.7;
    color: #374151;
  }
  .corrections {
    margin-top: 8px;
  }
  .correction-item {
    padding: 8px 12px;
    background: #fef3c7;
    border: 1px solid #fde68a;
    border-radius: 4px;
    margin-bottom: 4px;
    font-size: 13px;
    color: #78350f;
  }
  .correction-item .arrow { color: #92400e; margin: 0 8px; }
  .correction-item .type {
    display: inline-block;
    padding: 2px 6px;
    background: #fde68a;
    border-radius: 3px;
    font-size: 11px;
    margin-left: 8px;
    color: #78350f;
  }
  .trace-section {
    margin-top: 16px;
    border-top: 1px solid #e0e0e0;
    padding-top: 16px;
  }
  .trace-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    background: #f9fafb;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    cursor: pointer;
    font-size: 13px;
    color: #6b7280;
  }
  .trace-toggle:hover { background: #f3f4f6; color: #374151; }
  .trace-content { display: none; margin-top: 12px; }
  .trace-content.open { display: block; }
  .trace-node {
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    margin-bottom: 8px;
    overflow: hidden;
  }
  .trace-node-header {
    padding: 8px 12px;
    background: #f3f4f6;
    border-bottom: 1px solid #e5e7eb;
    display: flex;
    justify-content: space-between;
    font-size: 13px;
  }
  .trace-node-name { font-weight: 500; color: #059669; }
  .trace-node-duration { color: #6b7280; }
  .trace-node-body { padding: 12px; font-size: 12px; }
  .trace-node-body pre {
    background: #f3f4f6;
    padding: 8px;
    border-radius: 4px;
    overflow-x: auto;
    margin-top: 4px;
    font-family: 'Courier New', monospace;
    font-size: 11px;
    color: #374151;
  }
  .analysis {
    background: #fff;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    padding: 20px;
    margin-top: 40px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  }
  .analysis h2 {
    font-size: 20px;
    margin-bottom: 16px;
    color: #1a1a1a;
  }
  .analysis-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }
  .analysis-table th {
    text-align: left;
    padding: 10px;
    background: #f9fafb;
    border-bottom: 1px solid #e5e7eb;
    color: #6b7280;
    font-weight: 500;
  }
  .analysis-table td {
    padding: 10px;
    border-bottom: 1px solid #f3f4f6;
  }
  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
  }
  .badge.success { background: #d1fae5; color: #065f46; }
  .badge.warning { background: #fef3c7; color: #92400e; }
  .badge.error { background: #fee2e2; color: #991b1b; }
</style>
</head>
<body>
<div class="container">
  <h1>Pipeline 测试报告</h1>
  <div class="meta">生成时间：${new Date().toLocaleString('zh-CN')} | 总轮次：${allResults.length}</div>

  <div class="summary">
    <div class="stat-card">
      <h3>场景总数</h3>
      <div class="value">${Object.keys(resultsByScenario).length}</div>
    </div>
    <div class="stat-card">
      <h3>对话轮次</h3>
      <div class="value">${allResults.length}</div>
    </div>
    <div class="stat-card">
      <h3>平均耗时</h3>
      <div class="value">${Math.round(allResults.reduce((s, r) => s + r.duration_ms, 0) / allResults.length)}ms</div>
    </div>
    <div class="stat-card">
      <h3>低置信度</h3>
      <div class="value">${lowConfidenceTests.length}</div>
      <div class="detail">整体 &lt; 0.3</div>
    </div>
    <div class="stat-card">
      <h3>中置信度</h3>
      <div class="value">${mediumConfidenceTests.length}</div>
      <div class="detail">整体 0.3–0.7</div>
    </div>
    <div class="stat-card">
      <h3>高置信度</h3>
      <div class="value">${highConfidenceTests.length}</div>
      <div class="detail">整体 ≥ 0.7</div>
    </div>
  </div>

  <div class="scenario-tabs">
    ${Object.entries(resultsByScenario).map(([code, results], idx) => `
      <div class="scenario-tab ${idx === 0 ? 'active' : ''}" data-scenario="${code}">
        ${results[0].scenarioName} (${results.length})
      </div>
    `).join('')}
  </div>

  ${Object.entries(resultsByScenario).map(([code, results], idx) => `
    <div class="scenario-content ${idx === 0 ? 'active' : ''}" data-scenario="${code}">
      ${results.map(result => renderRound(result)).join('')}
    </div>
  `).join('')}

  <div class="analysis">
    <h2>Agent 性能分析</h2>
    <table class="analysis-table">
      <thead>
        <tr>
          <th>Agent</th>
          <th>调用次数</th>
          <th>平均耗时</th>
          <th>错误数</th>
          <th>状态</th>
        </tr>
      </thead>
      <tbody>
        ${Object.entries(nodeStats).map(([name, stats]) => `
          <tr>
            <td>${name}</td>
            <td>${stats.count}</td>
            <td>${Math.round(stats.totalMs / stats.count)}ms</td>
            <td>${stats.errors}</td>
            <td>
              ${stats.errors === 0
                ? '<span class="badge success">正常</span>'
                : `<span class="badge error">${stats.errors} 个错误</span>`}
            </td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>
</div>

<script>
document.querySelectorAll('.scenario-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.scenario-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.scenario-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.querySelector('.scenario-content[data-scenario="' + tab.dataset.scenario + '"]').classList.add('active');
  });
});

document.querySelectorAll('.round-header').forEach(header => {
  header.addEventListener('click', () => {
    const body = header.nextElementSibling;
    body.classList.toggle('open');
  });
});

document.querySelectorAll('.trace-toggle').forEach(toggle => {
  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const content = toggle.nextElementSibling;
    content.classList.toggle('open');
  });
});
</script>
</body>
</html>`;
}

function renderRound(result: TestResult): string {
  const conf = result.enrichedTranscript.overallConfidence;
  const confLevel = conf >= 0.7 ? 'high' : conf >= 0.3 ? 'medium' : 'low';

  return `
    <div class="round">
      <div class="round-header">
        <div class="round-title">第 ${result.roundIndex} 轮：${result.description}</div>
        <div class="round-meta">${result.duration_ms}ms</div>
      </div>
      <div class="round-body">
        <div class="section">
          <h4>ASR 输入</h4>
          <div class="confidence-bar">
            <span>整体置信度：</span>
            <div class="confidence-track">
              <div class="confidence-fill ${confLevel}" style="width: ${(conf * 100).toFixed(0)}%"></div>
            </div>
            <span class="confidence-value">${conf.toFixed(2)}</span>
          </div>
          <div class="words">
            ${result.enrichedTranscript.words.map((w: any) => {
              const level = w.confidence >= 0.7 ? 'high' : w.confidence >= 0.3 ? 'medium' : 'low';
              return `<span class="word ${level}" title="${w.confidence.toFixed(2)}">${w.word}</span>`;
            }).join('')}
          </div>
          ${result.enrichedTranscript.mediumConfidenceWords.length > 0 ? `
            <div style="font-size: 12px; color: #f59e0b; margin-top: 8px;">
              ⚠ 中置信度词汇：${result.enrichedTranscript.mediumConfidenceWords.map((w: any) => `"${w.word}" (${w.confidence.toFixed(2)})`).join(', ')}
            </div>
          ` : ''}
        </div>

        <div class="section">
          <h4>AI 回复</h4>
          <div class="ai-response">${result.response.response || '无回复'}</div>
          ${result.response.corrections?.length > 0 ? `
            <div class="corrections">
              ${result.response.corrections.map((c: any) => `
                <div class="correction-item">
                  "${c.original}"<span class="arrow">→</span>"${c.correction}"
                  <span class="type">${c.type}</span>
                  ${c.explanation_zh ? `<div style="color: #888; font-size: 12px; margin-top: 4px;">${c.explanation_zh}</div>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        ${result.response.trace?.length > 0 ? `
          <div class="trace-section">
            <div class="trace-toggle">
              <span>▶</span> 查看 Pipeline 追踪 (${result.response.trace.length} 个节点)
            </div>
            <div class="trace-content">
              ${result.response.trace.map((node: any) => `
                <div class="trace-node">
                  <div class="trace-node-header">
                    <span class="trace-node-name">${node.node}</span>
                    <span class="trace-node-duration">${node.durationMs}ms</span>
                  </div>
                  <div class="trace-node-body">
                    <div><strong>输入：</strong></div>
                    <pre>${JSON.stringify(node.input, null, 2).slice(0, 500)}${JSON.stringify(node.input).length > 500 ? '...' : ''}</pre>
                    <div style="margin-top: 8px;"><strong>输出：</strong></div>
                    <pre>${JSON.stringify(node.output, null, 2).slice(0, 500)}${JSON.stringify(node.output).length > 500 ? '...' : ''}</pre>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// ============================================================================
// Main
// ============================================================================

async function main() {
  console.log('Pipeline 综合测试');
  console.log('='.repeat(80));
  console.log(`测试 ${scenarios.length} 个场景，共 ${scenarios.reduce((s, sc) => s + sc.rounds.length, 0)} 轮对话`);
  console.log('');

  const allResults: TestResult[] = [];

  for (const scenario of scenarios) {
    try {
      const results = await runScenarioTest(scenario);
      allResults.push(...results);
    } catch (err) {
      console.error(`\n❌ 测试 ${scenario.name} 失败：`, err);
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log('测试完成！');
  console.log(`共执行 ${allResults.length} 轮对话`);
  console.log('='.repeat(80));

  // Generate HTML report
  const html = generateHTMLReport(allResults);
  const reportPath = 'test-report.html';
  writeFileSync(reportPath, html, 'utf-8');
  console.log(`\n✅ HTML 报告已生成：${reportPath}`);

  // Also save raw JSON data
  writeFileSync('test-results.json', JSON.stringify(allResults, null, 2), 'utf-8');
  console.log(`✅ 原始数据已保存：test-results.json`);
}

main().catch(console.error);
