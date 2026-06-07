import { PronunciationProvider, PronunciationConfig, PronunciationResult, PhonemeError } from "../types.js";
import crypto from "crypto";

/**
 * Tencent Cloud SOE (Spoken English Evaluation) Adapter
 *
 * Implements TC3-HMAC-SHA256 signing for the Tencent Cloud API.
 * Uses TransmitOralProcessWithInit for single-shot pronunciation evaluation.
 *
 * Docs: https://cloud.tencent.com/document/product/884/19318
 */

const SOE_HOST = "soe.tencentcloudapi.com";
const SOE_SERVICE = "soe";
const SOE_VERSION = "2018-07-24";
const SOE_ACTION = "TransmitOralProcessWithInit";

export class TencentSOEAdapter implements PronunciationProvider {
  name = "tencent-soe";
  private secretId: string;
  private secretKey: string;
  private soeAppId: string;
  private region: string;

  constructor() {
    this.secretId = process.env.TENCENT_SECRET_ID || "";
    this.secretKey = process.env.TENCENT_SECRET_KEY || "";
    this.soeAppId = process.env.TENCENT_SOE_APP_ID || "default";
    this.region = process.env.TENCENT_SOE_REGION || "ap-guangzhou";

    if (!this.secretId || !this.secretKey) {
      throw new Error("TENCENT_SECRET_ID and TENCENT_SECRET_KEY are required for Tencent SOE");
    }
  }

  async evaluate(audioBuffer: Buffer, config: PronunciationConfig): Promise<PronunciationResult> {
    const audioBase64 = audioBuffer.toString("base64");
    const sessionId = crypto.randomUUID();

    const payload = JSON.stringify({
      SeqId: 1,
      IsEnd: 1,
      VoiceFileType: "wav",
      VoiceEncodeType: 1,
      UserVoiceData: audioBase64,
      SessionId: sessionId,
      SoeAppId: this.soeAppId,
      IsLongLifeSession: 0,
      TextMode: config.referenceText ? 0 : 1,
      RefText: config.referenceText || "",
      EvalMode: 0, // word-level evaluation
      ScoreCoeff: 1,
      ServerType: 0,
      IsAsync: 0,
      IsQuery: 0,
    });

    const { authorization, timestamp } = this.sign(payload);

    const response = await fetch(`https://${SOE_HOST}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Host": SOE_HOST,
        "X-TC-Action": SOE_ACTION,
        "X-TC-Version": SOE_VERSION,
        "X-TC-Timestamp": String(timestamp),
        "X-TC-Region": this.region,
        "Authorization": authorization,
      },
      body: payload,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Tencent SOE API error: ${response.status} — ${errorText}`);
    }

    const data = await response.json() as any;
    if (data.Response?.Error) {
      throw new Error(`Tencent SOE error: ${data.Response.Error.Code} — ${data.Response.Error.Message}`);
    }

    return this.mapResult(data.Response, audioBuffer);
  }

  /**
   * TC3-HMAC-SHA256 signature generation
   * Implements Tencent Cloud API v3 signing process
   */
  private sign(payload: string): { authorization: string; timestamp: number } {
    const timestamp = Math.floor(Date.now() / 1000);
    const date = new Date(timestamp * 1000).toISOString().slice(0, 10);

    // Step 1: Canonical Request
    const canonicalHeaders = `content-type:application/json\nhost:${SOE_HOST}\n`;
    const signedHeaders = "content-type;host";
    const hashedPayload = sha256(payload);
    const canonicalRequest = `POST\n/\n\n${canonicalHeaders}\n${signedHeaders}\n${hashedPayload}`;

    // Step 2: String to Sign
    const algorithm = "TC3-HMAC-SHA256";
    const credentialScope = `${date}/${SOE_SERVICE}/tc3_request`;
    const hashedCanonicalRequest = sha256(canonicalRequest);
    const stringToSign = `${algorithm}\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`;

    // Step 3: Signature
    const kDate = hmacSha256(Buffer.from(`TC3${this.secretKey}`, "utf8"), date);
    const kService = hmacSha256(kDate, SOE_SERVICE);
    const kSigning = hmacSha256(kService, "tc3_request");
    const signature = hmacSha256(kSigning, stringToSign).toString("hex");

    // Step 4: Authorization header
    const authorization = `${algorithm} Credential=${this.secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    return { authorization, timestamp };
  }

  /**
   * Map Tencent SOE response to our standard PronunciationResult format
   */
  private mapResult(response: any, _audioBuffer: Buffer): PronunciationResult {
    const scores = {
      accuracy: response.PronAccuracy ?? 0,
      fluency: response.PronFluency ?? 0,
      completeness: response.PronCompletion ?? 0,
      prosody: 0,
      overall: response.SuggestedScore ?? 0,
    };

    const words = response.Words || [];
    const phonemeErrors: PhonemeError[] = [];

    for (const word of words) {
      const wordPhonemes = word.Phonemes || [];
      for (const p of wordPhonemes) {
        if (p.PronAccuracy != null && p.PronAccuracy < 80) {
          phonemeErrors.push({
            phoneme: p.Phoneme || "",
            expected: p.Phoneme || "",
            actual: p.PronAccuracy < 50 ? "mispronounced" : "weak",
            confidence: (p.PronAccuracy || 0) / 100,
            position: word.Offset || 0,
          });
        }
      }
    }

    return {
      scores,
      phonemeErrors,
      duration: _audioBuffer.length / 32000, // rough estimate: 16kHz 16-bit mono
    };
  }
}

function sha256(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}
