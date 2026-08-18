import type { AiProvider, AiRequest, AiResponse } from "../provider";

/**
 * Echte provider (Claude Messages API). Bewust zonder SDK-afhankelijkheid,
 * zodat dit bestand het enige integratiepunt is. Wil je OpenAI, Azure of
 * Vertex gebruiken? Voeg een nieuw bestand toe dat `AiProvider` implementeert
 * en registreer het in `src/lib/ai/index.ts`.
 *
 * Bij elke fout — geen key, netwerkfout, ongeldige JSON, schemafout — valt de
 * call terug op de deterministische mock. De applicatie blijft dus altijd
 * werken en de UI laat zien dat het om mock-output gaat.
 */
export class AnthropicProvider implements AiProvider {
  readonly name = "anthropic";
  readonly model: string;
  private apiKey: string;

  constructor(apiKey: string, model: string) {
    this.apiKey = apiKey;
    this.model = model;
  }

  get available() {
    return this.apiKey.length > 0;
  }

  async generate<T>(req: AiRequest<T>): Promise<AiResponse<T>> {
    const start = Date.now();
    const fallback = (reason: string): AiResponse<T> => ({
      data: req.schema.parse(req.mock()),
      meta: {
        provider: this.name,
        model: this.model,
        mocked: true,
        fallbackReason: reason,
        durationMs: Date.now() - start,
      },
    });

    if (!this.available) return fallback("ANTHROPIC_API_KEY ontbreekt");

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: req.maxTokens ?? 8000,
          system: req.system,
          messages: [
            { role: "user", content: req.userPrompt },
            // Prefill forceert een JSON-object als eerste token.
            { role: "assistant", content: "{" },
          ],
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        return fallback(`API-fout ${res.status}: ${body.slice(0, 200)}`);
      }

      const json = (await res.json()) as {
        content?: { type: string; text?: string }[];
      };
      const text = (json.content ?? [])
        .filter((c) => c.type === "text")
        .map((c) => c.text ?? "")
        .join("");

      const raw = extractJson("{" + text);
      if (!raw) return fallback("Geen geldige JSON in het antwoord");

      const parsed = req.schema.safeParse(raw);
      if (!parsed.success) {
        return fallback(
          `Antwoord matcht het schema niet: ${parsed.error.issues
            .slice(0, 3)
            .map((i) => `${i.path.join(".")} ${i.message}`)
            .join("; ")}`,
        );
      }

      return {
        data: parsed.data,
        meta: {
          provider: this.name,
          model: this.model,
          mocked: false,
          durationMs: Date.now() - start,
        },
      };
    } catch (err) {
      return fallback(
        `Netwerk- of parsefout: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

function extractJson(text: string): unknown | null {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    return null;
  }
}
