// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppHeader, Button, Card, Chip, LoadingDots, Tag } from "@/components/ui";

describe("Button", () => {
  it("defaults to type=button with the sticker and press classes", () => {
    render(<Button>שלח</Button>);
    const btn = screen.getByRole("button", { name: "שלח" });
    expect(btn.getAttribute("type")).toBe("button");
    expect(btn.className.split(" ")).toEqual(expect.arrayContaining(["btn", "pop"]));
  });

  it("applies variant, size and icon classes", () => {
    render(
      <Button variant="coral" size="lg" icon aria-label="סיפור חדש" className="extra">
        +
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "סיפור חדש" });
    expect(btn.className.split(" ")).toEqual(
      expect.arrayContaining(["btn--coral", "btn--lg", "btn--icon", "extra"]),
    );
  });

  it("keeps an explicit submit type", () => {
    render(<Button type="submit">שליחה</Button>);
    expect(screen.getByRole("button").getAttribute("type")).toBe("submit");
  });
});

describe("Chip", () => {
  it("renders a pressable chip with a custom background", () => {
    render(<Chip color="var(--mint)">פרשת השבוע</Chip>);
    const chip = screen.getByRole("button", { name: "פרשת השבוע" });
    expect(chip.className.split(" ")).toEqual(expect.arrayContaining(["chip", "pop"]));
    expect(chip.style.background).toBe("var(--mint)");
  });
});

describe("Card and Tag", () => {
  it("renders a card with the chosen element", () => {
    render(<Card as="article">תוכן</Card>);
    const card = screen.getByRole("article");
    expect(card.className).toBe("card");
  });

  it("renders a tag with a background colour", () => {
    render(<Tag color="#FFE08A">וישלח</Tag>);
    const tag = screen.getByText("וישלח");
    expect(tag.className).toBe("tag");
    expect(tag.style.background).not.toBe("");
  });
});

describe("LoadingDots", () => {
  it("shows three dots and a status label", () => {
    const { container } = render(<LoadingDots />);
    expect(screen.getByRole("status").textContent).toContain("כותבים");
    expect(container.querySelectorAll(".dot")).toHaveLength(3);
  });
});

describe("AppHeader", () => {
  it("shows the title, subtitle, mascot and actions", () => {
    render(<AppHeader actions={<Button>גיל 6–8</Button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "מעשה בפרשה" })).toBeTruthy();
    expect(screen.getByText(/סיפורים קטנים לשבת/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "לזכר ינון כהן" }).getAttribute("href")).toBe("#memorial");
    expect(screen.getByRole("img", { name: /לוגו האפליקציה/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "גיל 6–8" })).toBeTruthy();
  });
});
