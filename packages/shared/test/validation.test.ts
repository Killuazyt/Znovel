import { describe, expect, it } from "vitest";
import { validateOpenAICompatibleConfig } from "../src/index.js";

describe("validateOpenAICompatibleConfig", () => {
  it("accepts an OpenAI-compatible endpoint", () => {
    expect(
      validateOpenAICompatibleConfig({
        baseURL: "https://api.openai.com/v1",
        model: "example-model",
        temperature: 0.7
      })
    ).toEqual([]);
  });

  it("rejects invalid values", () => {
    const errors = validateOpenAICompatibleConfig({
      baseURL: "not a url",
      model: "",
      temperature: 3
    });

    expect(errors).toContain("baseURL must be a valid URL.");
    expect(errors).toContain("model is required.");
    expect(errors).toContain("temperature must be between 0 and 2.");
  });
});

