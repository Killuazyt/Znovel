import type { OpenAICompatibleConfig } from "./types.js";

export function validateOpenAICompatibleConfig(config: OpenAICompatibleConfig): string[] {
  const errors: string[] = [];

  if (!config.baseURL.trim()) {
    errors.push("baseURL is required.");
  }

  try {
    const url = new URL(config.baseURL);
    if (!["http:", "https:"].includes(url.protocol)) {
      errors.push("baseURL must use http or https.");
    }
  } catch {
    errors.push("baseURL must be a valid URL.");
  }

  if (!config.model.trim()) {
    errors.push("model is required.");
  }

  if (config.temperature !== undefined && (config.temperature < 0 || config.temperature > 2)) {
    errors.push("temperature must be between 0 and 2.");
  }

  return errors;
}

export function isOpenAICompatibleConfig(config: OpenAICompatibleConfig): boolean {
  return validateOpenAICompatibleConfig(config).length === 0;
}

