import { access } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEAR, GEAR_DIR, findGear, gearLines } from "../server/gear.ts";
import { editPrompt, picturePrompt } from "../server/prompt.ts";
import { emptyDetails, type CharacterSpec } from "../src/types.ts";

const names = (t: string) => findGear(t).map((g) => g.name);
const spec: CharacterSpec = {
  name: "", role: "", sex: "", framing: "half", description: "An edgerunner.",
  details: { ...emptyDetails(), cyberware: "arms have mantis blades", gear: "Mantis Blades" },
};

describe("findGear", () => {
  it("matches singular, plural, case and punctuation", () => {
    expect(names("one Mantis-Blade")).toEqual(["Mantis blades"]);
    expect(names("a Slice 'N Dice")).toEqual(["Slice 'N Dice"]);
    expect(names("wolvers, popup shotgun")).toEqual(["Wolvers", "Popup ranged weapon"]);
  });
  it("ignores lookalikes and gear that is ruled out", () => {
    expect(names("a friendly ripperdoc")).toEqual(["Ripperdoc"]);
    expect(names("no mantis blades")).toEqual([]);
    expect(names("without wolvers")).toEqual([]);
  });
  it("matches every entry by its own name", () => {
    for (const g of GEAR) expect(g.match.map((m) => names(m))).toEqual(g.match.map(() => [g.name]));
  });
  it("has well-formed triggers, each used once", () => {
    const all = GEAR.flatMap((g) => g.match);
    expect(all.filter((m) => !/^[a-z0-9]+( [a-z0-9]+)*$/.test(m))).toEqual([]);
    expect(all.filter((m, i) => all.indexOf(m) !== i)).toEqual([]);
  });
  it("prefers the longest term and keeps the order of the text", () => {
    expect(names("popup shotgun and a heavy smg")).toEqual(["Popup ranged weapon", "Heavy SMG"]);
    expect(names("a Philharmonic Vampyre with wolvers")).toEqual(["Philharmonic Vampyres", "Wolvers"]);
    expect(names("wolvers, wolvers and a cyberarm")).toEqual(["Wolvers", "Cyberarm"]);
  });
  it("leaves everyday words alone", () => {
    expect(names("A corporate agent who loves animals, drinks alone and fears the afterlife")).toEqual([]);
    expect(names("a scavenger kid with plenty of moxie, a red scarf and a shard of glass")).toEqual([]);
  });
});

describe("gear in prompts", () => {
  it("describes each item once in new pictures, and in edits that mention it", () => {
    const looks = GEAR[0].looks;
    expect(picturePrompt(spec, "").split(looks)).toHaveLength(2);
    expect(editPrompt("give them mantis blades")).toContain(looks);
    expect(editPrompt("add a hat")).not.toContain("Get these right");
  });
  it("numbers reference images after the ones already sent", () => {
    const lines = gearLines([{ kind: "x", source: "x", name: "A", match: [], looks: "a", ref: "a.webp" }, { kind: "x", source: "x", name: "B", match: [], looks: "b" }, { kind: "x", source: "x", name: "C", match: [], looks: "c", ref: "c.webp" }], 4);
    expect(lines[1]).toContain("Reference image 4");
    expect(lines[2]).not.toContain("Reference image");
    expect(lines[3]).toContain("Reference image 5");
  });
  it("has every reference picture on disk", async () => {
    for (const g of GEAR) if (g.ref) await access(path.join(GEAR_DIR, g.ref));
  });
});
