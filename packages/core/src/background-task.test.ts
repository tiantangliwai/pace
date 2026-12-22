import { describe, expect, it } from "vitest";
import { limitBackgroundTaskOutput } from "./background-task";

describe("limitBackgroundTaskOutput", () => {
  it("keeps short output intact", () => {
    expect(limitBackgroundTaskOutput("first\nsecond\n")).toEqual({
      output: "first\nsecond\n",
      truncated: false,
    });
  });

  it("keeps the most recent 200 lines", () => {
    const input = Array.from({ length: 205 }, (_, index) => `line ${index}`).join("\n");
    const result = limitBackgroundTaskOutput(input);
    expect(result.truncated).toBe(true);
    expect(result.output.split("\n")).toHaveLength(200);
    expect(result.output.startsWith("line 5\n")).toBe(true);
    expect(result.output.endsWith("line 204")).toBe(true);
  });

  it("keeps valid UTF-8 and the most recent 128 KiB", () => {
    const input = "你".repeat(50_000);
    const result = limitBackgroundTaskOutput(input);
    expect(result.truncated).toBe(true);
    expect(new TextEncoder().encode(result.output).length).toBeLessThanOrEqual(128 * 1024);
    expect(result.output).not.toContain("�");
    expect(input.endsWith(result.output)).toBe(true);
  });
});
