import type { OpenAICompatibleConfig } from "@znovel/shared";
import { validateOpenAICompatibleConfig } from "@znovel/shared";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMClient {
  readonly model: string;
  complete(messages: ChatMessage[]): Promise<string>;
}

export class OpenAICompatibleClient implements LLMClient {
  readonly model: string;

  constructor(private readonly config: OpenAICompatibleConfig) {
    const errors = validateOpenAICompatibleConfig(config);
    if (errors.length > 0) {
      throw new Error(errors.join(" "));
    }
    if (!config.apiKey?.trim()) {
      throw new Error("apiKey is required for live model calls.");
    }
    this.model = config.model;
  }

  async complete(messages: ChatMessage[]): Promise<string> {
    const endpoint = new URL(this.config.baseURL.replace(/\/$/, "") + "/chat/completions");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        temperature: this.config.temperature ?? 0.7
      })
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Model request failed (${response.status}): ${body.slice(0, 500)}`);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Model response did not include message content.");
    }

    return content;
  }
}

