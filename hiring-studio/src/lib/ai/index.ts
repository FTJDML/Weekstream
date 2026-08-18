import "server-only";
import type { AiProvider } from "./provider";
import { MockProvider } from "./providers/mock";
import { AnthropicProvider } from "./providers/anthropic";

/**
 * Provider-registratie. AI-calls gebeuren altijd server-side; er staat nooit
 * een key in de browserbundle (`server-only` bewaakt dat).
 */
let cached: AiProvider | null = null;

export function getAiProvider(): AiProvider {
  if (cached) return cached;

  const kind = (process.env.AI_PROVIDER ?? "mock").toLowerCase();

  switch (kind) {
    case "anthropic": {
      const key = process.env.ANTHROPIC_API_KEY ?? "";
      const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5";
      cached = key ? new AnthropicProvider(key, model) : new MockProvider();
      break;
    }
    // Voeg hier extra providers toe (openai, azure, vertex, ...).
    default:
      cached = new MockProvider();
  }

  return cached;
}

export function aiProviderInfo() {
  const p = getAiProvider();
  return { name: p.name, model: p.model, available: p.available };
}

export type { AiProvider, AiRequest, AiResponse } from "./provider";
