import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/** Every Claude call goes through here, so models are chosen in one place. */
export const MODELS = {
  documents: "claude-sonnet-5-6",
  profileImport: "claude-sonnet-5-6",
} as const;

/** USD per million tokens [input, output], for the usage log only. */
const PRICES: Record<string, [number, number]> = {
  "claude-sonnet-5-6": [2, 10],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-6": [4, 20],
  "claude-haiku-5-5": [0.1, 0.5],
};

/** The model answered, but not with something usable. The message is safe to show to users. */
export class AIOutputError extends Error {}

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!process.env.CLAUDE_API_KEY) throw new Error("CLAUDE_API_KEY is not configured");
  // The SDK retries 408/409/429/5xx (incl. 529 overloaded) with backoff
  client ??= new Anthropic({ apiKey: process.env.CLAUDE_API_KEY, maxRetries: 2 });
  return client;
}

export interface GenerateOptions<S extends z.ZodType> {
  /** Name shown in the usage log */
  task: string;
  model: string;
  system: string;
  content: string | Anthropic.Beta.BetaContentBlockParam[];
  schema: S;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  timeoutMs?: number;
}

export interface GenerateResult<T> {
  data: T;
  model: string;
  outputTokens: number;
}

/** Ask Claude for JSON matching `schema`. */
export async function generateJson<S extends z.ZodType>(opts: GenerateOptions<S>): Promise<GenerateResult<z.infer<S>>> {
  const started = Date.now();
  const response = await getClient().beta.messages.create(
    {
      model: opts.model,
      max_tokens: opts.maxTokens ?? 16000,
      system: opts.system,
      output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(opts.schema) },
      // If the model declines, the API retries on its default fallback model
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: opts.content }],
    },
    { timeout: opts.timeoutMs ?? 90_000 },
  );

  const { input_tokens: input, output_tokens: output } = response.usage;
  const price = PRICES[opts.model];
  console.log(
    `AI ${opts.task}: ${response.model}, ${input} in / ${output} out, ` +
    `${price ? `$${((input * price[0] + output * price[1]) / 1e6).toFixed(4)}, ` : ""}${((Date.now() - started) / 1000).toFixed(1)}s, ${response.stop_reason}`,
  );

  if (response.stop_reason === "refusal") {
    throw new AIOutputError("The AI declined this request. Try different instructions.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new AIOutputError("The result was too long and got cut off. Please try again.");
  }

  const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).pop();
  let json: unknown;
  try {
    json = JSON.parse(text || "");
  } catch {
    throw new AIOutputError("The AI returned an unusable answer. Please try again.");
  }
  const parsed = opts.schema.safeParse(json);
  if (!parsed.success) {
    console.error(`AI ${opts.task}: answer doesn't match the schema:`, parsed.error.issues.slice(0, 3));
    throw new AIOutputError("The AI returned an unusable answer. Please try again.");
  }
  return { data: parsed.data, model: response.model, outputTokens: output };
}
