import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

/** Every AI call goes through here, so models are chosen in one place. */
export const MODELS = {
  documents: "claude-sonnet-5-6",
  profileImport: "claude-sonnet-5-6",
  // Compared on 60 stored jobs (2026-12): luna kept 22/22 jobs the user applied to,
  // Haiku 5.5 kept 19-20, at the same cost. See docs/project_notes/decisions.md
  judge: "gpt-6-luna",
  jobImport: "claude-haiku-5-5",
} as const;

/** USD per million tokens [input, output], for the usage log only. */
const PRICES: Record<string, [number, number]> = {
  "claude-sonnet-5-6": [2, 10],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-6": [4, 20],
  "claude-haiku-5-5": [0.1, 0.5],
  "gpt-6-luna": [0.1, 0.5],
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

interface RawAnswer {
  text: string;
  model: string;
  input: number;
  output: number;
  stop: string;
}

/** Ask the model for JSON matching `schema`. */
export async function generateJson<S extends z.ZodType>(opts: GenerateOptions<S>): Promise<GenerateResult<z.infer<S>>> {
  const started = Date.now();
  const answer = opts.model.startsWith("gpt-") ? await askOpenAI(opts) : await askClaude(opts);

  const price = PRICES[opts.model];
  console.log(
    `AI ${opts.task}: ${answer.model}, ${answer.input} in / ${answer.output} out, ` +
    `${price ? `$${((answer.input * price[0] + answer.output * price[1]) / 1e6).toFixed(4)}, ` : ""}${((Date.now() - started) / 1000).toFixed(1)}s, ${answer.stop}`,
  );

  if (answer.stop === "refusal") {
    throw new AIOutputError("The AI declined this request. Try different instructions.");
  }
  if (answer.stop === "max_tokens") {
    throw new AIOutputError("The result was too long and got cut off. Please try again.");
  }

  let json: unknown;
  try {
    json = JSON.parse(answer.text);
  } catch {
    throw new AIOutputError("The AI returned an unusable answer. Please try again.");
  }
  const parsed = opts.schema.safeParse(json);
  if (!parsed.success) {
    console.error(`AI ${opts.task}: answer doesn't match the schema:`, parsed.error.issues.slice(0, 3));
    throw new AIOutputError("The AI returned an unusable answer. Please try again.");
  }
  return { data: parsed.data, model: answer.model, outputTokens: answer.output };
}

async function askOpenAI<S extends z.ZodType>(opts: GenerateOptions<S>): Promise<RawAnswer> {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");
  if (typeof opts.content !== "string") throw new Error("OpenAI tasks take text only");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    signal: AbortSignal.timeout(opts.timeoutMs ?? 90_000),
    body: JSON.stringify({
      model: opts.model,
      reasoning_effort: "none",
      temperature: 0.3,
      max_completion_tokens: opts.maxTokens ?? 16000,
      response_format: {
        type: "json_schema",
        json_schema: { name: "answer", strict: true, schema: z.toJSONSchema(opts.schema) },
      },
      messages: [{ role: "system", content: opts.system }, { role: "user", content: opts.content }],
    }),
  });
  if (!response.ok) throw new Error(`OpenAI API error ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const data = await response.json();
  const choice = data.choices?.[0];
  return {
    text: choice?.message?.content || "",
    model: data.model || opts.model,
    input: data.usage?.prompt_tokens ?? 0,
    output: data.usage?.completion_tokens ?? 0,
    stop: choice?.message?.refusal ? "refusal" : choice?.finish_reason === "length" ? "max_tokens" : "end_turn",
  };
}

async function askClaude<S extends z.ZodType>(opts: GenerateOptions<S>): Promise<RawAnswer> {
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

  return {
    text: response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).pop() || "",
    model: response.model,
    input: response.usage.input_tokens,
    output: response.usage.output_tokens,
    stop: response.stop_reason || "",
  };
}
