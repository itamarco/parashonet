// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Mascot } from "@/components/Mascot";

describe("Mascot", () => {
  it("renders the book mascot as a labelled image at 48px", () => {
    render(<Mascot />);
    const svg = screen.getByRole("img", { name: "ספרון, הדמות של האפליקציה" });
    expect(svg.getAttribute("width")).toBe("48");
    expect(svg.getAttribute("class")).toBeNull();
  });

  it("adds the wiggle animation when asked", () => {
    render(<Mascot wiggle />);
    expect(screen.getByRole("img").getAttribute("class")).toBe("wiggle");
  });

  it("renders the avatar variant as decorative at 36px", () => {
    render(<Mascot variant="avatar" />);
    const svg = screen.getByTestId("mascot-avatar");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("width")).toBe("36");
    expect(screen.queryByRole("img")).toBeNull();
  });
});
