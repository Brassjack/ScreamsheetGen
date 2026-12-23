import { describe, expect, it, vi } from "vitest";
import { fillBlanks, generateTakes, surprise, type ChatFn, type Surprise } from "../server/llm.ts";
import { emptyDetails, type CharacterSpec } from "../src/types.ts";

const spec: CharacterSpec = { name: "", role: "", sex: "Male", framing: "bust", description: "A noodle cook.", details: { ...emptyDetails(), hair: "bald" } };
const takes = (n: number) => JSON.stringify({ takes: Array.from({ length: n }, (_, i) => ({ caption: `T${i}`, twist: ` Twist ${i}. ` })) });
const invented: Surprise = {
  name: "Odalys", role: "Civilian", sex: "Female", description: "Someone else.",
  details: { ...emptyDetails(), hair: "long", clothes: "apron", cyberware: "none" },
};

describe("generateTakes", () => {
  it("returns the number asked for", async () => {
    const t = await generateTakes(spec, 2, "m", async () => takes(2));
    expect(t).toEqual([{ caption: "T0", twist: "Twist 0." }, { caption: "T1", twist: "Twist 1." }]);
  });
  it("retries once after a wrong count, then gives up", async () => {
    const ok = vi.fn<ChatFn>().mockResolvedValueOnce(takes(3)).mockResolvedValueOnce(takes(4));
    expect(await generateTakes(spec, 4, "m", ok)).toHaveLength(4);
    const bad = vi.fn<ChatFn>(async () => "nope");
    expect(await generateTakes(spec, 4, "m", bad)).toBeNull();
    expect(bad).toHaveBeenCalledTimes(2);
  });
});

describe("surprise", () => {
  it("fills blanks and never replaces what the GM typed", () => {
    const s = fillBlanks(spec, invented);
    expect(s).toMatchObject({ name: "Odalys", role: "Civilian", sex: "Male", description: "A noodle cook.", framing: "bust" });
    expect(s.details).toMatchObject({ hair: "bald", clothes: "apron", cyberware: "none", age: "" });
  });
  it("rejects an unknown role", async () => {
    expect(await surprise(spec, "m", async () => JSON.stringify({ ...invented, role: "Wizard" }))).toBeNull();
    expect((await surprise(spec, "m", async () => JSON.stringify(invented)))?.name).toBe("Odalys");
  });
});
