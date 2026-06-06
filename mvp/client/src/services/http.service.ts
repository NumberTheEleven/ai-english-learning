import type { ScenarioInfo, SessionConfig, TextResponse } from "../types/api";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787";

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const options: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text();
    throw new HttpError(res.status, text);
  }
  return res.json() as Promise<T>;
}

export const httpService = {
  get<T>(path: string): Promise<T> {
    return request<T>("GET", path);
  },

  post<T>(path: string, body?: unknown): Promise<T> {
    return request<T>("POST", path, body);
  },

  getScenarios(): Promise<{ scenarios: ScenarioInfo[] }> {
    return this.get<{ scenarios: ScenarioInfo[] }>("/scenarios");
  },

  createSession(scenarioCode: string, startPhase?: string): Promise<{ session: SessionConfig }> {
    return this.post<{ session: SessionConfig }>("/test/session", { scenarioCode, startPhase });
  },

  sendText(text: string): Promise<TextResponse> {
    return this.post<TextResponse>("/test/text", { text });
  },
};

export { HttpError };
