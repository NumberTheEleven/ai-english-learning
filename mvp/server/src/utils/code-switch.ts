/**
 * Code-Switch Detector
 * Detects Chinese (mother tongue) insertion in English speech.
 *
 * Severity levels:
 *   - minor: <10 Chinese characters (single word/phrase gap)
 *   - major: ≥10 Chinese characters (full sentence switch)
 *
 * Chinese Unicode range: 一-鿿 (CJK Unified Ideographs)
 */

const CHINESE_PATTERN = /[一-鿿]+/g;

export interface CodeSwitchResult {
  detected: boolean;
  severity: "minor" | "major";
  chineseText: string;
  position: number;
}

/**
 * Detect Chinese (mother tongue) insertion in English speech.
 * Pure function, zero dependencies, zero latency.
 */
export function detectCodeSwitch(text: string): CodeSwitchResult {
  CHINESE_PATTERN.lastIndex = 0;

  const segments: Array<{ text: string; position: number }> = [];
  let match: RegExpExecArray | null;
  let totalChineseChars = 0;

  while ((match = CHINESE_PATTERN.exec(text)) !== null) {
    segments.push({
      text: match[0],
      position: match.index,
    });
    totalChineseChars += match[0].length;
  }

  if (segments.length === 0) {
    return {
      detected: false,
      severity: "minor",
      chineseText: "",
      position: -1,
    };
  }

  return {
    detected: true,
    severity: totalChineseChars >= 10 ? "major" : "minor",
    chineseText: segments.map((s) => s.text).join(""),
    position: segments[0].position,
  };
}
