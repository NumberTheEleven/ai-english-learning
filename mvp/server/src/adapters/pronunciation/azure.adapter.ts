import { PronunciationProvider, PronunciationConfig, PronunciationResult, PhonemeError } from "../types.js";

/**
 * Azure Speech Adapter — Pronunciation Assessment API
 */

export class AzureAdapter implements PronunciationProvider {
  name = "azure";
  private subscriptionKey: string;
  private region: string;

  constructor() {
    this.subscriptionKey = process.env.AZURE_SPEECH_KEY || "";
    this.region = process.env.AZURE_SPEECH_REGION || "eastasia";

    if (!this.subscriptionKey) {
      throw new Error("AZURE_SPEECH_KEY not set");
    }
  }

  async evaluate(audioBuffer: Buffer, config: PronunciationConfig): Promise<PronunciationResult> {
    const url = `https://${this.region}.stt.speech.microsoft.com/speech/recognition/pronunciationassessment/cognitiveservices/v1?language=${config.language}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": this.subscriptionKey,
        "Content-Type": "audio/wav",
        Accept: "application/json",
        "Pronunciation-Assessment": Buffer.from(
          JSON.stringify({
            ReferenceText: config.referenceText || "",
            GradingSystem: "HundredMark",
            Granularity: "Phoneme",
          })
        ).toString("base64"),
      },
      body: audioBuffer,
    });

    if (!response.ok) {
      throw new Error(`Azure Speech API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json() as any;
    const pronunciationAssessment = data.NBest?.[0]?.PronunciationAssessment;

    if (!pronunciationAssessment) {
      throw new Error("No pronunciation assessment in response");
    }

    // Extract phoneme errors
    const phonemeErrors: PhonemeError[] = [];
    const words = data.NBest?.[0]?.Words || [];

    for (const word of words) {
      if (word.PronunciationAssessment?.ErrorType && word.PronunciationAssessment.ErrorType !== "None") {
        phonemeErrors.push({
          phoneme: word.Word,
          expected: word.Word,
          actual: word.PronunciationAssessment.ErrorType,
          confidence: word.PronunciationAssessment.AccuracyScore / 100,
          position: word.Offset,
        });
      }
    }

    return {
      scores: {
        accuracy: pronunciationAssessment.AccuracyScore,
        fluency: pronunciationAssessment.FluencyScore,
        completeness: pronunciationAssessment.CompletenessScore,
        prosody: pronunciationAssessment.ProsodyScore || 0,
        overall: pronunciationAssessment.PronScore,
      },
      phonemeErrors,
      duration: data.Duration ? data.Duration / 10000000 : 0, // Convert from 100ns to seconds
    };
  }
}
