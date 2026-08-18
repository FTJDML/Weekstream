import type { ZodType } from "zod";

export type AiRequest<T> = {
  /** Taaknaam, o.a. voor logging en mock-dispatch. */
  task: string;
  system: string;
  userPrompt: string;
  schema: ZodType<T>;
  /**
   * Deterministische fallback. Wordt gebruikt als er geen echte provider is
   * geconfigureerd, of als de echte provider faalt. De mock is bewust
   * afgeleid uit dezelfde context als de prompt, zodat demo-output nooit
   * feiten bevat die niet in de intake staan.
   */
  mock: () => T;
  maxTokens?: number;
};

export type AiResponse<T> = {
  data: T;
  meta: {
    provider: string;
    model: string | null;
    /** true = deterministische mock-output, geen echte AI-call. */
    mocked: boolean;
    /** Reden waarom er is teruggevallen op de mock (indien van toepassing). */
    fallbackReason?: string;
    durationMs: number;
  };
};

export interface AiProvider {
  readonly name: string;
  readonly model: string | null;
  readonly available: boolean;
  generate<T>(req: AiRequest<T>): Promise<AiResponse<T>>;
}
