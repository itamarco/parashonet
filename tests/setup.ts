import { afterEach } from "vitest";

afterEach(async () => {
  // Unmount React trees between component tests (jsdom files only).
  if (typeof document !== "undefined") {
    const { cleanup } = await import("@testing-library/react");
    cleanup();
  }
});
