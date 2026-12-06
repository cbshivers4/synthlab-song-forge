import { describe, expect, it } from "vitest";
import { slotPad } from "./mpc-pad";

describe("Pad Sampler pad numbering", () => {
  it("puts pad 1 bottom-left and pad 16 top-right, four per row", () => {
    // screen slots run left to right from the top row; pad indexes are zero-based
    expect([0, 1, 2, 3].map(slotPad)).toEqual([12, 13, 14, 15]);
    expect([12, 13, 14, 15].map(slotPad)).toEqual([0, 1, 2, 3]);
  });
  it("converts both ways", () => {
    for (let n = 0; n < 16; n++) expect(slotPad(slotPad(n))).toBe(n);
  });
});
