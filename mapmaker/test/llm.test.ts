import { describe, expect, it, vi } from "vitest";
import { QuestionsSchema, generateQuestions, generateVariations, parseReply, type ChatFn } from "../server/llm.ts";
import type { MapSpec } from "../src/types.ts";

const spec: MapSpec = { description: "A noodle bar.", squaresW: 20, squaresH: 15, openness: "cramped", answers: [] };
const goodQuestions = JSON.stringify({
  questions: [
    { text: "Kitchen link?", options: ["Hatch", "Door"] },
    { text: "Time of day?", options: ["Night", "Dawn", "Noon"] },
    { text: "Condition?", options: ["Clean", "Trashed"] },
  ],
});
const goodVariations = JSON.stringify({
  variations: [1, 2, 3, 4].map((i) => ({ caption: `Take ${i}`, twist: `Twist ${i}.` })),
});

describe("parseReply", () => {
  it("accepts a good reply, including one in a code fence", () => {
    expect(parseReply(goodQuestions, QuestionsSchema).questions).toHaveLength(3);
    expect(parseReply("```json\n" + goodQuestions + "\n```", QuestionsSchema).questions).toHaveLength(3);
  });
  it("rejects too few questions, too many options, and bad JSON", () => {
    expect(() => parseReply(JSON.stringify({ questions: [] }), QuestionsSchema)).toThrow(/format/);
    const tooMany = { questions: [0, 1, 2].map(() => ({ text: "Q", options: ["a", "b", "c", "d", "e"] })) };
    expect(() => parseReply(JSON.stringify(tooMany), QuestionsSchema)).toThrow(/format/);
    expect(() => parseReply("not json", QuestionsSchema)).toThrow(/JSON/);
  });
});

describe("generateQuestions", () => {
  it("returns questions with ids", async () => {
    const chat: ChatFn = vi.fn(async () => goodQuestions);
    const qs = await generateQuestions(spec, "m", chat);
    expect(qs.map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
    expect(chat).toHaveBeenCalledTimes(1);
  });
  it("retries once after a bad reply", async () => {
    const chat = vi.fn<ChatFn>().mockResolvedValueOnce("{}").mockResolvedValueOnce(goodQuestions);
    expect(await generateQuestions(spec, "m", chat)).toHaveLength(3);
    expect(chat).toHaveBeenCalledTimes(2);
  });
  it("returns no questions after two failures", async () => {
    const chat = vi.fn<ChatFn>().mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce("nope");
    expect(await generateQuestions(spec, "m", chat)).toEqual([]);
    expect(chat).toHaveBeenCalledTimes(2);
  });
  it("tells the model the openness level", async () => {
    const chat = vi.fn<ChatFn>(async () => goodQuestions);
    await generateQuestions(spec, "m", chat);
    expect(chat.mock.calls[0][0].user).toContain("Openness: cramped");
  });
});

describe("generateVariations", () => {
  it("returns exactly four variations", async () => {
    const v = await generateVariations(spec, "m", async () => goodVariations);
    expect(v).toHaveLength(4);
    expect(v![0]).toEqual({ caption: "Take 1", twist: "Twist 1." });
  });
  it("returns null after two bad replies, so callers fall back", async () => {
    const three = JSON.stringify({ variations: [1, 2, 3].map((i) => ({ caption: `T${i}`, twist: "x" })) });
    expect(await generateVariations(spec, "m", async () => three)).toBeNull();
  });
});
