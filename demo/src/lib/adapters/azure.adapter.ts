import type { PronunciationResult } from "./types";

const AZURE_SPEECH_REGION = process.env.AZURE_SPEECH_REGION ?? "eastasia";
const AZURE_SPEECH_KEY = process.env.AZURE_SPEECH_KEY ?? "";

interface AzureNBest {
  PronunciationAssessment?: {
    AccuracyScore: number;
    FluencyScore: number;
    CompletenessScore: number;
    ProsodyScore: number;
    PronScore: number;
  };
  Words?: Array<{
    Word: string;
    PronunciationAssessment?: {
      AccuracyScore: number;
      ErrorType: string;
    };
    Phonemes?: Array<{
      Phoneme: string;
      PronunciationAssessment?: {
        AccuracyScore: number;
      };
    }>;
  }>;
}

interface AzureAssessmentResponse {
  NBest?: AzureNBest[];
}

export class AzurePronunciationAdapter {
  private region: string;
  private apiKey: string;

  constructor() {
    this.region = AZURE_SPEECH_REGION;
    this.apiKey = AZURE_SPEECH_KEY;
  }

  getTokenUrl(): string {
    return `https://${this.region}.api.cognitive.microsoft.com/sts/v1.0/issueToken`;
  }

  getAssessmentUrl(): string {
    return `https://${this.region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed`;
  }

  async getAccessToken(): Promise<string> {
    const response = await fetch(this.getTokenUrl(), {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Azure token error: ${response.status}`);
    }

    return response.text();
  }

  async assessPronunciation(
    audioData: ArrayBuffer,
    referenceText: string
  ): Promise<PronunciationResult> {
    const token = await this.getAccessToken();

    const assessmentConfig = {
      referenceText,
      gradingSystem: "HundredMark",
      granularity: "Phoneme",
      phonemeAlphabet: "IPA",
      dimension: "Comprehensive",
    };

    const response = await fetch(this.getAssessmentUrl(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "audio/wav",
        "Pronunciation-Assessment": JSON.stringify(assessmentConfig),
      },
      body: audioData,
    });

    if (!response.ok) {
      throw new Error(`Azure assessment error: ${response.status}`);
    }

    const result: AzureAssessmentResponse = await response.json();
    return this.parseAssessmentResult(result);
  }

  private parseAssessmentResult(raw: AzureAssessmentResponse): PronunciationResult {
    const firstNBest = raw.NBest?.[0];
    const pa = firstNBest?.PronunciationAssessment;

    return {
      accuracyScore: pa?.AccuracyScore ?? 0,
      fluencyScore: pa?.FluencyScore ?? 0,
      completenessScore: pa?.CompletenessScore ?? 0,
      prosodyScore: pa?.ProsodyScore ?? 0,
      pronScore: pa?.PronScore ?? 0,
      words: (firstNBest?.Words ?? []).map((w) => ({
        word: w.Word,
        accuracyScore: w.PronunciationAssessment?.AccuracyScore ?? 0,
        errorType: w.PronunciationAssessment?.ErrorType ?? "None",
        phonemes: (w.Phonemes ?? []).map((p) => ({
          phoneme: p.Phoneme,
          accuracyScore: p.PronunciationAssessment?.AccuracyScore ?? 0,
        })),
      })),
    };
  }
}
