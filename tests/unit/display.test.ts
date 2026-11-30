import { describe, expect, it } from "vitest";
import { DEFAULT_DISPLAY, decodeDisplay, displayAttributes, encodeDisplay } from "@/lib/preferences/display";

describe("display preferences cookie", () => {
  it("round-trips every setting, including the big cursor", () => {
    const prefs = { largeText: true, highContrast: false, reduceMotion: true, bigCursor: true };
    expect(encodeDisplay(prefs)).toBe("l1c0m1k1");
    expect(decodeDisplay(encodeDisplay(prefs))).toEqual(prefs);
  });

  it("still reads cookies saved before the cursor option existed", () => {
    expect(decodeDisplay("l1c1m0")).toEqual({ largeText: true, highContrast: true, reduceMotion: false, bigCursor: false });
  });

  it("falls back to the defaults for anything unexpected", () => {
    for (const bad of [undefined, "", "l2c0m0", "l1c0m0k1x", "<script>"]) {
      expect(decodeDisplay(bad)).toEqual(DEFAULT_DISPLAY);
    }
  });

  it("turns settings into the attributes the CSS reads", () => {
    expect(displayAttributes({ ...DEFAULT_DISPLAY, bigCursor: true })["data-cursor"]).toBe("big");
    expect(displayAttributes(DEFAULT_DISPLAY)["data-cursor"]).toBeUndefined();
  });
});
