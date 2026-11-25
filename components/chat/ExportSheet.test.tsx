// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportSheet, type ExportSheetProps } from "./ExportSheet";

afterEach(() => vi.restoreAllMocks());

function setup(props: Partial<ExportSheetProps> = {}) {
  const handlers = { onGoogle: vi.fn(), onWord: vi.fn(), onClose: vi.fn() };
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  const { container } = render(
    <div className="tall-page">
      <ExportSheet googleEnabled busy={null} error={null} {...handlers} {...props} />
    </div>,
  );
  return { handlers, focus, container };
}

describe("ExportSheet", () => {
  it("renders into document.body, outside the page that opened it", () => {
    const { container } = setup();
    const dialog = screen.getByRole("dialog", { name: "שומרים את הסיפור!" });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
  });

  it("focuses the first action without scrolling the page", () => {
    const { focus } = setup();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement?.textContent).toBe("המשך עם Google");
  });

  it("closes on Escape, on the backdrop and on ביטול, and runs the actions", () => {
    const { handlers } = setup();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("dialog").parentElement!);
    fireEvent.click(screen.getByRole("button", { name: "ביטול" }));
    expect(handlers.onClose).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole("button", { name: "המשך עם Google" }));
    fireEvent.click(screen.getByRole("button", { name: "הורדה כקובץ Word במקום" }));
    expect(handlers.onGoogle).toHaveBeenCalledOnce();
    expect(handlers.onWord).toHaveBeenCalledOnce();
  });

  it("offers Word only when Google is not configured", () => {
    setup({ googleEnabled: false });
    expect(screen.queryByRole("button", { name: "המשך עם Google" })).toBeNull();
    expect(screen.queryByText(/חלון אישור של Google/)).toBeNull();
    expect(document.activeElement?.textContent).toBe("הורדה כקובץ Word");
  });

  it("disables the buttons while working and shows errors", () => {
    setup({ busy: "google", error: "החלון של Google נסגר." });
    expect(screen.getByRole("alert").textContent).toBe("החלון של Google נסגר.");
    for (const button of screen.getAllByRole("button")) expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("dialog").getAttribute("aria-busy")).toBe("true");
  });
});
