import "server-only";

import { serverEnv } from "@/lib/env/server";

import {
  MEAL_RESPONSE_SCHEMA,
  MEAL_SYSTEM_PROMPT,
  parseMealEstimate,
  type EstimatedItem,
} from "./meal-estimate";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 20_000;

/**
 * "-latest" aliases follow Google's current Flash models, so this doesn't
 * break when a dated model is retired. The lite model answers in a couple of
 * seconds; the full one is the fallback when lite is overloaded.
 */
const DEFAULT_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];

export type GeminiFailure = "unconfigured" | "busy" | "failed";

export class GeminiError extends Error {
  constructor(public readonly kind: GeminiFailure) {
    super(`Gemini request ${kind}`);
  }
}

export interface MealInput {
  text?: string;
  /** A JPEG, base64-encoded. Passed through to Google and never stored. */
  imageBase64?: string;
}

export function isGeminiConfigured(): boolean {
  return Boolean(serverEnv().GEMINI_API_KEY);
}

async function ask(model: string, key: string, input: MealInput): Promise<EstimatedItem[]> {
  const parts: object[] = [];
  if (input.imageBase64) {
    parts.push({ inline_data: { mime_type: "image/jpeg", data: input.imageBase64 } });
  }
  parts.push({ text: input.text || "Estimate the meal in this photo." });

  const response = await fetch(`${ENDPOINT}/${model}:generateContent`, {
    method: "POST",
    // The key travels in a header, not the URL, so it can't end up in logs.
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: MEAL_SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: MEAL_RESPONSE_SCHEMA,
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  // Over quota or overloaded: worth trying the next model.
  if (response.status === 429 || response.status === 503) throw new GeminiError("busy");
  if (!response.ok) {
    console.error("gemini request failed", { model, status: response.status });
    throw new GeminiError("failed");
  }

  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = (body.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  try {
    return parseMealEstimate(JSON.parse(text));
  } catch {
    // Blocked or truncated answers aren't valid JSON; treat as "nothing found".
    return [];
  }
}

/** Estimate the foods in a described or photographed meal. */
export async function estimateMealWithGemini(input: MealInput): Promise<EstimatedItem[]> {
  const env = serverEnv();
  if (!env.GEMINI_API_KEY) throw new GeminiError("unconfigured");
  const models = env.GEMINI_MODEL ? [env.GEMINI_MODEL, ...DEFAULT_MODELS] : DEFAULT_MODELS;

  let last: GeminiFailure = "failed";
  for (const model of [...new Set(models)]) {
    try {
      return await ask(model, env.GEMINI_API_KEY, input);
    } catch (error) {
      // A timeout counts as busy; anything else we don't recognise as failed.
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      last = error instanceof GeminiError ? error.kind : timedOut ? "busy" : "failed";
      if (last !== "busy") break;
    }
  }
  throw new GeminiError(last);
}
