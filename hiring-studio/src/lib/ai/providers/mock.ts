import type { AiProvider, AiRequest, AiResponse } from "../provider";

/**
 * Mock-provider: geen netwerkcall, volledig deterministisch. De output komt
 * uit de service-specifieke `mock()`-functie, die dezelfde intakecontext
 * gebruikt als de echte prompt. Zo blijft de demo representatief én
 * feitelijk correct.
 */
export class MockProvider implements AiProvider {
  readonly name = "mock";
  readonly model = null;
  readonly available = true;

  async generate<T>(req: AiRequest<T>): Promise<AiResponse<T>> {
    const start = Date.now();
    const data = req.schema.parse(req.mock());
    return {
      data,
      meta: {
        provider: this.name,
        model: null,
        mocked: true,
        fallbackReason: "Geen AI-provider geconfigureerd (AI_PROVIDER=mock)",
        durationMs: Date.now() - start,
      },
    };
  }
}
