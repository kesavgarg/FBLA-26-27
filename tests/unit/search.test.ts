import { describe, expect, it } from "vitest";
import { editDistance, suggestSearch } from "@/lib/domain/search";

const items = [
  { name: "Vitamin D3 2000 IU", description: "Daily bone support" },
  { name: "Vitamina C", description: "Con sabor a limón" },
  { name: "Digital Thermometer", description: "Reads in ten seconds" },
];

describe("editDistance", () => {
  it.each([
    ["vitamin", "vitamin", 0],
    ["vitamn", "vitamin", 1],
    ["thermomter", "thermometer", 1],
    ["kitten", "sitting", 3],
    ["", "abc", 3],
  ])("%s → %s takes %i edits", (a, b, edits) => {
    expect(editDistance(a, b)).toBe(edits);
    expect(editDistance(b, a)).toBe(edits); // same in both directions
  });
});

describe("suggestSearch", () => {
  it("fixes a misspelled word", () => expect(suggestSearch(items, "thermomter")).toBe("thermometer"));
  it("fixes one word and keeps the correct one", () => expect(suggestSearch(items, "digtal thermometer")).toBe("digital thermometer"));
  it("ignores accents and capital letters", () => expect(suggestSearch(items, "LIMÓM")).toBe("limon"));
  it("leaves correct or partial words alone", () => {
    expect(suggestSearch(items, "vitamin")).toBeNull();
    expect(suggestSearch(items, "therm")).toBeNull();
  });
  it("does not guess when nothing is close", () => expect(suggestSearch(items, "zzzz-not-a-product")).toBeNull());
  it("does not guess at only part of a search", () => expect(suggestSearch(items, "vitamn spaceship")).toBeNull());
  it("handles empty text", () => expect(suggestSearch(items, "   ")).toBeNull());
});
