import { describe, expect, it } from "vitest";
import { SUPPORT_EMAIL } from "./contact";
import { KNOWLEDGE_BASE } from "./help-articles";
import { searchArticles } from "./support";

describe("customer contact address", () => {
  it("keeps one contact address for the legal pages", () => {
    expect(SUPPORT_EMAIL).toBe("christopherbshivers@gmail.com");
  });

  it("no help article shows an email address to write to: people message through the app", () => {
    for (const a of KNOWLEDGE_BASE) {
      const text = [a.title, ...a.body, ...a.can, ...a.cant].join(" ");
      expect(text).not.toContain(SUPPORT_EMAIL);
    }
    const article = KNOWLEDGE_BASE.find((a) => a.id === "support");
    expect(article?.body.join(" ")).toContain("Contact Support");
  });

  it("no help article still shows the retired address", () => {
    for (const a of KNOWLEDGE_BASE) {
      const text = [a.title, ...a.body, ...a.can, ...a.cant].join(" ");
      expect(text).not.toMatch(/info@synclabsapp\.com/);
    }
  });

  it("searching help for contact finds the getting-help article", () => {
    expect(searchArticles("contact").map((a) => a.id)).toContain("support");
  });
});
});
